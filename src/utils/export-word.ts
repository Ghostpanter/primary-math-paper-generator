import {
  Document, Packer, Paragraph, TextRun, AlignmentType, ImageRun, Header, Footer,
  Table, TableRow, TableCell, WidthType, BorderStyle, PageBreak, PageNumber, Tab, TabStopType,
  type IBorderOptions, type ParagraphChild,
} from 'docx'
import type { ChromeLine } from '../types/paper'
import type { PaperDocument, PaperBlock, CustomItem, CustomPart } from '../types/paper'
import { sectionTitle, majorSectionTitle, subQuestionTitle, ensureChrome } from '../types/paper'
import { annotateWordLines, fieldRangeKey } from './pinyin-scope'
import type { PinyinTarget } from '../types/paper'
import { collectPaperAnswers } from './answers'
import { resolveChromeText } from './chrome'
import { blockLayout } from './layout'
import { heightsForPaper, paginateBlocks, A4_CONTENT_HEIGHT_MM } from './pagination'
import { prefersRasterDisplay } from './image-insert'
import {
  aspectFromSvg,
  dataUrlImageType,
  dataUrlToBytes,
  resolveFigureSize,
  blockFigureEntries,
  blockFigureWidth,
} from './figure-size'

const NO_BORDER: IBorderOptions = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
const NO_BORDERS = { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER }
const PAGE_CONTENT_DXA = 10466

async function svgToPngBytes(svg: string, scale = 2): Promise<Uint8Array | null> {
  try {
    if (typeof window !== 'undefined' && window.electronAPI?.svgToPng) {
      const res = await window.electronAPI.svgToPng(svg, scale)
      if (res.ok && res.base64) {
        const bin = atob(res.base64)
        const out = new Uint8Array(bin.length)
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
        return out
      }
    }
  } catch {
    /* fall through */
  }
  try {
    // Node（测试 / 样卷脚本）：没有 DOM，用 Electron 主进程同款的 resvg 渲染
    if (typeof document === 'undefined') {
      // createRequire 以本模块路径解析依赖；浏览器用的是 canvas 路径，不会走到这里
      const { createRequire } = await import('node:module')
      const nodeRequire = createRequire(import.meta.url)
      const { Resvg } = nodeRequire('@resvg/resvg-js')
      const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: 240 }, background: 'white' })
      return new Uint8Array(resvg.render().asPng())
    }
  } catch {
    /* fall through */
  }
  try {
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const img = new Image()
    const loaded = new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('svg'))
    })
    img.src = url
    await loaded
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, (img.width || 120) * scale)
    canvas.height = Math.max(1, (img.height || 90) * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    URL.revokeObjectURL(url)
    const pngBlob = await new Promise<Blob | null>((r) => canvas.toBlob((b) => r(b), 'image/png'))
    if (!pngBlob) return null
    return new Uint8Array(await pngBlob.arrayBuffer())
  } catch {
    return null
  }
}

async function imgParaFromPng(
  png: Uint8Array,
  w: number,
  h: number,
  type: 'png' | 'jpg' = 'png',
  alignment?: (typeof AlignmentType)[keyof typeof AlignmentType],
): Promise<Paragraph> {
  return new Paragraph({
    alignment,
    children: [new ImageRun({ data: png, transformation: { width: w, height: h }, type })],
  })
}

async function svgPara(
  svg: string,
  w: number,
  h: number,
  alignment?: (typeof AlignmentType)[keyof typeof AlignmentType],
): Promise<Paragraph> {
  const png = await svgToPngBytes(svg)
  if (!png) return new Paragraph({ alignment, children: [new TextRun({ text: '[图]', italics: true, size: 18 })] })
  return imgParaFromPng(png, w, h, 'png', alignment)
}

async function rasterPara(dataUrl: string, w: number, h: number): Promise<Paragraph> {
  const bytes = dataUrlToBytes(dataUrl)
  const kind = dataUrlImageType(dataUrl)
  if (!bytes || !kind) {
    return new Paragraph({ children: [new TextRun({ text: '[图]', italics: true, size: 18 })] })
  }
  const type = kind === 'jpg' ? 'jpg' : 'png'
  // gif/bmp：docx ImageRun 主要支持 png/jpg；非 jpg 时按 png 试嵌入
  return imgParaFromPng(bytes, w, h, type === 'jpg' ? 'jpg' : 'png')
}

