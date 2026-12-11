import { describe, expect, it } from 'vitest'
import { createBlocksBlock, generateBlocksItems, defaultBlocksConfig } from '../src/generators/blocks'
import { createShapesBlock, generateShapesItems, defaultShapesConfig } from '../src/generators/shapes'
import { createGraphicsBlock, clockSvg, gridSvg } from '../src/generators/graphics'
import { paginateBlocks, estimateMentalHeightMm } from '../src/utils/pagination'

describe('blocks', () => {
  it('generates countable stacks with matching answers', () => {
    const items = generateBlocksItems({ ...defaultBlocksConfig(), count: 4, minCubes: 3, maxCubes: 10, seed: 11 })
    expect(items).toHaveLength(4)
    for (const it of items) {
      expect(it.answer).toBeGreaterThanOrEqual(3)
      expect(it.svg).toContain('<svg')
      expect(it.prompt).toContain('小正方体')
    }
  })

  it('is reproducible', () => {
    const a = createBlocksBlock({ seed: 5, count: 3 })
    const b = createBlocksBlock({ seed: 5, count: 3 })
    expect(a.items.map((i) => i.answer)).toEqual(b.items.map((i) => i.answer))
  })
})

describe('shapes', () => {
  it('name mode has choices including answer', () => {
    const items = generateShapesItems({ ...defaultShapesConfig(), mode: 'name', count: 5, seed: 2 })
    expect(items).toHaveLength(5)
    for (const it of items) {
      expect(it.choices).toBeTruthy()
      expect(it.choices!.includes(it.answer)).toBe(true)
    }
  })

  it('count mode answers are numeric strings', () => {
    const items = generateShapesItems({ ...defaultShapesConfig(), mode: 'count', count: 3, seed: 8 })
    for (const it of items) {
      expect(Number(it.answer)).toBeGreaterThan(0)
    }
  })

  it('createShapesBlock works', () => {
    const b = createShapesBlock({ count: 2, seed: 1 })
    expect(b.type).toBe('shapes')
    expect(b.items).toHaveLength(2)
  })
})

describe('graphics', () => {
  it('builds clock and grid svg', () => {
    expect(clockSvg(3, 15)).toContain('<svg')
    expect(gridSvg(4, 5)).toContain('<svg')
    const g = createGraphicsBlock('clock', { hour: 2, minute: 30 })
    expect(g.type).toBe('graphics')
    expect(g.svg).toContain('circle')
  })
})

describe('pagination', () => {
  it('splits overflowing blocks across pages', () => {
    const ids = ['a', 'b', 'c']
    const heights = { a: 100, b: 100, c: 100 }
    const pages = paginateBlocks(ids, heights, 150, 20)
    expect(pages.length).toBeGreaterThan(1)
    expect(pages.flatMap((p) => p.blockIds)).toEqual(ids)
  })

  it('estimates mental height positively', () => {
    expect(estimateMentalHeightMm(20, 4, 14)).toBeGreaterThan(10)
  })
})
