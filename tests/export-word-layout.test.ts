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

describe('Word 页眉页脚', () => {
  async function parts(paper: Parameters<typeof exportPaperToDocxBlob>[0]) {
    const blob = await exportPaperToDocxBlob(paper)
    const JSZip = (await import('jszip')).default
    const zip = await JSZip.loadAsync(Buffer.from(await blob.arrayBuffer()))
    const read = async (name: string) => (zip.file(name) ? zip.file(name)!.async('string') : '')
    const rels = await read('word/_rels/document.xml.rels')
    const doc = await read('word/document.xml')
    const sect = doc.match(/<w:sectPr[\s\S]*?<\/w:sectPr>/)?.[0] || ''
    const target = (kind: 'header' | 'footer', type: 'first' | 'default') => {
      const id = sect.match(new RegExp(`<w:${kind}Reference w:type="${type}" r:id="([^"]+)"`))?.[1]
      const t = id && rels.match(new RegExp(`Id="${id}"[^>]*Target="([^"]+)"|Target="([^"]+)"[^>]*Id="${id}"`))
      const file = t ? (t[1] || t[2]) : ''
      return file ? read(`word/${file.replace(/^\/?word\//, '')}`) : Promise.resolve('')
    }
    return {
      sect,
      firstHeader: await target('header', 'first'),
      contHeader: await target('header', 'default'),
      firstFooter: await target('footer', 'first'),
      contFooter: await target('footer', 'default'),
    }
  }

  it('首页用首页页眉（空则不出现「（续）」），续页用续页页眉', async () => {
    const paper = buildGrade2UpperFinal(20261212)
    const r = await parts(paper)
    expect(r.sect).toContain('<w:titlePg/>')
    expect(r.firstHeader).not.toContain('（续）')
    expect(r.contHeader).toContain('（续）')
  })

  it('页脚页码使用 PAGE 域', async () => {
    const paper = buildGrade2UpperFinal(20261212)
    const r = await parts(paper)
    for (const xml of [r.firstFooter, r.contFooter]) {
      expect(xml).toMatch(/PAGE/)
      expect(xml).toContain('fldChar')
      expect(xml).not.toMatch(/<w:t[^>]*>1<\/w:t>/)
    }
  })
})

describe('非自定义题型单图宽度', () => {
  it('shapes 图保存的 figureWidths 出现在 Word 导出尺寸里', async () => {
    const { createShapesBlock } = await import('../src/generators/shapes')
    const shapes = createShapesBlock({ title: '图形认识', count: 3, seed: 7 })
    shapes.items = shapes.items.slice(0, 2)
    shapes.figureWidths = { [`item.${shapes.items[0].id}`]: 180 }
    const paper = {
      version: 1 as const,
      meta: createDefaultMeta(),
      blocks: [shapes],
    }
    const xml = await docXml(paper)
    expect(xml).not.toContain('[图]')
    // 180px = 1714500 EMU；默认 110px = 1047750 EMU
    expect(xml).toMatch(/<a:ext [^>]*cx="1714500"/)
    expect(xml).toMatch(/<a:ext [^>]*cx="1047750"/)
  })

  it('blockFigureEntries 覆盖所有带图的非自定义题型', async () => {
    const { blockFigureEntries } = await import('../src/utils/figure-size')
    const svg = '<svg viewBox="0 0 10 10"></svg>'
    const base = { id: 'b', title: '', config: {} }
    const samples: any[] = [
      { ...base, type: 'train', items: [{ id: 't1', svg }] },
      { ...base, type: 'connect', item: { svg } },
      { ...base, type: 'solids', svg, questions: [] },
      { ...base, type: 'blocks', items: [{ id: 'k1', svg }] },
      { ...base, type: 'blocks-match', targetSvg: svg, candidateSvgs: [svg] },
      { ...base, type: 'blocks-layers', sourceSvg: svg, candidateSvgs: [svg] },
      { ...base, type: 'blocks-add', targetSvg: svg, items: [{ id: 'a1', partialSvg: svg }] },
      { ...base, type: 'blocks-connect', topSvgs: [svg], bottomSvgs: [svg] },
      { ...base, type: 'compose', targetSvgs: [svg], optionSvgs: [svg] },
      { ...base, type: 'packaging', itemSvgs: [svg], boxSvgs: [svg] },
      { ...base, type: 'pattern', items: [{ id: 'p1', sequenceSvg: svg, choiceSvgs: [svg] }] },
      { ...base, type: 'shapes', items: [{ id: 's1', svg }] },
      { ...base, type: 'graphics', svg },
    ]
    for (const s of samples) {
      const entries = blockFigureEntries(s)
      expect(entries.length, s.type).toBeGreaterThan(0)
      expect(new Set(entries.map((e) => e.key)).size).toBe(entries.length)
    }
  })
})

