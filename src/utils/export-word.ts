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
import type { PaperDocument, PaperBlock, MentalBlock, BlocksBlock, ShapesBlock, GraphicsBlock } from '../types/paper'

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

function mentalParagraphs(block: MentalBlock, font: string): (Paragraph | Table)[] {
  const cols = Math.max(1, block.config.columns)
  const out: (Paragraph | Table)[] = [
    new Paragraph({
      children: [
        new TextRun({
          text: `${block.title}${block.score != null ? `（${block.score}分）` : ''}`,
          bold: true,
          size: 24,
          font,
        }),
      ],
      spacing: { before: 200, after: 120 },
    }),
  ]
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

async function blockToChildren(block: PaperBlock, font: string): Promise<(Paragraph | Table)[]> {
  if (block.type === 'mental') return mentalParagraphs(block, font)

  const head = new Paragraph({
    children: [
      new TextRun({
        text: `${block.title}${block.score != null ? `（${block.score}分）` : ''}`,
        bold: true,
        size: 24,
        font,
      }),
    ],
    spacing: { before: 200, after: 120 },
  })

  if (block.type === 'graphics') {
    const g = block as GraphicsBlock
    const children: (Paragraph | Table)[] = [head]
    if (g.prompt) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: g.prompt, size: 22, font })],
          spacing: { after: 100 },
        }),
      )
    }
    const png = await svgToPngBytes(g.svg)
    if (png) {
      children.push(
        new Paragraph({
          children: [
            new ImageRun({
              data: png,
              transformation: { width: 160, height: 160 },
              type: 'png',
            }),
          ],
        }),
      )
    } else {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: '[图形：请在 PDF 或预览中查看]', size: 20, font, italics: true })],
        }),
      )
    }
    return children
  }

  const items = (block as BlocksBlock | ShapesBlock).items
  const children: (Paragraph | Table)[] = [head]
  for (let i = 0; i < items.length; i++) {
    const it = items[i]
    children.push(
      new Paragraph({
        children: [new TextRun({ text: `${i + 1}. ${it.prompt}`, size: 22, font })],
        spacing: { before: 100, after: 60 },
      }),
    )
    const png = await svgToPngBytes(it.svg)
    if (png) {
      children.push(
        new Paragraph({
          children: [
            new ImageRun({
              data: png,
              transformation: { width: 120, height: 100 },
              type: 'png',
            }),
          ],
          spacing: { after: 60 },
        }),
      )
    }
    children.push(
      new Paragraph({
        children: [new TextRun({ text: '答：______', size: 22, font })],
        spacing: { after: 120 },
      }),
    )
  }
  return children
}

export async function exportPaperToDocxBlob(paper: PaperDocument): Promise<Blob> {
  const font = paper.meta.fontFamily
  const children: (Paragraph | Table)[] = [...metaLines(paper)]
  for (const block of paper.blocks) {
    children.push(...(await blockToChildren(block, font)))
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
