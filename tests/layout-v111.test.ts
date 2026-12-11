import { describe, expect, it } from 'vitest'
import { buildReferenceSamplePaper } from '../src/generators/sample-paper'
import { createTrainBlock } from '../src/generators/train'
import { generateSolidsBlock, generatePatternBlock, generateBlocksLayersBlock } from '../src/generators/grade1-visual'
import { createConnectBlock } from '../src/generators/connect'
import { majorSectionTitle, subQuestionTitle } from '../src/types/paper'
import { paginateBlocks, heightsForPaper } from '../src/utils/pagination'

describe('v1.1.1 layout fixes', () => {
  it('sample paper has sections and pinyin off by default', () => {
    const paper = buildReferenceSamplePaper(20261211)
    expect(paper.meta.showPinyin).toBe(false)
    expect(paper.sections?.length).toBeGreaterThanOrEqual(4)
    const first = paper.sections![0]
    expect(first.title).toContain('算一算')
    expect(first.blockIds.length).toBe(3)
    expect(first.score).toBe(24)
    // 默认生成器不再塞拼音
    for (const b of paper.blocks) {
      expect(b.pinyin).toBeFalsy()
    }
  })

  it('generators do not inject default pinyin', () => {
    expect(createTrainBlock({ seed: 1 }).pinyin).toBeUndefined()
    expect(generateSolidsBlock({ seed: 1 }).pinyin).toBeUndefined()
    expect(generatePatternBlock({ seed: 1 }).pinyin).toBeUndefined()
  })

  it('section title helpers produce 大题/小题 hierarchy', () => {
    expect(majorSectionTitle(0, '算一算', 24)).toBe('一、算一算。（24分）')
    expect(subQuestionTitle(1, '直接写出得数', 12)).toBe('1. 直接写出得数。（12分）')
    expect(subQuestionTitle(1, '哪两块可以拼成？', 8)).toBe('1. 哪两块可以拼成？（8分）')
    expect(subQuestionTitle(2, '看谁算得又对又快', 8)).toBe('2. 看谁算得又对又快。（8分）')
  })

  it('connect svg already includes answer circles (no need for duplicate row)', () => {
    const block = createConnectBlock({ seed: 3, count: 4 })
    // svg 内含 circle + 数字
    const circles = (block.item.svg.match(/<circle/g) || []).length
    expect(circles).toBeGreaterThanOrEqual(4)
    expect(block.item.answers).toHaveLength(4)
  })

  it('layers candidates never render empty svg', () => {
    const block = generateBlocksLayersBlock({ seed: 20261221, candidates: 4 })
    expect(block.candidateSvgs).toHaveLength(4)
    for (const svg of block.candidateSvgs) {
      expect(svg).toContain('polygon')
    }
  })

  it('pagination keeps each block on a single page slice', () => {
    const paper = buildReferenceSamplePaper(20261211)
    const pages = paginateBlocks(
      paper.blocks.map((b) => b.id),
      heightsForPaper(paper.blocks, paper.meta.fontSize),
    )
    expect(pages.length).toBeGreaterThanOrEqual(2)
    const seen = new Set<string>()
    for (const p of pages) {
      for (const id of p.blockIds) {
        expect(seen.has(id)).toBe(false)
        seen.add(id)
      }
    }
    expect(seen.size).toBe(paper.blocks.length)
    // 页脚编号从 1 开始对应 pageIndex+1
    pages.forEach((p, i) => expect(p.pageIndex).toBe(i))
  })
})
