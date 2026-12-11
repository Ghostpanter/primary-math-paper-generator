import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  ImageRun,
} from 'docx'
import type { PaperDocument, PaperBlock, MentalBlock } from '../types/paper'
import { CN_SECTION } from '../types/paper'

const noBorder = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
}

function metaLines(paper: PaperDocument): Paragraph[] {
  const m = paper.meta
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: m.title, bold: true, size: 36, font: m.fontFamily })],
      spacing: { after: 200 },
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: `学校：${m.school || '________'}  班级：${m.className || '________'}  姓名：${m.studentName || '________'}  日期：${m.date || '________'}  满分：${m.totalScore}`,
          size: 21,
          font: m.fontFamily,
        }),
      ],
      spacing: { after: 300 },
    }),
  ]
}

function titleParagraph(block: PaperBlock, index: number, font: string): Paragraph[] {
  const out: Paragraph[] = []
  if (block.pinyin) {
    out.push(
      new Paragraph({
        children: [new TextRun({ text: block.pinyin, size: 16, font, color: '444444' })],
        spacing: { before: 160, after: 40 },
      }),
    )
  }
  let t = block.title.replace(/^[一二三四五六七八九十]+[、.．]\s*/, '').replace(/（\d+分）/g, '')
  const score = block.score != null ? `（${block.score}分）` : ''
  out.push(
    new Paragraph({
      children: [
        new TextRun({
          text: `${CN_SECTION[index] || index + 1}、${t}${score}`,
          bold: true,
          size: 24,
          font,
        }),
      ],
      spacing: { before: block.pinyin ? 40 : 200, after: 120 },
    }),
  )
  return out
}

function mentalParagraphs(block: MentalBlock, index: number, font: string): (Paragraph | Table)[] {
  const cols = Math.max(1, block.config.columns)
  const out: (Paragraph | Table)[] = [...titleParagraph(block, index, font)]
  const fixedRows: TableRow[] = []
  for (let i = 0; i < block.items.length; i += cols) {
    const cells = []
    for (let c = 0; c < cols; c++) {
      const item = block.items[i + c]
      cells.push(
        new TableCell({
          width: { size: Math.floor(9000 / cols), type: WidthType.DXA },
          borders: noBorder,
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: item ? `${i + c + 1}. ${item.text}` : '',
                  size: 22,
                  font,
                }),
              ],
              spacing: { after: 80 },
            }),
          ],
        }),
      )
    }
    fixedRows.push(new TableRow({ children: cells }))
  }
  out.push(new Table({ width: { size: 9000, type: WidthType.DXA }, rows: fixedRows }))
  return out
}

async function svgToPngBytes(svg: string, scale = 2): Promise<Uint8Array | null> {
  try {
    if (typeof document === 'undefined') return null
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const img = new Image()
    const loaded = new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('svg load failed'))
    })
    img.src = url
    await loaded
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, img.width * scale)
    canvas.height = Math.max(1, img.height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    URL.revokeObjectURL(url)
    const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'))
    if (!pngBlob) return null
    return new Uint8Array(await pngBlob.arrayBuffer())
  } catch {
    return null
  }
}

async function addSvg(
  children: (Paragraph | Table)[],
  svg: string,
  font: string,
  width = 140,
  height = 100,
) {
  const png = await svgToPngBytes(svg)
  if (png) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new ImageRun({
            data: png,
            transformation: { width, height },
            type: 'png',
          }),
        ],
        spacing: { after: 80 },
      }),
    )
  } else {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: '[图形：请在 PDF / 预览中查看]', size: 18, font, italics: true })],
      }),
    )
  }
}