function pushAnnotatedText(
  out: (Paragraph | Table)[],
  titleText: string,
  font: string,
  meta: import('../types/paper').PaperMeta,
  kind: Exclude<PinyinTarget, 'all'>,
  fieldKey: string | undefined,
  skip: 'major' | 'sub' | false,
  boldSize = 24,
  bold = true,
) {
  const { pinyinLine, charLine, annotated } = annotateWordLines(titleText, meta, kind, fieldKey, skip)
  if (annotated) {
    out.push(new Paragraph({
      children: [new TextRun({ text: pinyinLine, size: 14, font, color: '555555' })],
      spacing: { before: 120, after: 0 },
    }))
    out.push(new Paragraph({
      children: [new TextRun({ text: charLine || titleText, bold, size: boldSize, font })],
      spacing: { before: 0, after: 80 },
    }))
    return
  }
  out.push(new Paragraph({
    children: [new TextRun({ text: titleText, bold, size: boldSize, font })],
    spacing: { before: 160, after: 100 },
  }))
}

function cellParas(paras: Paragraph[], widthDxa: number): TableCell {
  return new TableCell({
    borders: NO_BORDERS,
    width: { size: widthDxa, type: WidthType.DXA },
    children: paras.length ? paras : [new Paragraph({ children: [] })],
  })
}

function gridTable(cells: Paragraph[][], columns: number): Table {
  const cols = Math.max(1, columns)
  const colW = Math.floor(PAGE_CONTENT_DXA / cols)
  const widths = Array.from({ length: cols }, () => colW)
  const rows: TableRow[] = []
  for (let i = 0; i < cells.length; i += cols) {
    const slice = cells.slice(i, i + cols)
    while (slice.length < cols) slice.push([new Paragraph({ children: [] })])
    rows.push(new TableRow({
      children: slice.map((paras) => cellParas(paras, colW)),
    }))
  }
  return new Table({
    width: { size: colW * cols, type: WidthType.DXA },
    columnWidths: widths,
    rows,
  })
}

async function customFigureParas(
  it: CustomItem | CustomPart,
  figureScale: number,
): Promise<Paragraph[]> {
  const out: Paragraph[] = []
  const asItem = it as CustomItem
  const widthOverride = asItem.figureWidthPx
  if (prefersRasterDisplay(asItem) && asItem.imageDataUrl) {
    const { width, height } = resolveFigureSize({
      figureScale,
      figureWidthPx: widthOverride,
      kind: 'raster',
    })
    out.push(await rasterPara(asItem.imageDataUrl, width, height))
  } else if (asItem.svg) {
    const { width, height } = resolveFigureSize({
      figureScale,
      figureWidthPx: widthOverride,
      kind: 'svg',
      aspect: aspectFromSvg(asItem.svg),
    })
    out.push(await svgPara(asItem.svg, width, height))
  }
  return out
}

function optionText(options: string[], optionMark: 'letter' | 'box' | undefined): string {
  const box = optionMark === 'box'
  return options
    .map((o, oi) => (box ? `${o}□` : `${String.fromCharCode(65 + oi)}. ${o}`))
    .join('　')
}

type RunStyle = { size: number; font: string; color?: string }

/** 页眉/页脚模板 → Word runs；{{page}} / {{pages}} 用 PAGE / NUMPAGES 域，随页递增 */
function chromeRuns(
  template: string,
  meta: PaperDocument['meta'],
  ctx: { page: number; pages: number; isFirst: boolean },
  style: RunStyle,
): TextRun[] {
  const src = String(template || '')
  const re = /\{\{\s*(title|page|pages|school|class|name|date|score|continue)\s*\}\}/g
  const runs: TextRun[] = []
  const pushText = (text: string) => {
    if (text) runs.push(new TextRun({ text, ...style }))
  }
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(src))) {
    pushText(src.slice(last, m.index))
    if (m[1] === 'page') {
      runs.push(new TextRun({ children: [PageNumber.CURRENT], ...style }))
    } else if (m[1] === 'pages') {
      runs.push(new TextRun({ children: [PageNumber.TOTAL_PAGES], ...style }))
    } else {
      pushText(resolveChromeText(m[0], meta, ctx))
    }
    last = m.index + m[0].length
  }
  pushText(src.slice(last))
  return runs
}

