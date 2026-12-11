import { describe, expect, it } from 'vitest'
import {
  countVoxels,
  canAssemble,
  renderIsoVoxels,
  boxVoxels,
  normalizeVoxels,
  splitLayers,
  unionVoxels,
} from '../src/generators/iso-cubes'
import { createTrainBlock, generateTrainItems, defaultTrainConfig } from '../src/generators/train'
import { createConnectBlock, generateConnectItems, defaultConnectConfig } from '../src/generators/connect'
import { createMentalBlock, generateMentalItems, defaultMentalConfig } from '../src/generators/mental-math'
import {
  generateSolidsBlock,
  generateBlocksMatchBlock,
  generateBlocksLayersBlock,
  generateBlocksAddBlock,
  generatePatternBlock,
  generatePackagingBlock,
  generateComposeBlock,
  generateBlocksConnectBlock,
} from '../src/generators/grade1-visual'
import { createBlocksBlock } from '../src/generators/blocks'
import { buildReferenceSamplePaper } from '../src/generators/sample-paper'
import { SOLID_NAMES } from '../src/generators/solids'

describe('iso-cubes', () => {
  it('counts and renders isometric svg', () => {
    const v = boxVoxels(2, 2, 2)
    expect(countVoxels(v)).toBe(8)
    const svg = renderIsoVoxels(v)
    expect(svg).toContain('<svg')
    expect(svg).toContain('polygon')
  })

  it('canAssemble finds complementary parts', () => {
    const target = boxVoxels(2, 1, 2)
    const a = boxVoxels(1, 1, 2)
    const b = boxVoxels(1, 1, 2)
    expect(canAssemble(target, a, b)).toBe(true)
    expect(canAssemble(target, a, boxVoxels(2, 2, 2))).toBe(false)
  })

  it('splitLayers returns non-empty upper/lower for tall stack', () => {
    const whole = unionVoxels(
      boxVoxels(2, 1, 2),
      boxVoxels(2, 1, 1).map((v) => ({ ...v, y: 1 })),
    )
    const { upper, lower } = splitLayers(normalizeVoxels(whole))
    expect(countVoxels(upper)).toBeGreaterThan(0)
    expect(countVoxels(lower)).toBeGreaterThan(0)
    expect(countVoxels(upper) + countVoxels(lower)).toBe(countVoxels(whole))
  })
})

describe('mental chain', () => {
  it('can generate multi-step expressions', () => {
    const items = generateMentalItems({
      ...defaultMentalConfig(),
      count: 20,
      max: 10,
      chainRatio: 1,
      ops: ['+', '-'],
      seed: 42,
    })
    const chained = items.filter((i) => i.tokens && i.tokens.length >= 5)
    expect(chained.length).toBeGreaterThan(5)
    for (const it of chained) {
      expect(it.text).toMatch(/=\s*______$/)
      expect(typeof it.answer).toBe('number')
      expect(Number(it.answer)).toBeGreaterThanOrEqual(0)
    }
  })
})

describe('train', () => {
  it('computes running answers correctly', () => {
    const items = generateTrainItems({ ...defaultTrainConfig(), count: 2, cars: 4, seed: 9 })
    expect(items).toHaveLength(2)
    for (const it of items) {
      let cur = it.start
      it.ops.forEach((op, i) => {
        cur = op.op === '+' ? cur + op.value : cur - op.value
        expect(it.answers[i]).toBe(cur)
        expect(cur).toBeGreaterThanOrEqual(0)
      })
      expect(it.svg).toContain('<svg')
    }
    const block = createTrainBlock({ seed: 1 })
    expect(block.type).toBe('train')
  })
})

describe('connect', () => {
  it('answers match expressions and are unique', () => {
    const item = generateConnectItems({ ...defaultConnectConfig(), count: 4, seed: 3 })
    const ans = item.expressions.map((e) => e.answer)
    expect(new Set(ans).size).toBe(ans.length)
    expect(item.answers).toHaveLength(4)
    expect(createConnectBlock({ seed: 2 }).type).toBe('connect')
  })
})

describe('grade1 visual blocks', () => {
  it('solids questions have answers', () => {
    const b = generateSolidsBlock({ count: 8, seed: 5 })
    expect(b.kinds).toHaveLength(8)
    expect(b.questions.length).toBeGreaterThan(2)
    expect(b.svg).toContain('<svg')
    expect(Object.values(SOLID_NAMES)).toContain('正方体')
  })

  it('blocks-match has two answer indexes', () => {
    const b = generateBlocksMatchBlock({ seed: 11, candidates: 4 })
    expect(b.candidateSvgs).toHaveLength(4)
    expect(b.answerIndexes.length).toBeGreaterThanOrEqual(2)
  })

  it('layers / add / pattern / packaging / compose / connect work', () => {
    expect(generateBlocksLayersBlock({ seed: 1 }).type).toBe('blocks-layers')
    const add = generateBlocksAddBlock({ seed: 2, count: 3 })
    expect(add.items).toHaveLength(3)
    add.items.forEach((it) => expect(it.need).toBeGreaterThan(0))
    expect(generatePatternBlock({ seed: 3 }).items.length).toBeGreaterThan(0)
    expect(generatePackagingBlock({ seed: 4 }).answerIndexes.length).toBeGreaterThan(0)
    expect(generateComposeBlock({ seed: 5 }).targetSvgs.length).toBeGreaterThan(0)
    expect(generateBlocksConnectBlock({ seed: 6 }).topSvgs.length).toBeGreaterThan(0)
  })

  it('count cubes uses iso line art', () => {
    const b = createBlocksBlock({ count: 3, seed: 7, minCubes: 4, maxCubes: 8 })
    for (const it of b.items) {
      expect(it.svg).toContain('polygon')
      expect(it.answer).toBeGreaterThanOrEqual(4)
    }
  })
})

describe('sample paper', () => {
  it('builds reference sample with all key types', () => {
    const paper = buildReferenceSamplePaper(100)
    const types = new Set(paper.blocks.map((b) => b.type))
    for (const t of [
      'mental',
      'train',
      'connect',
      'solids',
      'blocks-match',
      'compose',
      'packaging',
      'pattern',
      'blocks-layers',
      'blocks-connect',
      'blocks',
      'blocks-add',
    ]) {
      expect(types.has(t as any)).toBe(true)
    }
    expect(paper.blocks.length).toBeGreaterThanOrEqual(12)
  })
})
