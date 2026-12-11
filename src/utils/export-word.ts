import {
  Document, Packer, Paragraph, TextRun, AlignmentType, ImageRun,
} from 'docx'
import type { PaperDocument, PaperBlock } from '../types/paper'
import { sectionTitle, majorSectionTitle, subQuestionTitle } from '../types/paper'

async function svgToPngBytes(svg: string, scale = 2): Promise<Uint8Array | null> {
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

async function imgPara(svg: string, w = 110, h = 90): Promise<Paragraph> {
  const png = await svgToPngBytes(svg)
  if (!png) return new Paragraph({ children: [new TextRun({ text: '[图]', italics: true, size: 18 })] })
  return new Paragraph({
    children: [new ImageRun({ data: png, transformation: { width: w, height: h }, type: 'png' })],
  })
}

function collectSvgs(block: PaperBlock): string[] {
  switch (block.type) {
    case 'train': return block.items.map((i) => i.svg)
    case 'connect': return [block.item.svg]
    case 'solids': return [block.svg]
    case 'blocks-match': return [block.targetSvg, ...block.candidateSvgs]
    case 'compose': return [...block.targetSvgs, ...block.optionSvgs]
    case 'packaging': return [...block.itemSvgs, ...block.boxSvgs]
    case 'pattern': return block.items.flatMap((it) => [it.sequenceSvg, ...it.choiceSvgs])
    case 'blocks-layers': return [block.sourceSvg, ...block.candidateSvgs]
    case 'blocks-connect': return [...block.topSvgs, ...block.bottomSvgs]
    case 'blocks': return block.items.map((i) => i.svg)
    case 'blocks-add': return [block.targetSvg, ...block.items.map((i) => i.partialSvg)]
    case 'shapes': return block.items.map((i) => i.svg)
    case 'graphics': return [block.svg]
    default: return []
  }
}

export async function exportPaperToDocxBlob(paper: PaperDocument): Promise<Blob> {
  const font = paper.meta.fontFamily
  const out: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: paper.meta.title, bold: true, size: 36, font })],
      spacing: { after: 200 },
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: `学校：${paper.meta.school || '________'} 班级：${paper.meta.className || '________'} 姓名：${paper.meta.studentName || '________'} 日期：${paper.meta.date} 满分：${paper.meta.totalScore}`,
          size: 20,
          font,
        }),
      ],
      spacing: { after: 240 },
    }),
  ]

  const showPy = !!paper.meta.showPinyin
  const sectionOf = new Map<string, { si: number; pos: number; multi: boolean; title: string; score?: number; pinyin?: string }>()
  paper.sections?.forEach((sec, si) => {
    sec.blockIds.forEach((id, pos) => {
      sectionOf.set(id, {
        si,
        pos,
        multi: sec.blockIds.length > 1,
        title: sec.title,
        score: sec.score,
        pinyin: sec.pinyin,
      })
    })
  })

  for (let index = 0; index < paper.blocks.length; index++) {
    const block = paper.blocks[index]
    const info = sectionOf.get(block.id)
    if (info) {
      if (info.pos === 0) {
        if (showPy && info.pinyin) {
          out.push(new Paragraph({ children: [new TextRun({ text: info.pinyin, size: 16, font, color: '555555' })] }))
        }
        out.push(
          new Paragraph({
            children: [new TextRun({ text: majorSectionTitle(info.si, info.title, info.score), bold: true, size: 24, font })],
            spacing: { before: 160, after: 80 },
          }),
        )
      }
      if (info.multi) {
        out.push(
          new Paragraph({
            children: [new TextRun({ text: subQuestionTitle(info.pos + 1, block.title, block.score), bold: true, size: 22, font })],
            spacing: { before: 100, after: 80 },
          }),
        )
      }
    } else {
      if (showPy && block.pinyin) {
        out.push(new Paragraph({ children: [new TextRun({ text: block.pinyin, size: 16, font, color: '555555' })] }))
      }
      const title = /^[一二三四五六七八九十]+、/.test(block.title)
        ? (block.score != null && !/（\d+分）/.test(block.title) ? `${block.title}（${block.score}分）` : block.title)
        : sectionTitle(index, block.title, block.score)
      out.push(new Paragraph({ children: [new TextRun({ text: title, bold: true, size: 24, font })], spacing: { before: 160, after: 100 } }))
    }

    if (block.type === 'mental') {
      for (let i = 0; i < block.items.length; i++) {
        out.push(new Paragraph({ children: [new TextRun({ text: `${i + 1}. ${block.items[i].text}`, size: 22, font })] }))
      }
      continue
    }
    for (const svg of collectSvgs(block).slice(0, 12)) {
      out.push(await imgPara(svg))
    }
    if (block.type === 'solids') {
      for (const q of block.questions) {
        out.push(new Paragraph({ children: [new TextRun({ text: q.text, size: 21, font })] }))
      }
    }
    if (block.type === 'blocks' || block.type === 'blocks-add') {
      out.push(new Paragraph({ children: [new TextRun({ text: '（　　）个', size: 21, font })] }))
    }
  }

  const doc = new Document({
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 720, bottom: 720, left: 720, right: 720 } } },
      children: out,
    }],
  })
  return Packer.toBlob(doc)
}