/** 一行页眉/页脚：左、中、右三段，用居中/右对齐制表位排版 */
function chromeLineParagraph(
  line: ChromeLine,
  meta: PaperDocument['meta'],
  ctx: { page: number; pages: number; isFirst: boolean },
  style: RunStyle,
): Paragraph {
  const left = chromeRuns(line.left, meta, ctx, style)
  const center = chromeRuns(line.center, meta, ctx, style)
  const right = chromeRuns(line.right, meta, ctx, style)
  const children: ParagraphChild[] = []
  if (left.length || center.length || right.length) {
    children.push(...left, new TextRun({ children: [new Tab()], ...style }))
    children.push(...center, new TextRun({ children: [new Tab()], ...style }))
    children.push(...right)
  }
  return new Paragraph({
    tabStops: [
      { type: TabStopType.CENTER, position: Math.round(PAGE_CONTENT_DXA / 2) },
      { type: TabStopType.RIGHT, position: PAGE_CONTENT_DXA },
    ],
    children,
  })
}

function chromeHeader(line: ChromeLine, meta: PaperDocument['meta'], isFirst: boolean, font: string): Header {
  return new Header({
    children: [chromeLineParagraph(line, meta, { page: isFirst ? 1 : 2, pages: 1, isFirst }, { size: 18, font, color: '666666' })],
  })
}

function chromeFooter(line: ChromeLine, meta: PaperDocument['meta'], isFirst: boolean, font: string): Footer {
  return new Footer({
    children: [chromeLineParagraph(line, meta, { page: isFirst ? 1 : 2, pages: 1, isFirst }, { size: 18, font })],
  })
}