describe('Word 原图比例与图排列', () => {
  const squarePng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAJUlEQVR42mPQ26L3n5aYYdSCUQtGLRi1YNSCUQtGLRi1YGhYAACPSqH9G/fCtQAAAABJRU5ErkJggg=='

  it('读取 PNG 原图尺寸', async () => {
    const { aspectFromRasterDataUrl } = await import('../src/utils/figure-size')
    expect(aspectFromRasterDataUrl(squarePng)).toBe(1)
  })

  it('自定义题原图按原图比例导出并水平居中', async () => {
    const block = createCustomBlock({
      title: '填一填',
      items: [createCustomItem({ stem: '下图', imageDataUrl: squarePng, preferVector: false, figureWidthPx: 120 })],
      layout: { columns: 1, figureScale: 1 },
    })
    const paper = { version: 1 as const, meta: createDefaultMeta(), blocks: [block] }
    const xml = await docXml(paper)
    // 120px 宽，正方形 → 高也是 120px；120px = 1143000 EMU
    expect(xml).toMatch(/<wp:extent cx="1143000" cy="1143000"\/>/)
    const idx = xml.indexOf('<w:drawing>')
    const pStart = xml.lastIndexOf('<w:p>', idx) >= 0 ? xml.lastIndexOf('<w:p>', idx) : xml.lastIndexOf('<w:p ', idx)
    expect(xml.slice(pStart, idx)).toContain('<w:jc w:val="center"/>')
  })

  it('非自定义图形题按预览排列：横排/网格写入表格，且没有相邻表格', async () => {
    const { generateBlocksConnectBlock, generatePackagingBlock, generatePatternBlock } = await import('../src/generators/grade1-visual')
    const blocks = [
      generateBlocksConnectBlock({ seed: 1 }),
      generatePackagingBlock({ seed: 1 }),
      generatePatternBlock({ seed: 1 }),
    ]
    const paper = { version: 1 as const, meta: createDefaultMeta(), blocks: blocks as any }
    const xml = await docXml(paper)
    expect(xml).not.toContain('[图]')
    expect((xml.match(/<w:tbl>/g) || []).length).toBeGreaterThanOrEqual(5)
    expect(xml).not.toContain('</w:tbl><w:tbl>')
  })
})


describe('Word pagination shares preview assignment', () => {
  it('pageBlockIds forces Word page breaks', async () => {
    const paper = buildGrade2UpperFinal(20261212)
    const ids = paper.blocks.map((b) => b.id)
    expect(ids.length).toBeGreaterThanOrEqual(3)
    const blob = await exportPaperToDocxBlob(paper, {
      pageBlockIds: [[ids[0]], ids.slice(1)],
    })
    const JSZip = (await import('jszip')).default
    const zip = await JSZip.loadAsync(Buffer.from(await blob.arrayBuffer()))
    const doc = await zip.file('word/document.xml')!.async('string')
    expect(doc).toMatch(/w:type="page"/)
  })

  it('section-aware estimates include major/sub titles', async () => {
    const { heightsForPaper } = await import('../src/utils/pagination')
    const paper = buildGrade2UpperFinal(20261212)
    const bare = heightsForPaper(paper.blocks, paper.meta.fontSize)
    const withSec = heightsForPaper(paper.blocks, paper.meta.fontSize, paper.sections)
    const first = paper.blocks[0].id
    expect(withSec[first]).toBeGreaterThan(bare[first])
  })
})

