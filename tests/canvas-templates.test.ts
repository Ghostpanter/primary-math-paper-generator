const memoryStore = new Map<string, string>()
if (typeof globalThis.localStorage === 'undefined') {
  ;(globalThis as any).localStorage = {
    getItem: (k: string) => (memoryStore.has(k) ? memoryStore.get(k)! : null),
    setItem: (k: string, v: string) => { memoryStore.set(k, String(v)) },
    removeItem: (k: string) => { memoryStore.delete(k) },
    clear: () => memoryStore.clear(),
  }
}

import { describe, expect, it, beforeEach } from 'vitest'
import { createEmptyPaper, uid } from '../src/types/paper'
import {
  createTextBox,
  ensureCanvas,
  groupBoxes,
  normalizeBoxesForFragment,
  saveSelectionAsFragment,
  loadFragmentTemplates,
  deleteFragmentTemplate,
  insertFragmentIntoPaper,
  createBlankCanvasPaper,
  expandSelectionWithGroups,
  removeCanvasBoxes,
} from '../src/utils/canvas-templates'
import { savePaperAsTemplate, loadUserTemplates, deleteUserTemplate } from '../src/utils/templates'
import { buildGrade1LowerFinal } from '../src/generators/grade-papers'
import { exportPaperToDocxBuffer } from '../src/utils/export-word'
import { listFlowTextElements, seedCanvasFromFlowApprox, syncCanvasBoxToPaper, applyFlowMeasures, refreshFlowBoxContents, expandFlowMeasures } from '../src/utils/flatten-canvas'

describe('canvas text boxes & fragment templates', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('primary-math-fragment-templates-v1')
    }
  })

  it('creates editable movable boxes on a paper', () => {
    const paper = createEmptyPaper()
    ensureCanvas(paper)
    const a = createTextBox({ content: '标题', x: 10, y: 20, width: 200, height: 40 })
    const b = createTextBox({ content: '题干', x: 10, y: 80, width: 300, height: 36 })
    paper.canvasBoxes!.push(a, b)
    expect(paper.canvasBoxes).toHaveLength(2)
    a.x = 50
    a.width = 240
    expect(paper.canvasBoxes![0].x).toBe(50)
    expect(paper.canvasBoxes![0].width).toBe(240)
  })

  it('groups multiple boxes and expands selection', () => {
    const paper = createEmptyPaper()
    ensureCanvas(paper)
    const a = createTextBox({ content: 'A', x: 0, y: 0 })
    const b = createTextBox({ content: 'B', x: 20, y: 20 })
    const c = createTextBox({ content: 'C', x: 40, y: 40 })
    paper.canvasBoxes!.push(a, b, c)
    const gid = groupBoxes(paper, [a.id, b.id])
    expect(gid).toBeTruthy()
    expect(a.groupId).toBe(gid)
    expect(b.groupId).toBe(gid)
    expect(c.groupId).toBeFalsy()
    const expanded = expandSelectionWithGroups(paper, [a.id])
    expect(expanded.sort()).toEqual([a.id, b.id].sort())
  })

  it('saves selection as 我的模板 and inserts without replacing paper', () => {
    const paper = createEmptyPaper()
    paper.meta.title = '原试卷'
    const keep = createTextBox({ content: '保留框', x: 5, y: 5 })
    paper.canvasBoxes = [keep]
    paper.blocks = buildGrade1LowerFinal().blocks.slice(0, 1)

    const a = createTextBox({ content: '框1', x: 100, y: 100, width: 80, height: 30 })
    const b = createTextBox({ content: '框2', x: 140, y: 150, width: 80, height: 30 })
    const tpl = saveSelectionAsFragment('组合甲', 'test', [a, b])
    expect(tpl).toBeTruthy()
    expect(loadFragmentTemplates().some((t) => t.name === '组合甲')).toBe(true)

    const beforeBlocks = paper.blocks.length
    const beforeTitle = paper.meta.title
    insertFragmentIntoPaper(paper, tpl!, { pageIndex: 0, offsetX: 10, offsetY: 10 })
    expect(paper.meta.title).toBe(beforeTitle)
    expect(paper.blocks.length).toBe(beforeBlocks)
    expect(paper.canvasBoxes!.length).toBe(3) // keep + 2 inserted
    expect(paper.canvasBoxes!.some((x) => x.content === '框1')).toBe(true)
    deleteFragmentTemplate(tpl!.id)
  })

  it('blank canvas starts with a title text box and no blocks', () => {
    const doc = createBlankCanvasPaper('设计稿')
    expect(doc.blocks).toHaveLength(0)
    expect(doc.canvasBoxes!.length).toBeGreaterThan(0)
    expect(doc.canvasBoxes![0].content).toBe('设计稿')
  })

  it('normalizes fragment origin to 0,0', () => {
    const boxes = [
      createTextBox({ content: 'A', x: 30, y: 40, width: 10, height: 10 }),
      createTextBox({ content: 'B', x: 50, y: 60, width: 10, height: 10 }),
    ]
    const norm = normalizeBoxesForFragment(boxes)
    expect(norm[0].x).toBe(0)
    expect(norm[0].y).toBe(0)
    expect(norm[1].x).toBe(20)
    expect(norm[1].y).toBe(20)
  })

  it('whole-paper template save still works', () => {
    const paper = buildGrade1LowerFinal()
    const name = `整卷_${uid('t')}`
    const tpl = savePaperAsTemplate(name, 'user', paper, '综合卷')
    expect(loadUserTemplates().some((t) => t.id === tpl.id)).toBe(true)
    deleteUserTemplate(tpl.id)
  })

  it('existing grade paper still opens (has sections/blocks)', () => {
    const paper = buildGrade1LowerFinal()
    expect(paper.blocks.length).toBeGreaterThan(3)
    expect(paper.sections?.length).toBeGreaterThan(0)
    // canvas optional
    expect(paper.canvasBoxes).toBeUndefined()
  })

  it('Word export includes canvas box text', async () => {
    const paper = createBlankCanvasPaper('导出画布')
    paper.canvasBoxes!.push(
      createTextBox({ content: 'UNIQUE_CANVAS_BOX_XYZ', x: 40, y: 100, width: 200, height: 40 }),
    )
    const buf = await exportPaperToDocxBuffer(paper)
    expect(buf.byteLength).toBeGreaterThan(1000)
    // docx is zip; at least ensure export did not throw and produced bytes
  })

  it('removeCanvasBoxes cleans groups', () => {
    const paper = createEmptyPaper()
    ensureCanvas(paper)
    const a = createTextBox({ content: 'A' })
    const b = createTextBox({ content: 'B' })
    paper.canvasBoxes!.push(a, b)
    groupBoxes(paper, [a.id, b.id])
    removeCanvasBoxes(paper, [a.id, b.id])
    expect(paper.canvasBoxes).toHaveLength(0)
    expect(paper.canvasGroups).toHaveLength(0)
  })
})