export async function exportPaperToDocxBlob(paper: PaperDocument): Promise<Blob> {
  const font = paper.meta.fontFamily
  const chrome = ensureChrome(paper.meta)
  const ctx = { page: 1, pages: 1, isFirst: true }
  const headerCenter = resolveChromeText(chrome.firstHeader.center || '{{title}}', paper.meta, ctx)
  const titleText = headerCenter || paper.meta.title
  const titleAnn = annotateWordLines(
    titleText,
    paper.meta,
    'paperTitle',
    fieldRangeKey('meta', 'title'),
  )
  const out: (Paragraph | Table)[] = []
  if (titleAnn.annotated) {
    out.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: titleAnn.pinyinLine, size: 16, font, color: '555555' })],
      spacing: { after: 0 },
    }))
    out.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: titleAnn.charLine, bold: true, size: 36, font })],
      spacing: { after: 120 },
    }))
  } else {
    out.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: titleText, bold: true, size: 36, font })],
      spacing: { after: 120 },
    }))
  }
  const headerSides = [chrome.firstHeader.left, chrome.firstHeader.right]
    .map((t) => resolveChromeText(t, paper.meta, ctx))
    .filter(Boolean)
  if (headerSides.length) {
    out.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: headerSides.join('　'), size: 18, font })],
      spacing: { after: 80 },
    }))
  }
  if (chrome.showMetaRow) {
    out.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: `学校：${paper.meta.school || '________'} 班级：${paper.meta.className || '________'} 姓名：${paper.meta.studentName || '________'} 日期：${paper.meta.date} 满分：${paper.meta.totalScore}`,
          size: 20,
          font,
        }),
      ],
      spacing: { after: 240 },
    }))
  }

  if (paper.meta.teacherEdition) {
    out.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: '【教师卷】', bold: true, size: 22, font, color: 'B71C1C' })],
      spacing: { after: 120 },
    }))
  }

  const meta = paper.meta
  // 与预览 sectionInfo 对齐：单题块也输出小题标题；多题块带 1. 2. 编号
  const sectionOf = new Map<string, {
    si: number
    pos: number
    multi: boolean
    title: string
    score?: number
    blockTitle: string
    blockScore?: number
  }>()
  paper.sections?.forEach((sec, si) => {
    sec.blockIds.forEach((id, pos) => {
      const block = paper.blocks.find((b) => b.id === id)
      sectionOf.set(id, {
        si,
        pos,
        multi: sec.blockIds.length > 1,
        title: sec.title,
        score: sec.score,
        blockTitle: block?.title || '',
        blockScore: block?.score,
      })
    })
  })

  // 与预览同一套估算分页：在页起点插入分页符
  const heightMap = heightsForPaper(paper.blocks, paper.meta.fontSize)
  const pages = paginateBlocks(
    paper.blocks.map((b) => b.id),
    heightMap,
    A4_CONTENT_HEIGHT_MM,
  )
  const pageStartIds = new Set(pages.slice(1).map((p) => p.blockIds[0]).filter(Boolean))

  for (let index = 0; index < paper.blocks.length; index++) {
    const block = paper.blocks[index]
    if (pageStartIds.has(block.id)) {
      out.push(new Paragraph({ children: [new PageBreak()] }))
    }
    const info = sectionOf.get(block.id)
    if (info) {
      if (info.pos === 0) {
        const section = paper.sections?.[info.si]
        pushAnnotatedText(
          out,
          majorSectionTitle(info.si, info.title, info.score),
          font,
          meta,
          'majorTitle',
          section ? fieldRangeKey('section', section.id, 'title') : undefined,
          'major',
          24,
        )
      }
      // 预览：有 block.title 就显示小题标题（单题块不带编号）
      if (info.blockTitle.trim()) {
        const sub = info.multi
          ? subQuestionTitle(info.pos + 1, info.blockTitle, info.blockScore)
          : info.blockTitle
        pushAnnotatedText(
          out,
          sub,
          font,
          meta,
          'subTitle',
          fieldRangeKey('block', block.id, 'title'),
          'sub',
          22,
        )
      }
    } else {
      const title = /^[一二三四五六七八九十]+、/.test(block.title)
        ? (block.score != null && !/（\d+分）/.test(block.title) ? `${block.title}（${block.score}分）` : block.title)
        : sectionTitle(index, block.title, block.score)
      pushAnnotatedText(out, title, font, meta, 'majorTitle', fieldRangeKey('block', block.id, 'title'), 'major', 24)
    }

    if (block.stem) {
      const stemAnn = annotateWordLines(block.stem, meta, 'stem', fieldRangeKey('block', block.id, 'stem'))
      if (stemAnn.annotated) {
        out.push(new Paragraph({
          children: [new TextRun({ text: stemAnn.pinyinLine, size: 14, font, color: '555555' })],
          spacing: { after: 0 },
        }))
        out.push(new Paragraph({
          children: [new TextRun({ text: stemAnn.charLine, size: 20, font, italics: true })],
          spacing: { after: 60 },
        }))
      } else {
        out.push(new Paragraph({
          children: [new TextRun({ text: block.stem, size: 20, font, italics: true })],
          spacing: { after: 60 },
        }))
      }
    }

    const lay = blockLayout(block)
    const figureScale = lay.figureScale ?? 1

    if (block.type === 'mental') {
      const cols = lay.columns || block.config.columns || 4
      const showNo = lay.showItemNumbers !== false
      const cells: Paragraph[][] = []
      for (let i = 0; i < block.items.length; i++) {
        const it = block.items[i]
        const ans = paper.meta.teacherEdition ? `  〔${it.answer}〕` : ''
        const prefix = showNo ? `${i + 1}. ` : ''
        const qAnn = annotateWordLines(it.text, meta, 'questionText', fieldRangeKey('block', block.id, 'item', it.id, 'text'))
        if (qAnn.annotated) {
          cells.push([
            new Paragraph({ children: [new TextRun({ text: `${prefix}${qAnn.pinyinLine}`, size: 14, font, color: '555555' })] }),
            new Paragraph({ children: [new TextRun({ text: `${prefix}${qAnn.charLine}${ans}`, size: 22, font })] }),
          ])
        } else {
          cells.push([
            new Paragraph({ children: [new TextRun({ text: `${prefix}${it.text}${ans}`, size: 22, font })] }),
          ])
        }
      }
      out.push(gridTable(cells, cols))
      continue
    }

    if (block.type === 'custom') {
      const cols = lay.columns || 1
      const showNo = lay.showItemNumbers !== false
      const cells: Paragraph[][] = []
      for (let i = 0; i < block.items.length; i++) {
        const it = block.items[i]
        const paras: Paragraph[] = []
        const ans = paper.meta.teacherEdition && it.answer ? `  〔${it.answer}〕` : ''
        const prefix = showNo ? `${i + 1}. ` : ''
        const qAnn = annotateWordLines(it.stem, meta, 'questionText', fieldRangeKey('block', block.id, 'item', it.id, 'stem'))
        if (qAnn.annotated) {
          paras.push(new Paragraph({
            children: [new TextRun({ text: `${prefix}${qAnn.pinyinLine}`, size: 14, font, color: '555555' })],
          }))
          paras.push(new Paragraph({
            children: [new TextRun({ text: `${prefix}${qAnn.charLine}${ans}`, size: 22, font })],
          }))
        } else {
          paras.push(new Paragraph({
            children: [new TextRun({ text: `${prefix}${it.stem}${ans}`, size: 22, font })],
          }))
        }
        paras.push(...(await customFigureParas(it, figureScale)))
        for (const part of it.parts || []) {
          if (part.kind === 'text' && part.text) {
            paras.push(new Paragraph({
              children: [new TextRun({ text: part.text, size: 20, font })],
            }))
          } else if (part.kind === 'blank') {
            paras.push(new Paragraph({
              children: [new TextRun({ text: '（　　）', size: 20, font })],
            }))
          } else if (part.kind === 'image' || part.kind === 'svg' || part.svg || part.imageDataUrl) {
            paras.push(...(await customFigureParas(part, figureScale)))
          }
        }
        if (it.options?.length) {
          paras.push(new Paragraph({
            children: [new TextRun({ text: optionText(it.options, lay.optionMark), size: 20, font })],
          }))
        }
        cells.push(paras)
      }
      if (cols > 1) out.push(gridTable(cells, cols))
      else for (const paras of cells) out.push(...paras)
      continue
    }

    if (block.type === 'shapes') {
      // 与预览一致：按列数排成网格，每格「序号. 提示」+ 图
      const cols = lay.columns || 2
      const entries = blockFigureEntries(block)
      const cells: Paragraph[][] = []
      for (let i = 0; i < entries.length; i++) {
        const { key, svg } = entries[i]
        const { width, height } = resolveFigureSize({
          figureScale,
          figureWidthPx: blockFigureWidth(block, key),
          kind: 'svg',
          aspect: aspectFromSvg(svg),
        })
        const fig = await svgPara(svg, width, height, AlignmentType.CENTER)
        cells.push([
          new Paragraph({
            children: [new TextRun({ text: `${i + 1}. ${block.items[i]?.prompt ?? ''}`, size: 21, font })],
          }),
          fig,
        ])
      }
      out.push(gridTable(cells, cols))
      continue
    }

    for (const { key, svg } of blockFigureEntries(block).slice(0, 12)) {
      const { width, height } = resolveFigureSize({
        figureScale,
        figureWidthPx: blockFigureWidth(block, key),
        kind: 'svg',
        aspect: aspectFromSvg(svg),
      })
      out.push(await svgPara(svg, width, height))
    }
    if (block.type === 'solids') {
      for (const q of block.questions) {
        const ans = paper.meta.teacherEdition ? `  〔${q.answer}〕` : ''
        out.push(new Paragraph({ children: [new TextRun({ text: q.text + ans, size: 21, font })] }))
      }
    }
    if (block.type === 'blocks' || block.type === 'blocks-add') {
      out.push(new Paragraph({ children: [new TextRun({ text: '（　　）个', size: 21, font })] }))
    }
  }

  if (paper.meta.teacherEdition || paper.meta.showAnswerPage) {
    out.push(new Paragraph({
      children: [new TextRun({ text: '参考答案', bold: true, size: 28, font })],
      spacing: { before: 400, after: 160 },
    }))
    for (const entry of collectPaperAnswers(paper)) {
      out.push(new Paragraph({
        children: [new TextRun({ text: entry.label, bold: true, size: 20, font })],
        spacing: { before: 120, after: 40 },
      }))
      out.push(new Paragraph({
        children: [new TextRun({ text: entry.answers.join('；') || '（略）', size: 20, font })],
        spacing: { after: 80 },
      }))
    }
  }

  // 首页用首页页眉/页脚，其余页用续页页眉/页脚（titlePg）；页码用 PAGE 域
  const doc = new Document({
    sections: [{
      properties: {
        titlePage: true,
        page: { size: { width: 11906, height: 16838 }, margin: { top: 720, bottom: 720, left: 720, right: 720 } },
      },
      headers: {
        first: chromeHeader(chrome.firstHeader, paper.meta, true, font),
        default: chromeHeader(chrome.continueHeader, paper.meta, false, font),
      },
      footers: {
        first: chromeFooter(chrome.firstFooter, paper.meta, true, font),
        default: chromeFooter(chrome.continueFooter, paper.meta, false, font),
      },
      children: out,
    }],
  })
  return Packer.toBlob(doc)
}

/** Node / 测试用：导出 Buffer */
export async function exportPaperToDocxBuffer(paper: PaperDocument): Promise<Buffer> {
  const blob = await exportPaperToDocxBlob(paper)
  if (typeof Buffer !== 'undefined' && typeof (blob as any).arrayBuffer === 'function') {
    return Buffer.from(await blob.arrayBuffer())
  }
  // 极端环境回退
  const { Packer } = await import('docx')
  // 无法复用已构建 Document，再走 blob
  throw new Error('exportPaperToDocxBuffer: Blob.arrayBuffer unavailable')
}
