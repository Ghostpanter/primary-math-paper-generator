import { describe, expect, it } from 'vitest'
import { toRubyPairs, toRubyHtml, toWordPinyinLines, toPinyinString } from '../src/utils/pinyin'
import { collectPaperAnswers } from '../src/utils/answers'
import { generateMentalItems, createMentalBlock, defaultMentalConfig } from '../src/generators/mental-math'
import { buildReferenceSamplePaper } from '../src/generators/sample-paper'
import { builtinTemplates, instantiateTemplate } from '../src/utils/templates'
import { mergeMeasuredHeights, paginateBlocks, heightsForPaper } from '../src/utils/pagination'

describe('pinyin ruby', () => {
  it('produces toned per-character pairs for section titles', () => {
    const pairs = toRubyPairs('算一算')
    expect(pairs).toHaveLength(3)
    expect(pairs[0].py).toMatch(/suàn/i)
    expect(pairs[2].py).toMatch(/suàn/i)
    // 中间「一」可为变调/轻声
    expect(pairs[1].char).toBe('一')
    expect(pairs[1].py.length).toBeGreaterThan(0)
  })

  it('keeps tone sandhi for 一起', () => {
    const pairs = toRubyPairs('一起')
    expect(pairs[0].py).toMatch(/yì/i)
  })

  it('builds ruby html and word lines', () => {
    const html = toRubyHtml('连一连')
    expect(html).toContain('<ruby>')
    expect(html).toContain('<rt>')
    const { pinyinLine, charLine } = toWordPinyinLines('连一连')
    expect(charLine).toBe('连一连')
    expect(pinyinLine.split(/\s+/).length).toBeGreaterThanOrEqual(3)
    expect(toPinyinString('积木')).toContain('jī')
  })
})

describe('mental expansions', () => {
  it('unknown operand', () => {
    const items = generateMentalItems({
      ...defaultMentalConfig(),
      mode: 'unknown',
      count: 10,
      max: 10,
      seed: 11,
      chainRatio: 0,
      dedupe: true,
    })
    expect(items).toHaveLength(10)
    expect(items.every((it) => it.text.includes('□'))).toBe(true)
    expect(new Set(items.map((i) => i.text)).size).toBe(10)
  })

  it('compare sizes', () => {
    const items = generateMentalItems({
      ...defaultMentalConfig(),
      mode: 'compare',
      count: 8,
      max: 10,
      seed: 22,
      dedupe: true,
    })
    expect(items).toHaveLength(8)
    expect(items.every((it) => it.text.includes('○'))).toBe(true)
    expect(items.every((it) => ['>', '<', '='].includes(String(it.answer)))).toBe(true)
  })

  it('vertical form', () => {
    const items = generateMentalItems({
      ...defaultMentalConfig(),
      mode: 'vertical',
      count: 4,
      max: 20,
      seed: 33,
      ops: ['+', '-'],
    })
    expect(items).toHaveLength(4)
    expect(items.every((it) => it.mode === 'vertical' && it.text.includes('\n'))).toBe(true)
  })

  it('dedupe prevents duplicate texts', () => {
    const items = generateMentalItems({
      ...defaultMentalConfig(),
      count: 20,
      max: 5,
      min: 0,
      ops: ['+'],
      chainRatio: 0,
      seed: 44,
      dedupe: true,
    })
    expect(new Set(items.map((i) => i.text)).size).toBe(items.length)
  })
})

describe('answers + templates + measured heights', () => {
  it('collects answers from reference paper', () => {
    const paper = buildReferenceSamplePaper(20261211)
    const entries = collectPaperAnswers(paper)
    expect(entries.length).toBe(paper.blocks.length)
    const mental = entries.find((e) => e.label.includes('直接写出得数') || e.label.includes('算一算'))
    expect(mental?.answers.length).toBeGreaterThan(0)
  })

  it('builtin grade1 template instantiates', () => {
    const tpl = builtinTemplates().find((t) => t.id === 'builtin-grade1-ref')!
    const paper = instantiateTemplate(tpl, 20261211)
    expect(paper.blocks.length).toBeGreaterThan(5)
    expect(paper.meta.showPinyin).toBe(false)
  })

  it('mergeMeasuredHeights prefers DOM px', () => {
    const paper = buildReferenceSamplePaper(20261211)
    const est = heightsForPaper(paper.blocks, 14)
    const id = paper.blocks[0].id
    const merged = mergeMeasuredHeights(est, { [id]: 379.5 }) // ~100mm at 96dpi
    expect(merged[id]).toBeCloseTo(100, 0)
    const pages = paginateBlocks(paper.blocks.map((b) => b.id), merged)
    expect(pages.length).toBeGreaterThanOrEqual(1)
  })

  it('createMentalBlock stores answers', () => {
    const b = createMentalBlock({ count: 3, seed: 1, chainRatio: 0 })
    expect(b.items.every((i) => i.answer !== undefined && i.answer !== '')).toBe(true)
  })
})