async function blockToChildren(block: PaperBlock, index: number, font: string): Promise<(Paragraph | Table)[]> {
  if (block.type === 'mental') return mentalParagraphs(block, index, font)

  const children: (Paragraph | Table)[] = [...titleParagraph(block, index, font)]

  if (block.type === 'train') {
    for (const it of block.items) await addSvg(children, it.svg, font, 420, 70)
    return children
  }
  if (block.type === 'connect') {
    await addSvg(children, block.item.svg, font, 400, 160)
    return children
  }
  if (block.type === 'solids') {
    await addSvg(children, block.svg, font, 420, 70)
    for (const q of block.questions) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: q.text, size: 22, font })],
          spacing: { after: 60 },
        }),
      )
    }
    return children
  }
  if (block.type === 'blocks') {
    for (const it of block.items) {
      await addSvg(children, it.svg, font, 100, 90)
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: '（　　）个', size: 22, font })],
          spacing: { after: 100 },
        }),
      )
    }
    return children
  }
  if (block.type === 'blocks-match') {
    await addSvg(children, block.targetSvg, font, 120, 100)
    for (let i = 0; i < block.candidateSvgs.length; i++) {
      await addSvg(children, block.candidateSvgs[i], font, 90, 80)
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: block.labels[i], size: 20, font })],
        }),
      )
    }
    return children
  }
  if (block.type === 'blocks-layers') {
    await addSvg(children, block.sourceSvg, font, 140, 120)
    for (const svg of block.candidateSvgs) await addSvg(children, svg, font, 90, 80)
    return children
  }
  if (block.type === 'blocks-add') {
    await addSvg(children, block.targetSvg, font, 100, 90)
    for (const it of block.items) {
      await addSvg(children, it.partialSvg, font, 90, 80)
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: '（　　）个', size: 22, font })],
        }),
      )
    }
    return children
  }
  if (block.type === 'blocks-connect') {
    for (const svg of block.topSvgs) await addSvg(children, svg, font, 70, 70)
    for (const svg of block.bottomSvgs) await addSvg(children, svg, font, 90, 80)
    return children
  }
  if (block.type === 'compose') {
    for (const svg of block.targetSvgs) await addSvg(children, svg, font, 110, 60)
    for (const svg of block.optionSvgs) await addSvg(children, svg, font, 120, 70)
    return children
  }
  if (block.type === 'packaging') {
    for (let i = 0; i < block.itemSvgs.length; i++) {
      await addSvg(children, block.itemSvgs[i], font, 60, 60)
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: block.itemLabels[i], size: 20, font })],
        }),
      )
    }
    for (let i = 0; i < block.boxSvgs.length; i++) {
      await addSvg(children, block.boxSvgs[i], font, 60, 60)
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: block.boxLabels[i], size: 20, font })],
        }),
      )
    }
    return children
  }
  if (block.type === 'pattern') {
    for (const it of block.items) {
      await addSvg(children, it.sequenceSvg, font, 360, 70)
      for (const c of it.choiceSvgs) await addSvg(children, c, font, 50, 50)
    }
    return children
  }
  if (block.type === 'graphics') {
    if (block.prompt) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: block.prompt, size: 22, font })],
          spacing: { after: 100 },
        }),
      )
    }
    await addSvg(children, block.svg, font, 160, 160)
    return children
  }
  if (block.type === 'shapes') {
    for (let i = 0; i < block.items.length; i++) {
      const it = block.items[i]
      children.push(
        new Paragraph({
          children: [new TextRun({ text: `${i + 1}. ${it.prompt}`, size: 22, font })],
          spacing: { before: 100, after: 60 },
        }),
      )
      await addSvg(children, it.svg, font, 100, 90)
      children.push(
        new Paragraph({
          children: [new TextRun({ text: '答：______', size: 22, font })],
          spacing: { after: 100 },
        }),
      )
    }
    return children
  }
  return children
}

export async function exportPaperToDocxBlob(paper: PaperDocument): Promise<Blob> {
  const font = paper.meta.fontFamily
  const children: (Paragraph | Table)[] = [...metaLines(paper)]
  for (let i = 0; i < paper.blocks.length; i++) {
    children.push(...(await blockToChildren(paper.blocks[i], i, font)))
  }
  if (!paper.blocks.length) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: '（暂无题目）', size: 22, font, italics: true })],
      }),
    )
  }
  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 720, bottom: 720, left: 720, right: 720 },
          },
        },
        children,
      },
    ],
  })
  return Packer.toBlob(doc)
}