describe('canvasLayout Word export', () => {
  it('emits each box once via page-anchored textboxes without flow title duplicate', async () => {
    const { buildGrade1LowerFinal } = await import('../src/generators/grade-papers')
    const { seedCanvasFromFlowApprox } = await import('../src/utils/flatten-canvas')
    const paper = buildGrade1LowerFinal(20261212)
    seedCanvasFromFlowApprox(paper)
    expect(paper.meta.canvasLayout).toBe(true)
    expect((paper.canvasBoxes || []).length).toBeGreaterThan(10)

    const oral = (paper.canvasBoxes || []).filter((b) => b.sourceRef?.includes('.item.') && b.sourceRef.includes('.text'))
    oral.slice(0, 8).forEach((b, i) => {
      b.pageIndex = 0
      b.x = (i % 4) * 140
      b.y = 120 + Math.floor(i / 4) * 36
      b.width = 120
      b.height = 28
      b.userPlaced = true
    })

    const xml = await docXml(paper)
    const textboxCount = (xml.match(/<v:textbox/g) || []).length
    const textBoxes = (paper.canvasBoxes || []).filter((b) => b.kind !== 'svg' && b.kind !== 'image')
    // 图片改为页面浮动 ImageRun；同行 option 会合并，故 textbox 数 ≤ 文本框数
    expect(textboxCount).toBeGreaterThan(0)
    expect(textboxCount).toBeLessThanOrEqual(textBoxes.length)

    expect(xml).toMatch(/mso-position-horizontal-relative:page/)
    expect(xml).toMatch(/mso-position-vertical-relative:page/)
    expect(xml).toMatch(/mso-fit-shape-to-text:f/)
    expect(xml).not.toMatch(/mso-fit-shape-to-text:t/)

    const pagesUsed = new Set((paper.canvasBoxes || []).map((b) => b.pageIndex || 0)).size
    const pageBreaks = (xml.match(/w:br[^>]*w:type="page"/g) || []).length
    expect(pageBreaks).toBe(pagesUsed - 1)

    const title = paper.meta.title
    const titleHits = xml.split(title).length - 1
    expect(titleHits).toBeLessThanOrEqual(2)

    // Distinct horizontal offsets for oral columns
    const lefts = [...xml.matchAll(/(?:^|;|\s)left:([0-9.]+)in/g)].map((m) => m[1])
    expect(new Set(lefts).size).toBeGreaterThan(2)
  })


  it('canvasLayout with pageImages embeds full-page PNGs and skips textboxes', async () => {
    const { buildGrade1LowerFinal } = await import('../src/generators/grade-papers')
    const { seedCanvasFromFlowApprox } = await import('../src/utils/flatten-canvas')
    const paper = buildGrade1LowerFinal(20261212)
    seedCanvasFromFlowApprox(paper)

    // 1x1 PNG
    const png = Uint8Array.from(
      Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'base64',
      ),
    )
    const blob = await exportPaperToDocxBlob(paper, {
      pageImages: [
        { png, widthPx: 794, heightPx: 1123 },
        { png, widthPx: 794, heightPx: 1123 },
      ],
    })
    const JSZip = (await import('jszip')).default
    const zip = await JSZip.loadAsync(Buffer.from(await blob.arrayBuffer()))
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).not.toMatch(/<v:textbox/)
    expect(xml).toMatch(/a:blip|v:imagedata|Drawing|pic:pic/)
    const media = Object.keys(zip.files).filter((f) => f.startsWith('word/media/'))
    expect(media.length).toBeGreaterThanOrEqual(1)
    // 两页各嵌一张图（相同 png 可能只存一份 media）
    const blips = (xml.match(/a:blip /g) || []).length + (xml.match(/<w:drawing>/g) || []).length
    expect(blips).toBeGreaterThanOrEqual(2)
    const pageBreaks = (xml.match(/w:br[^>]*w:type="page"/g) || []).length
    expect(pageBreaks).toBe(1)
  })

})
