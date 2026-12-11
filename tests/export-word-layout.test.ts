import { describe, expect, it } from 'vitest'
import { buildGrade2UpperFinal } from '../src/generators/grade-papers'
import { createCustomBlock, createCustomItem } from '../src/generators/custom'
import { createDefaultMeta } from '../src/types/paper'
import { exportPaperToDocxBlob } from '../src/utils/export-word'
import { resolveFigureWidth, resolveFigureSize } from '../src/utils/figure-size'
import { blockLayout } from '../src/utils/layout'

/** 从 docx zip 中抽出 document.xml 文本 */
async function docXml(paper: Parameters<typeof exportPaperToDocxBlob>[0]): Promise<string> {
  const blob = await exportPaperToDocxBlob(paper)
  const buf = Buffer.from(await blob.arrayBuffer())
  // docx 是 zip；用 zlib/unzip 简法：动态 import jszip 可能没有，改用手工找 OOXML 片段
  // vitest 环境可用 unzipper? 检查：用 JSZip from docx dependency? 
  // 最稳：把 blob 当 zip，用 node:zlib 不够。用 child_process unzip? 
  // docx Packer 也可 toBase64String — 仍是 zip。
  const JSZip = (await import('jszip')).default
  const zip = await JSZip.loadAsync(buf)
  const xml = await zip.file('word/document.xml')!.async('string')
  return xml
}

describe('figure-size', () => {
  it('figureWidthPx overrides figureScale', () => {
    expect(resolveFigureWidth({ figureScale: 2, figureWidthPx: 160, kind: 'svg' })).toBe(160)
    expect(resolveFigureWidth({ figureScale: 2, kind: 'svg' })).toBe(220)
    expect(resolveFigureSize({ figureScale: 1, figureWidthPx: 200, aspect: 2 }).height).toBe(100)
  })
})

describe('Word export layout', () => {
  it('grade2 upper mental uses multi-column table and shows sub title', async () => {
    const paper = buildGrade2UpperFinal(20261212)
    const mental = paper.blocks.find((b) => b.type === 'mental')
    expect(mental?.type).toBe('mental')
    if (mental?.type !== 'mental') return
    const cols = blockLayout(mental).columns || mental.config.columns
    expect(cols).toBe(4)

    const xml = await docXml(paper)
    // 小题标题（单题块）
    expect(xml).toContain('表内乘除口算')
    expect(xml).toContain('填一填')
    // 表格列（tblGrid / gridCol 出现次数应 >= columns）
    const gridCols = xml.match(/<w:gridCol /g) || []
    expect(gridCols.length).toBeGreaterThanOrEqual(cols)
    // 不应再是纯逐题段落编号主导：至少有表格
    expect(xml).toContain('<w:tbl>')
  })

  it('exports raster imageDataUrl and respects figureWidthPx', async () => {
    // 1x1 PNG
    const png =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    const block = createCustomBlock({
      title: '看图',
      items: [
        createCustomItem({
          stem: '图中有几个？',
          imageDataUrl: png,
          preferVector: false,
          figureWidthPx: 180,
        }),
      ],
      layout: { columns: 1, figureScale: 1 },
    })
    const paper = {
      version: 1 as const,
      meta: createDefaultMeta(),
      blocks: [block],
      sections: [{ id: 's1', title: '看图写数', score: 10, blockIds: [block.id] }],
    }
    const blob = await exportPaperToDocxBlob(paper)
    const buf = Buffer.from(await blob.arrayBuffer())
    const JSZip = (await import('jszip')).default
    const zip = await JSZip.loadAsync(buf)
    const media = Object.keys(zip.files).filter((k) => k.startsWith('word/media/'))
    expect(media.length).toBeGreaterThanOrEqual(1)
    const xml = await zip.file('word/document.xml')!.async('string')
    // Drawing 中的 cx 与宽度相关（EMUs）；180px ≈ 180*9525 = 1714500
    expect(xml).toMatch(/<a:ext [^>]*cx="1714500"/)
  })

  it('optionMark box uses □ not A. B.', async () => {
    const block = createCustomBlock({
      title: '选择',
      items: [createCustomItem({ stem: '选一个', options: ['红', '蓝'] })],
      layout: { columns: 1, optionMark: 'box', showItemNumbers: false },
    })
    const paper = {
      version: 1 as const,
      meta: createDefaultMeta(),
      blocks: [block],
    }
    const xml = await docXml(paper)
    expect(xml).toContain('红□')
    expect(xml).toContain('蓝□')
    expect(xml).not.toContain('A. 红')
  })
})