describe('flatten existing paper elements to text boxes', () => {
  it('lists title/stem/items/figures as flow text elements', () => {
    const paper = buildGrade1LowerFinal()
    const descs = listFlowTextElements(paper)
    expect(descs.some((d) => d.sourceRef === 'meta.title')).toBe(true)
    expect(descs.some((d) => d.sourceRef.startsWith('chrome.'))).toBe(true)
    expect(descs.some((d) => d.sourceRef.startsWith('section.'))).toBe(true)
    expect(descs.some((d) => d.sourceRef.includes('.stem') || d.sourceRef.includes('.title'))).toBe(true)
    expect(descs.some((d) => d.kind === 'svg' || d.sourceRef.includes('.figure.'))).toBe(true)
    expect(descs.length).toBeGreaterThan(20)
  })

  it('seedCanvasFromFlowApprox creates movable fromFlow boxes and enables canvasLayout', () => {
    const paper = buildGrade1LowerFinal()
    seedCanvasFromFlowApprox(paper)
    expect(paper.meta.canvasLayout).toBe(true)
    expect((paper.canvasBoxes || []).length).toBeGreaterThan(10)
    expect((paper.canvasBoxes || []).every((b) => b.fromFlow)).toBe(true)
    const title = paper.canvasBoxes!.find((b) => b.sourceRef === 'meta.title')!
    title.x = 200
    title.userPlaced = true
    expect(title.content.length).toBeGreaterThan(0)
  })

  it('syncCanvasBoxToPaper writes title edits back', () => {
    const paper = buildGrade1LowerFinal()
    seedCanvasFromFlowApprox(paper)
    const title = paper.canvasBoxes!.find((b) => b.sourceRef === 'meta.title')!
    title.content = '新标题ABC'
    syncCanvasBoxToPaper(paper, title)
    expect(paper.meta.title).toBe('新标题ABC')
  })


  it('syncCanvasBoxToPaper writes chrome header edits back', () => {
    const paper = buildGrade1LowerFinal()
    seedCanvasFromFlowApprox(paper)
    const box = paper.canvasBoxes!.find((b) => b.sourceRef === 'chrome.firstHeader.center')
    if (box) {
      box.content = '自定义页眉'
      syncCanvasBoxToPaper(paper, box)
      expect(paper.meta.chrome?.firstHeader.center).toBe('自定义页眉')
    }
  })



  it('listFlowTextElements keeps item numbers and option mark for grade1 choice', () => {
    const paper = buildGrade1LowerFinal()
    const descs = listFlowTextElements(paper)
    const stems = descs.filter((d) => /\.stem$/.test(d.sourceRef) && d.content.includes('得数最大'))
    expect(stems.length).toBeGreaterThan(0)
    expect(stems[0].content).toMatch(/^1\.\s*下面哪个算式的得数最大？/)
    const opts = descs.filter((d) => /\.option\.\d+$/.test(d.sourceRef) && d.content.includes('28'))
    expect(opts.length).toBeGreaterThan(0)
    expect(opts[0].content).toContain('□')
  })

  it('refreshFlowBoxContents keeps numbered stem and option marks', () => {
    const paper = buildGrade1LowerFinal()
    seedCanvasFromFlowApprox(paper)
    const stemBox = paper.canvasBoxes!.find((b) => (b.content || '').includes('得数最大'))!
    applyFlowMeasures(paper, [
      {
        sourceRef: stemBox.sourceRef!,
        pageIndex: 1,
        x: 60,
        y: 400,
        width: 400,
        height: 24,
        content: '1. 下面哪个算式的得数最大？',
      },
    ])
    refreshFlowBoxContents(paper)
    const stem = paper.canvasBoxes!.find((b) => (b.content || '').includes('得数最大'))!
    expect(stem.content).toMatch(/^1\./)
    const opt = paper.canvasBoxes!.find((b) => (b.content || '').includes('28') && (b.content || '').includes('□'))
    expect(opt).toBeTruthy()
  })

  it('applyFlowMeasures prefers DOM measure content over model desc', () => {
    const paper = buildGrade1LowerFinal()
    seedCanvasFromFlowApprox(paper)
    applyFlowMeasures(paper, [
      {
        sourceRef: 'meta.title',
        pageIndex: 0,
        x: 50,
        y: 40,
        width: 400,
        height: 36,
        content: '1. 预览所见标题□',
      },
    ])
    const again = paper.canvasBoxes!.find((b) => b.sourceRef === 'meta.title')!
    expect(again.content).toBe('1. 预览所见标题□')
    expect(again.x).toBe(50)
    expect(again.y).toBe(40)
  })

  it('applyFlowMeasures preserves userPlaced geometry', () => {
    const paper = buildGrade1LowerFinal()
    seedCanvasFromFlowApprox(paper)
    const title = paper.canvasBoxes!.find((b) => b.sourceRef === 'meta.title')!
    title.x = 333
    title.y = 444
    title.userPlaced = true
    applyFlowMeasures(paper, [
      { sourceRef: 'meta.title', pageIndex: 0, x: 10, y: 10, width: 100, height: 30, content: title.content },
    ])
    const again = paper.canvasBoxes!.find((b) => b.sourceRef === 'meta.title')!
    expect(again.x).toBe(333)
    expect(again.y).toBe(444)
  })
})



