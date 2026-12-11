import { describe, expect, it } from 'vitest'
import {
  generateMentalItems,
  createMentalBlock,
  regenerateMentalBlock,
  subtractionNeedsBorrow,
  defaultMentalConfig,
} from '../src/generators/mental-math'
import { createRng } from '../src/generators/rng'
import type { Operator } from '../src/types/paper'

describe('subtractionNeedsBorrow', () => {
  it('detects borrow', () => {
    expect(subtractionNeedsBorrow(32, 18)).toBe(true)
    expect(subtractionNeedsBorrow(50, 1)).toBe(true)
    expect(subtractionNeedsBorrow(88, 11)).toBe(false)
    expect(subtractionNeedsBorrow(9, 3)).toBe(false)
  })
})

describe('generateMentalItems', () => {
  it('generates exact count with seed reproducibility', () => {
    const ops: Operator[] = ['+', '-']
    const cfg = { ...defaultMentalConfig(), count: 12, columns: 3, seed: 42, ops }
    const a = generateMentalItems({ ...cfg })
    const b = generateMentalItems({ ...cfg })
    expect(a).toHaveLength(12)
    expect(b).toHaveLength(12)
    expect(a.map((x) => x.text)).toEqual(b.map((x) => x.text))
  })

  it('respects addition carry requirement', () => {
    const items = generateMentalItems({
      ...defaultMentalConfig(),
      ops: ['+'],
      min: 10,
      max: 99,
      count: 15,
      requireCarry: true,
      seed: 7,
    })
    expect(items.length).toBe(15)
    for (const it of items) {
      expect(it.op).toBe('+')
      const sum = Number(it.left) + Number(it.right)
      expect(it.answer).toBe(sum)
      let x = it.left
      let y = it.right
      let carry = false
      while (x > 0 || y > 0) {
        if ((x % 10) + (y % 10) >= 10) carry = true
        x = Math.floor(x / 10)
        y = Math.floor(y / 10)
      }
      expect(carry).toBe(true)
    }
  })

  it('respects subtraction borrow requirement', () => {
    const items = generateMentalItems({
      ...defaultMentalConfig(),
      ops: ['-'],
      min: 10,
      max: 99,
      count: 10,
      requireBorrow: true,
      seed: 99,
    })
    expect(items.length).toBe(10)
    for (const it of items) {
      expect(subtractionNeedsBorrow(it.left, it.right)).toBe(true)
      expect(it.answer).toBe(it.left - it.right)
    }
  })

  it('generates exact division', () => {
    const items = generateMentalItems({
      ...defaultMentalConfig(),
      ops: ['÷'],
      count: 8,
      mulMax: 9,
      divExact: true,
      seed: 3,
    })
    expect(items).toHaveLength(8)
    for (const it of items) {
      expect(it.left % it.right).toBe(0)
      expect(it.answer).toBe(it.left / it.right)
    }
  })

  it('create and regenerate block', () => {
    const block = createMentalBlock({ count: 5, seed: 1 })
    expect(block.type).toBe('mental')
    expect(block.items).toHaveLength(5)
    const again = regenerateMentalBlock(block, 2)
    expect(again.id).toBe(block.id)
    expect(again.items.map((i) => i.text)).not.toEqual(block.items.map((i) => i.text))
  })
})

describe('rng', () => {
  it('is deterministic', () => {
    const a = createRng(123)
    const b = createRng(123)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })
})
