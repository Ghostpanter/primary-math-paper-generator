import {
  Document, Packer, Paragraph, TextRun, AlignmentType, ImageRun, Header, Footer, Textbox,
  HorizontalPositionRelativeFrom,
  VerticalPositionRelativeFrom,
  TextWrappingType,
  Table, TableRow, TableCell, WidthType, BorderStyle, PageBreak, PageNumber, Tab, TabStopType,
  TableLayoutType, VerticalAlignTable,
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
import { heightsForPaper, paginateBlocks, mergeMeasuredHeights, A4_CONTENT_HEIGHT_MM } from './pagination'
import { prefersRasterDisplay } from './image-insert'
import {
  aspectFromSvg,
  dataUrlImageType,
  dataUrlToBytes,
  aspectFromRasterDataUrl,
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
    spacing: { before: 0, after: 0, line: 240, lineRule: 'auto' },
    children: [new ImageRun({ data: png, transformation: { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) }, type })],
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

async function rasterPara(
  dataUrl: string,
  w: number,
  h: number,
  alignment?: (typeof AlignmentType)[keyof typeof AlignmentType],
): Promise<Paragraph> {
  const bytes = dataUrlToBytes(dataUrl)
  const kind = dataUrlImageType(dataUrl)
  if (!bytes || !kind) {
    return new Paragraph({ children: [new TextRun({ text: '[图]', italics: true, size: 18 })] })
  }
  const type = kind === 'jpg' ? 'jpg' : 'png'
  // gif/bmp：docx ImageRun 主要支持 png/jpg；非 jpg 时按 png 试嵌入
  return imgParaFromPng(bytes, w, h, type === 'jpg' ? 'jpg' : 'png', alignment)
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

const TABLE_NO_BORDERS = {
  top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER,
  insideHorizontal: NO_BORDER, insideVertical: NO_BORDER,
}

function gridTable(
  cells: Paragraph[][],
  columns: number,
  opts: { totalDxa?: number; cardBorders?: boolean } = {},
): Table {
  const cols = Math.max(1, columns)
  const colW = Math.floor((opts.totalDxa ?? PAGE_CONTENT_DXA) / cols)
  const widths = Array.from({ length: cols }, () => colW)
  const rows: TableRow[] = []
  for (let i = 0; i < cells.length; i += cols) {
    const slice = cells.slice(i, i + cols)
    while (slice.length < cols) slice.push([new Paragraph({ children: [] })])
    rows.push(new TableRow({
      cantSplit: true,
      children: slice.map((paras) =>
        opts.cardBorders
          ? new TableCell({
              borders: BOX_BORDERS,
              margins: { top: 60, bottom: 60, left: 90, right: 90 },
              width: { size: colW, type: WidthType.DXA },
              children: paras.length ? paras : [new Paragraph({ children: [] })],
            })
          : cellParas(paras, colW),
      ),
    }))
  }
  return new Table({
    width: { size: colW * cols, type: WidthType.DXA },
    columnWidths: widths,
    layout: TableLayoutType.FIXED,
    borders: opts.cardBorders
      ? { ...TABLE_NO_BORDERS }
      : undefined,
    rows,
  })
}

const DXA_PER_PX = 15
type Align = (typeof AlignmentType)[keyof typeof AlignmentType]
type CellChild = Paragraph | Table

const BOX_BORDER: IBorderOptions = { style: BorderStyle.SINGLE, size: 4, color: 'DDDDDD' }
const BOX_BORDERS = { top: BOX_BORDER, bottom: BOX_BORDER, left: BOX_BORDER, right: BOX_BORDER }
const OPT_BORDER: IBorderOptions = { style: BorderStyle.SINGLE, size: 8, color: '333333' }
const OPT_BORDERS = { top: OPT_BORDER, bottom: OPT_BORDER, left: OPT_BORDER, right: OPT_BORDER }
const CHOICE_BORDER: IBorderOptions = { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }
const CHOICE_BORDERS = { top: CHOICE_BORDER, bottom: CHOICE_BORDER, left: CHOICE_BORDER, right: CHOICE_BORDER }

interface LayoutCell {
  children: CellChild[]
  /** 单元格宽度（px）；缺省按内容 */
  widthPx?: number
  borders?: typeof NO_BORDERS
}

/**
 * 按预览的 flex 行排版：每个单元格按内容宽度，格子之间留 gapPx 间距（预览 gap 约 10px），
 * 整行靠左/居中/靠右。表格本身不画边框，只画单元格边框。
 */
function flexRowTable(
  cells: LayoutCell[],
  opts: {
    align?: Align
    valign?: (typeof VerticalAlignTable)[keyof typeof VerticalAlignTable]
    padPx?: number
    gapPx?: number
  } = {},
): Table {
  const pad = Math.round((opts.padPx ?? 5) * DXA_PER_PX)
  const gap = Math.round((opts.gapPx ?? 10) * DXA_PER_PX)
  const widths: number[] = []
  const tcs: TableCell[] = []
  cells.forEach((c, i) => {
    if (i > 0 && gap > 0) {
      widths.push(gap)
      tcs.push(new TableCell({
        borders: NO_BORDERS,
        width: { size: gap, type: WidthType.DXA },
        margins: { top: 0, bottom: 0, left: 0, right: 0 },
        children: [new Paragraph({ children: [] })],
      }))
    }
    const w = Math.max(1, Math.round((c.widthPx ?? 120) * DXA_PER_PX))
    widths.push(w)
    tcs.push(new TableCell({
      borders: c.borders ?? NO_BORDERS,
      width: { size: w, type: WidthType.DXA },
      verticalAlign: opts.valign ?? VerticalAlignTable.BOTTOM,
      children: c.children.length ? c.children : [new Paragraph({ children: [] })],
    }))
  })
  const total = widths.reduce((x, y) => x + y, 0)
  return new Table({
    alignment: opts.align ?? AlignmentType.LEFT,
    layout: TableLayoutType.FIXED,
    width: { size: total, type: WidthType.DXA },
    columnWidths: widths,
    borders: TABLE_NO_BORDERS,
    margins: { top: 60, bottom: 60, left: pad, right: pad },
    rows: [new TableRow({ cantSplit: true, children: tcs })],
  })
}

/**
 * 预览里 .fig 是 flex 行的直接子元素时，margin:4px auto 会吃掉剩余空间：
 * 该图在「左侧到右侧一组图」之间居中，右侧一组被推到右边。
 * 用铺满整行的两列表格模拟：左格放居中的图，右格放右侧一组。
 */
function spreadRowTable(
  left: CellChild[],
  right: CellChild[],
  rightWidthPx: number,
  valign: (typeof VerticalAlignTable)[keyof typeof VerticalAlignTable] = VerticalAlignTable.BOTTOM,
): Table {
  const total = PAGE_CONTENT_DXA
  const rightW = Math.min(total - 600, Math.max(600, Math.round(rightWidthPx * DXA_PER_PX)))
  const leftW = total - rightW
  const cell = (children: CellChild[], w: number) =>
    new TableCell({
      borders: NO_BORDERS,
      width: { size: w, type: WidthType.DXA },
      verticalAlign: valign,
      children: children.length ? children : [new Paragraph({ children: [] })],
    })
  return new Table({
    layout: TableLayoutType.FIXED,
    width: { size: total, type: WidthType.DXA },
    columnWidths: [leftW, rightW],
    borders: TABLE_NO_BORDERS,
    rows: [new TableRow({ cantSplit: true, children: [cell(left, leftW), cell(right, rightW)] })],
  })
}

/** 一行里放多行单元格（flex-wrap 不模拟，按一行排） */
function layoutAlign(align: string | undefined, fallback: Align = AlignmentType.LEFT): Align {
  if (align === 'center') return AlignmentType.CENTER
  if (align === 'right') return AlignmentType.RIGHT
  if (align === 'left') return AlignmentType.LEFT
  return fallback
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
      // 预览里原图 height:auto，按原图自身宽高比显示
      aspect: aspectFromRasterDataUrl(asItem.imageDataUrl),
    })
    // 预览 .fig 为 margin:4px auto，水平居中
    out.push(await rasterPara(asItem.imageDataUrl, width, height, AlignmentType.CENTER))
  } else if (asItem.svg) {
    const { width, height } = resolveFigureSize({
      figureScale,
      figureWidthPx: widthOverride,
      kind: 'svg',
      aspect: aspectFromSvg(asItem.svg),
    })
    out.push(await svgPara(asItem.svg, width, height, AlignmentType.CENTER))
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

export interface ExportWordOptions {
  /** 预览 DOM 实测高度（px）；优先于估算 */
  measuredHeightsPx?: Record<string, number>
  /** 已算好的分页（每页 blockId 列表）；若提供则直接使用，不再重算 */
  pageBlockIds?: string[][]
  /** 已换算的高度 mm；与 measuredHeightsPx 二选一或组合 */
  heightsMm?: Record<string, number>
  /**
   * 画布布局下的整页预览图（无编辑虚线框）。
   * 有值时 Word 按页贴图，保证与软件预览视觉一致（LibreOffice/Word 不再重排文本框）。
   */
  pageImages?: Array<{
    png: Uint8Array
    /** 显示宽（px，96dpi）；默认按 A4 宽 794 */
    widthPx?: number
    /** 显示高（px，96dpi）；默认按 A4 高 1123 */
    heightPx?: number
  }>
}


/** docx Textbox 默认写入 mso-fit-shape-to-text:t，会按文字重算高度导致重叠；改为固定尺寸 */
async function fixDocxTextboxFit(blob: Blob): Promise<Blob> {
  const JSZip = (await import('jszip')).default
  const zip = await JSZip.loadAsync(blob)
  const file = zip.file('word/document.xml')
  if (!file) return blob
  let xml = await file.async('string')
  xml = xml.replace(/mso-fit-shape-to-text:t/g, 'mso-fit-shape-to-text:f')
  xml = xml.replace(/<v:textbox(\s[^>]*)?>/g, (full, attrs = '') => {
    if (/\binset=/.test(full)) {
      return full.replace(/inset="[^"]*"/, 'inset="0,0,0,0"')
    }
    if (attrs != null && String(attrs).length) {
      return `<v:textbox${attrs} inset="0,0,0,0">`
    }
    return '<v:textbox inset="0,0,0,0">'
  })
  zip.file('word/document.xml', xml)
  return zip.generateAsync({ type: 'blob' })
}



/** A4 显示尺寸略小于物理页，给 LO 行框留余量，避免整页图溢出产生空白页 */
const A4_PX_W = 790
const A4_PX_H = 1115

/** 画布布局：每页一张浮动整页图（相对 PAGE），避免行内图撑破分页 */
function appendCanvasPageImages(
  out: (Paragraph | Table)[],
  pageImages: NonNullable<ExportWordOptions['pageImages']>,
): void {
  for (let i = 0; i < pageImages.length; i++) {
    if (i > 0) out.push(new Paragraph({ children: [new PageBreak()] }))
    const img = pageImages[i]
    let w = Math.max(1, Math.round(img.widthPx || A4_PX_W))
    let h = Math.max(1, Math.round(img.heightPx || A4_PX_H))
    const scale = Math.min(A4_PX_W / w, A4_PX_H / h, 1)
    w = Math.max(1, Math.floor(w * scale))
    h = Math.max(1, Math.floor(h * scale))
    out.push(
      new Paragraph({
        spacing: { before: 0, after: 0 },
        children: [
          new ImageRun({
            type: 'png',
            data: img.png,
            transformation: { width: w, height: h },
            floating: {
              horizontalPosition: {
                relative: HorizontalPositionRelativeFrom.PAGE,
                offset: 0,
              },
              verticalPosition: {
                relative: VerticalPositionRelativeFrom.PAGE,
                offset: 0,
              },
              wrap: { type: TextWrappingType.NONE },
              allowOverlap: true,
              zIndex: 1,
            },
          }),
        ],
      }),
    )
  }
}

/** 同行选择题选项合并为一个文本框，避免 Word/LO 窄框字外溢互相叠盖 */
function mergeRowOptionBoxes<T extends { sourceRef?: string; x: number; y: number; width: number; height: number; content?: string; kind?: string; style?: any; zIndex?: number; pageIndex?: number }>(
  boxes: T[],
): T[] {
  const isOpt = (b: T) => /\.option\.\d+$/.test(String(b.sourceRef || ''))
  const opts = boxes.filter(isOpt)
  const rest = boxes.filter((b) => !isOpt(b))
  if (opts.length < 2) return boxes
  const used = new Set<T>()
  const merged: T[] = []
  const sorted = opts.slice().sort((a, b) => a.y - b.y || a.x - b.x)
  for (const b of sorted) {
    if (used.has(b)) continue
    const row = sorted.filter(
      (o) => !used.has(o) && Math.abs(o.y - b.y) <= 6 && Math.abs((o.height || 20) - (b.height || 20)) <= 8,
    )
    row.sort((a, c) => a.x - c.x)
    // 连续簇：相邻中心距不太大
    const cluster: T[] = [row[0]]
    for (let i = 1; i < row.length; i++) {
      const prev = cluster[cluster.length - 1]
      const gap = row[i].x - (prev.x + prev.width)
      if (gap <= 24) cluster.push(row[i])
      else break
    }
    if (cluster.length === 1) {
      merged.push(cluster[0])
      used.add(cluster[0])
      continue
    }
    for (const c of cluster) used.add(c)
    const left = cluster[0].x
    const right = Math.max(...cluster.map((c) => c.x + c.width))
    const top = Math.min(...cluster.map((c) => c.y))
    const height = Math.max(...cluster.map((c) => c.height))
    const parts = cluster.map((c) => String(c.content || '').trim())
    const content = parts.join('　') // 全角空格分隔，贴近预览间距
    merged.push({
      ...cluster[0],
      x: left,
      y: top,
      width: Math.max(right - left, 40),
      height,
      content,
      sourceRef: cluster[0].sourceRef,
    })
  }
  // 未进簇的选项
  for (const b of sorted) if (!used.has(b)) merged.push(b)
  return [...rest, ...merged]
}

/** 画布文本框：每页一个锚点段落；文字用固定尺寸 Textbox，图片用页面绝对浮动，避免 LO 在框内重排图片 */
async function appendCanvasBoxes(
  out: (Paragraph | Table)[],
  paper: PaperDocument,
  font: string,
): Promise<void> {
  const boxes = [...(paper.canvasBoxes || [])]
  if (!boxes.length) return
  const pxToIn = 1 / 96
  const pxToEmu = (px: number) => Math.round(px * 9525) // 96dpi: 914400/96
  const byPage = new Map<number, typeof boxes>()
  for (const box of boxes) {
    const pi = box.pageIndex || 0
    if (!byPage.has(pi)) byPage.set(pi, [])
    byPage.get(pi)!.push(box)
  }
  const pages = [...byPage.keys()].sort((a, b) => a - b)
  for (let pi = 0; pi < pages.length; pi++) {
    const pageIndex = pages[pi]
    if (pi > 0) out.push(new Paragraph({ children: [new PageBreak()] }))
    const pageBoxes = mergeRowOptionBoxes(byPage.get(pageIndex)!.slice()).sort((a, b) => a.y - b.y || a.x - b.x)
    const runs: any[] = []
    for (const box of pageBoxes) {
      const isMedia = (box.kind === 'svg' && box.svg) || (box.kind === 'image' && box.imageDataUrl)
      // 文字框略加宽加高，抵消浏览器/LibreOffice 字体度量差，减少换行外溢
      const padX = isMedia ? 0 : 2
      const padY = isMedia ? 0 : 3
      const widthPx = Math.max(16, (box.width || 100) + padX)
      const heightPx = Math.max(14, (box.height || 40) + padY)
      const widthIn = Math.max(0.15, widthPx * pxToIn).toFixed(3) + 'in'
      const heightIn = Math.max(0.12, heightPx * pxToIn).toFixed(3) + 'in'
      const leftIn = Math.max(0, (box.x || 0) * pxToIn).toFixed(3) + 'in'
      const topIn = Math.max(0, (box.y || 0) * pxToIn).toFixed(3) + 'in'
      const size = Math.round((box.style?.fontSize || paper.meta.fontSize || 14) * 2)
      const bold = Number(box.style?.fontWeight) >= 600 || box.style?.fontWeight === 'bold'
      const align =
        box.style?.textAlign === 'center'
          ? AlignmentType.CENTER
          : box.style?.textAlign === 'right'
            ? AlignmentType.RIGHT
            : AlignmentType.LEFT

      if (box.kind === 'svg' && box.svg) {
        const png = await svgToPngBytes(box.svg)
        if (!png) continue
        runs.push(
          new ImageRun({
            type: 'png',
            data: png,
            transformation: {
              width: Math.max(24, Math.round(box.width || 100)),
              height: Math.max(16, Math.round(box.height || 40)),
            },
            floating: {
              horizontalPosition: {
                relative: HorizontalPositionRelativeFrom.PAGE,
                offset: pxToEmu(box.x || 0),
              },
              verticalPosition: {
                relative: VerticalPositionRelativeFrom.PAGE,
                offset: pxToEmu(box.y || 0),
              },
              wrap: { type: TextWrappingType.NONE },
              allowOverlap: true,
              zIndex: (box.zIndex ?? 1) + 10,
            },
          }),
        )
        continue
      }
      if (box.kind === 'image' && box.imageDataUrl) {
        const bytes = dataUrlToBytes(box.imageDataUrl)
        const kind = dataUrlImageType(box.imageDataUrl)
        if (!bytes || !kind) continue
        runs.push(
          new ImageRun({
            type: kind === 'jpg' ? 'jpg' : 'png',
            data: bytes,
            transformation: {
              width: Math.max(24, Math.round(box.width || 100)),
              height: Math.max(16, Math.round(box.height || 40)),
            },
            floating: {
              horizontalPosition: {
                relative: HorizontalPositionRelativeFrom.PAGE,
                offset: pxToEmu(box.x || 0),
              },
              verticalPosition: {
                relative: VerticalPositionRelativeFrom.PAGE,
                offset: pxToEmu(box.y || 0),
              },
              wrap: { type: TextWrappingType.NONE },
              allowOverlap: true,
              zIndex: (box.zIndex ?? 1) + 10,
            },
          }),
        )
        continue
      }

      const text = box.content || (box.kind === 'blank' ? '　　' : '')
      const singleLine = heightPx <= (box.style?.fontSize || paper.meta.fontSize || 14) * 2.2
      const children: Paragraph[] = [
        new Paragraph({
          alignment: align,
          spacing: { before: 0, after: 0, line: 240, lineRule: 'auto' },
          children: [
            new TextRun({
              text,
              size,
              font,
              bold,
              break: undefined,
            }),
          ],
        }),
      ]
      runs.push(
        new Textbox({
          style: {
            width: widthIn as any,
            height: heightIn as any,
            position: 'absolute',
            left: leftIn as any,
            top: topIn as any,
            positionHorizontal: 'absolute',
            positionVertical: 'absolute',
            positionHorizontalRelative: 'page',
            positionVerticalRelative: 'page',
            wrapStyle: 'none',
            zIndex: box.zIndex ?? 1,
            ...(singleLine ? { vAlign: 'top' as any } : {}),
          },
          children,
        }),
      )
    }
    // 单锚点：同页所有文本框/浮动图挂在同一段落上
    out.push(new Paragraph({ children: runs.length ? runs : [] }))
  }
}

export async function exportPaperToDocxBlob(
  paper: PaperDocument,
  options?: ExportWordOptions,
): Promise<Blob> {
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
  const canvasOnly = !!(paper.meta.canvasLayout && paper.canvasBoxes && paper.canvasBoxes.length)
  const pageImages = options?.pageImages
  if (canvasOnly) {
    if (pageImages && pageImages.length) {
      appendCanvasPageImages(out, pageImages)
    } else {
      await appendCanvasBoxes(out, paper, font)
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
    const emptyLine = { left: '', center: '', right: '' }
    const usePageImages = !!(pageImages && pageImages.length)
    const margin = usePageImages
      ? { top: 0, bottom: 0, left: 0, right: 0 }
      : { top: 720, bottom: 720, left: 720, right: 720 }
    const docCanvas = new Document({
      sections: [{
        properties: {
          titlePage: true,
          page: { size: { width: 11906, height: 16838 }, margin },
        },
        headers: usePageImages
          ? undefined
          : {
              first: chromeHeader(emptyLine, paper.meta, true, font),
              default: chromeHeader(emptyLine, paper.meta, false, font),
            },
        footers: usePageImages
          ? undefined
          : {
              first: chromeFooter(emptyLine, paper.meta, true, font),
              default: chromeFooter(emptyLine, paper.meta, false, font),
            },
        children: out,
      }],
    })
    const blob = await Packer.toBlob(docCanvas)
    return usePageImages ? blob : fixDocxTextboxFit(blob)
  }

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

  // 与预览共用分页：优先用预览实测页分配 / 实测高度，否则带大题标题的估算
  let pageStartIds: Set<string>
  if (options?.pageBlockIds?.length) {
    pageStartIds = new Set(
      options.pageBlockIds.slice(1).map((ids) => ids[0]).filter(Boolean) as string[],
    )
  } else {
    const estimates = heightsForPaper(paper.blocks, paper.meta.fontSize, paper.sections)
    const heightMap = options?.heightsMm
      ? { ...estimates, ...options.heightsMm }
      : options?.measuredHeightsPx
        ? mergeMeasuredHeights(estimates, options.measuredHeightsPx)
        : estimates
    const pages = paginateBlocks(
      paper.blocks.map((b) => b.id),
      heightMap,
      A4_CONTENT_HEIGHT_MM,
    )
    pageStartIds = new Set(pages.slice(1).map((p) => p.blockIds[0]).filter(Boolean))
  }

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

    // 非自定义带图题型：按预览 BlockBody 的排列（竖排居中 / 横排 / 网格）导出
    const figMap = new Map(blockFigureEntries(block).map((e) => [e.key, e.svg]))
    const sizeOf = (key: string) => {
      const svg = figMap.get(key) || ''
      return resolveFigureSize({
        figureScale,
        figureWidthPx: blockFigureWidth(block, key),
        kind: 'svg',
        aspect: aspectFromSvg(svg),
      })
    }
    /** 预览中的 .fig：margin 4px auto，所在容器内水平居中 */
    const figPara = async (key: string, alignment: Align = AlignmentType.CENTER): Promise<Paragraph> => {
      const svg = figMap.get(key)
      if (!svg) return new Paragraph({ children: [] })
      const { width, height } = sizeOf(key)
      return svgPara(svg, width, height, alignment)
    }
    const txt = (
      text: string,
      o: { bold?: boolean; align?: Align; size?: number; color?: string } = {},
    ) =>
      new Paragraph({
        alignment: o.align ?? AlignmentType.CENTER,
        children: [new TextRun({ text, bold: o.bold, size: o.size ?? 21, font, color: o.color })],
      })
    const rowAlignDefault = layoutAlign(lay.align, AlignmentType.LEFT)
    const teacher = !!paper.meta.teacherEdition
    /** 带边框的图格：宽度 = 图宽 + 内边距/边框 */
    const boxCell = async (
      key: string,
      opts: { before?: Paragraph[]; after?: Paragraph[]; borders?: typeof NO_BORDERS; extraPx?: number } = {},
    ): Promise<LayoutCell> => ({
      children: [...(opts.before || []), await figPara(key), ...(opts.after || [])],
      widthPx: sizeOf(key).width + (opts.extraPx ?? 26),
      borders: opts.borders ?? BOX_BORDERS,
    })
    const textCell = (text: string, widthPx: number, o: { bold?: boolean } = {}): LayoutCell => ({
      children: [txt(text, { bold: o.bold, align: AlignmentType.LEFT })],
      widthPx,
    })

    if (block.type === 'train') {
      for (const it of block.items) out.push(await figPara(`item.${it.id}`))
      continue
    }
    if (block.type === 'connect') {
      out.push(await figPara('item'))
      continue
    }
    if (block.type === 'graphics') {
      if (block.prompt) out.push(txt(block.prompt, { align: AlignmentType.LEFT }))
      out.push(await figPara('svg'))
      continue
    }
    if (block.type === 'solids') {
      out.push(await figPara('svg'))
      for (const q of block.questions) {
        const ans = teacher ? `  〔${q.answer}〕` : ''
        out.push(txt(q.text + ans, { align: AlignmentType.LEFT }))
      }
      continue
    }
    if (block.type === 'blocks-match') {
      out.push(await figPara('target'))
      if (lay.optionLayout === 'column') {
        for (let i = 0; i < block.candidateSvgs.length; i++) {
          out.push(flexRowTable([
            await boxCell(`cand.${i}`, { before: [txt(String(block.labels[i] || i + 1), { bold: true })] }),
          ], { align: rowAlignDefault }))
        }
      } else {
        const cells: LayoutCell[] = []
        for (let i = 0; i < block.candidateSvgs.length; i++) {
          cells.push(await boxCell(`cand.${i}`, { before: [txt(String(block.labels[i] || i + 1), { bold: true })] }))
        }
        if (cells.length) out.push(flexRowTable(cells, { align: rowAlignDefault }))
      }
      if (teacher) {
        out.push(txt(`答案：${block.answerIndexes.map((i) => block.labels[i] || i + 1).join('、')}`, {
          align: AlignmentType.LEFT,
          color: 'C62828',
        }))
      }
      continue
    }
    if (block.type === 'compose') {
      const top: LayoutCell[] = []
      for (let i = 0; i < block.targetSvgs.length; i++) {
        top.push(await boxCell(`target.${i}`, { before: [txt(`${i + 1}.`, { bold: true })] }))
      }
      if (top.length) out.push(flexRowTable(top, { align: rowAlignDefault }))
      const bottom: LayoutCell[] = []
      for (let i = 0; i < block.optionSvgs.length; i++) {
        bottom.push(await boxCell(`option.${i}`, {
          after: [txt(block.optionLabels[i] ?? '')],
          borders: OPT_BORDERS,
        }))
      }
      if (bottom.length) out.push(flexRowTable(bottom, { align: rowAlignDefault }))
      continue
    }
    if (block.type === 'packaging') {
      const top: LayoutCell[] = []
      for (let i = 0; i < block.itemSvgs.length; i++) {
        top.push(await boxCell(`item.${i}`, { after: [txt(block.itemLabels[i] ?? '')], extraPx: 30 }))
      }
      if (top.length) out.push(flexRowTable(top, { align: AlignmentType.CENTER, padPx: 8 }))
      const bottom: LayoutCell[] = []
      for (let i = 0; i < block.boxSvgs.length; i++) {
        bottom.push(await boxCell(`box.${i}`, { after: [txt(block.boxLabels[i] ?? '')], extraPx: 30 }))
      }
      if (bottom.length) out.push(flexRowTable(bottom, { align: AlignmentType.CENTER, padPx: 8 }))
      continue
    }
    if (block.type === 'pattern') {
      // 预览：pattern-row 为 flex-wrap；序号图是直接子元素，auto 边距把它放在序号与「（　　）」之间偏中，
      // 选项被推到右侧，放不下时换行到左边。用单层表格模拟，避免多层嵌套表格。
      const contentPx = PAGE_CONTENT_DXA / DXA_PER_PX
      const gapPx = 8
      for (let idx = 0; idx < block.items.length; idx++) {
        const it = block.items[idx]
        const numW = 28
        const seqW = sizeOf(`item.${it.id}.seq`).width
        const blankW = 64
        const choices: LayoutCell[] = []
        for (let ci = 0; ci < it.choiceSvgs.length; ci++) {
          choices.push(await boxCell(`item.${it.id}.choice.${ci}`, { borders: CHOICE_BORDERS, extraPx: 18 }))
        }
        if (teacher) choices.push(textCell(` 〔${String.fromCharCode(65 + it.answerIndex)}〕`, 48))
        const leftFixed = numW + seqW + blankW + gapPx * 3
        const firstLine: LayoutCell[] = []
        const rest: LayoutCell[] = []
        let used = leftFixed
        for (const c of choices) {
          const w = (c.widthPx ?? 120) + gapPx
          if (!rest.length && used + w <= contentPx) {
            firstLine.push(c)
            used += w
          } else rest.push(c)
        }
        const firstW = firstLine.reduce((acc, c) => acc + (c.widthPx ?? 120) + gapPx, 0)
        const spacerW = Math.max(gapPx, contentPx - leftFixed - firstW)
        const row: LayoutCell[] = [
          textCell(`${idx + 1}.`, numW),
          { children: [await figPara(`item.${it.id}.seq`)], widthPx: seqW },
          textCell('（　　）', blankW),
          { children: [], widthPx: spacerW },
          ...firstLine,
        ]
        out.push(flexRowTable(row, { align: AlignmentType.LEFT, valign: VerticalAlignTable.CENTER, padPx: 3, gapPx }))
        if (rest.length) {
          out.push(flexRowTable(rest, { align: AlignmentType.LEFT, valign: VerticalAlignTable.CENTER, padPx: 3, gapPx }))
        }
      }
      continue
    }
    if (block.type === 'blocks-layers') {
      // 预览：源图是 .row 的直接子元素，被 auto 边距居中；候选列被推到右侧
      const candW = Math.max(...block.candidateSvgs.map((_, i) => sizeOf(`cand.${i}`).width + 26), 60)
      const col: CellChild[] = []
      for (let i = 0; i < block.candidateSvgs.length; i++) {
        const c = await boxCell(`cand.${i}`, { before: [txt(`${String.fromCharCode(65 + i)}.`, { bold: true })] })
        col.push(flexRowTable([{ ...c, widthPx: candW }], { align: AlignmentType.RIGHT, gapPx: 0 }))
        if (i < block.candidateSvgs.length - 1) col.push(new Paragraph({ spacing: { before: 0, after: 0 }, children: [] }))
      }
      out.push(spreadRowTable(
        [await figPara('source')],
        col,
        candW + 12,
      ))
      continue
    }
    if (block.type === 'blocks-connect') {
      const top: LayoutCell[] = []
      for (let i = 0; i < block.topSvgs.length; i++) {
        top.push(await boxCell(`top.${i}`, { borders: OPT_BORDERS }))
      }
      if (top.length) out.push(flexRowTable(top, { align: rowAlignDefault }))
      const bottom: LayoutCell[] = []
      for (let i = 0; i < block.bottomSvgs.length; i++) {
        bottom.push(await boxCell(`bottom.${i}`, { borders: OPT_BORDERS }))
      }
      if (bottom.length) out.push(flexRowTable(bottom, { align: rowAlignDefault }))
      continue
    }
    if (block.type === 'blocks') {
      const cols = lay.columns || 2
      const cells: Paragraph[][] = []
      for (let i = 0; i < block.items.length; i++) {
        const it = block.items[i]
        cells.push([
          txt(`${i + 1}. ${it.prompt}`, { align: AlignmentType.LEFT }),
          await figPara(`item.${it.id}`),
          txt(teacher ? `（ ${it.answer} ）个` : '（　　）个'),
        ])
      }
      out.push(gridTable(cells, cols, { cardBorders: true }))
      continue
    }
    if (block.type === 'blocks-add') {
      // 预览：目标图是 .row 的直接子元素，被 auto 边距居中；右侧 media-grid 两列被推到右边
      const inner: Paragraph[][] = []
      for (let i = 0; i < block.items.length; i++) {
        const it = block.items[i]
        inner.push([
          txt(`${i + 1}.`, { align: AlignmentType.LEFT }),
          await figPara(`item.${it.id}`),
          txt(teacher ? `（ ${it.need} ）个` : '（　　）个'),
        ])
      }
      const innerCols = 2
      const cardW = Math.max(...block.items.map((it) => sizeOf(`item.${it.id}`).width + 30), 80)
      const innerW = cardW * innerCols
      const right: CellChild[] = inner.length
        ? [gridTable(inner, innerCols, { totalDxa: Math.round(innerW * DXA_PER_PX), cardBorders: true })]
        : [new Paragraph({ children: [] })]
      out.push(spreadRowTable([await figPara('target')], right, innerW + 8))
      continue
    }

    for (const { key } of blockFigureEntries(block).slice(0, 12)) {
      out.push(await figPara(key))
    }
  }

  // Word/LibreOffice 会把相邻的两个表格合并成一个，导致列宽错乱；相邻表格之间插入一个极小的空段落
  for (let i = out.length - 1; i > 0; i--) {
    if (out[i] instanceof Table && out[i - 1] instanceof Table) {
      out.splice(i, 0, new Paragraph({
        spacing: { before: 0, after: 0, line: 20, lineRule: 'exact' as any },
        children: [],
      }))
    }
  }

  await appendCanvasBoxes(out, paper, font)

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
export async function exportPaperToDocxBuffer(paper: PaperDocument, options?: ExportWordOptions): Promise<Buffer> {
  const blob = await exportPaperToDocxBlob(paper, options)
  if (typeof Buffer !== 'undefined' && typeof (blob as any).arrayBuffer === 'function') {
    return Buffer.from(await blob.arrayBuffer())
  }
  // 极端环境回退
  const { Packer } = await import('docx')
  // 无法复用已构建 Document，再走 blob
  throw new Error('exportPaperToDocxBuffer: Blob.arrayBuffer unavailable')
}