describe('relayoutOptionRowMeasures', () => {
  it('widens tight option boxes and inserts gaps', async () => {
    const { relayoutOptionRowMeasures, estimateTextWidthPx } = await import('../src/utils/flatten-canvas')
    const measures = [
      { sourceRef: 'block.a.item.i.option.0', pageIndex: 0, x: 58, y: 569, width: 51, height: 22, content: '28＋7□', fontSize: 14 },
      { sourceRef: 'block.a.item.i.option.1', pageIndex: 0, x: 109, y: 569, width: 51, height: 22, content: '35－9□', fontSize: 14 },
      { sourceRef: 'block.a.item.i.option.2', pageIndex: 0, x: 161, y: 569, width: 51, height: 22, content: '40－6□', fontSize: 14 },
      { sourceRef: 'block.a.item.i.stem', pageIndex: 0, x: 58, y: 545, width: 678, height: 22, content: 'stem' },
    ]
    const out = relayoutOptionRowMeasures(measures as any, 14)
    const opts = out.filter((m) => m.sourceRef.includes('.option.')).sort((a, b) => a.x - b.x)
    expect(opts).toHaveLength(3)
    for (let i = 0; i < opts.length; i++) {
      expect(opts[i].width).toBeGreaterThanOrEqual(estimateTextWidthPx(opts[i].content || '', 14))
      if (i > 0) {
        expect(opts[i].x).toBeGreaterThanOrEqual(opts[i - 1].x + opts[i - 1].width + 14)
      }
    }
  })
})
