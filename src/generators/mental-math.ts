import type { MentalBlock, MentalConfig, MentalItem, Operator } from '../types/paper'
import { uid } from '../types/paper'
import { createRng, pick, randInt } from './rng'

function hasCarry(a: number, b: number): boolean {
  let x = a
  let y = b
  while (x > 0 || y > 0) {
    if ((x % 10) + (y % 10) >= 10) return true
    x = Math.floor(x / 10)
    y = Math.floor(y / 10)
  }
  return false
}

/** 准确的退位检测 */
export function subtractionNeedsBorrow(minuend: number, subtrahend: number): boolean {
  let a = minuend
  let b = subtrahend
  let borrow = 0
  while (a > 0 || b > 0) {
    const da = (a % 10) - borrow
    const db = b % 10
    if (da < db) return true
    borrow = 0
    a = Math.floor(a / 10)
    b = Math.floor(b / 10)
  }
  return false
}

function formatItem(left: number, op: Operator, right: number, answer: number | string): MentalItem {
  return {
    id: uid('q'),
    left,
    op,
    right,
    answer,
    text: `${left} ${op} ${right} = ______`,
  }
}

function formatChain(tokens: string[], answer: number): MentalItem {
  const text = `${tokens.join('')} = ______`
  return {
    id: uid('q'),
    left: Number(tokens[0]) || 0,
    op: (tokens[1] as Operator) || '+',
    right: Number(tokens[2]) || 0,
    answer,
    text,
    tokens,
  }
}

function evalTokens(tokens: string[]): number {
  let v = Number(tokens[0])
  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i]
    const n = Number(tokens[i + 1])
    v = op === '+' ? v + n : v - n
  }
  return v
}

function genChain(rng: () => number, config: MentalConfig): MentalItem | null {
  const { min, max } = config
  for (let attempt = 0; attempt < 80; attempt++) {
    const a = randInt(rng, min, max)
    const b = randInt(rng, min, Math.min(max, 9))
    const c = randInt(rng, min, Math.min(max, 9))
    const op1 = pick(rng, ['+', '-'] as const)
    const op2 = pick(rng, ['+', '-'] as const)
    let tokens = [String(a), op1, String(b), op2, String(c)]
    let mid = op1 === '+' ? a + b : a - b
    if (mid < 0) {
      tokens = [String(a), '+', String(b), op2, String(c)]
      mid = a + b
    }
    let ans = op2 === '+' ? mid + c : mid - c
    if (ans < 0) {
      tokens[3] = '+'
      ans = mid + c
    }
    if (ans > max * 2) continue
    return formatChain(tokens, ans)
  }
  return null
}

function genOne(rng: () => number, config: MentalConfig, op: Operator): MentalItem | null {
  const { min, max } = config
  const mulMax = config.mulMax ?? Math.min(9, Math.max(1, max))
  const divExact = config.divExact !== false

  if (op === '+') {
    for (let attempt = 0; attempt < 80; attempt++) {
      const left = randInt(rng, min, max)
      const right = randInt(rng, min, max)
      const carry = hasCarry(left, right)
      if (config.requireCarry === true && !carry) continue
      if (config.requireCarry === false && carry) continue
      return formatItem(left, '+', right, left + right)
    }
    return null
  }

  if (op === '-') {
    for (let attempt = 0; attempt < 80; attempt++) {
      let left = randInt(rng, min, max)
      let right = randInt(rng, min, max)
      if (left < right) [left, right] = [right, left]
      const borrow = subtractionNeedsBorrow(left, right)
      if (config.requireBorrow === true && !borrow) continue
      if (config.requireBorrow === false && borrow) continue
      return formatItem(left, '-', right, left - right)
    }
    return null
  }

  if (op === '×') {
    const a = randInt(rng, 1, mulMax)
    const b = randInt(rng, 1, mulMax)
    return formatItem(a, '×', b, a * b)
  }

  for (let attempt = 0; attempt < 80; attempt++) {
    const divisor = randInt(rng, 1, mulMax)
    const quotient = randInt(rng, 1, mulMax)
    if (divExact) {
      return formatItem(divisor * quotient, '÷', divisor, quotient)
    }
    const rem = randInt(rng, 0, Math.max(0, divisor - 1))
    const dividend = divisor * quotient + rem
    const ans = rem === 0 ? quotient : `${quotient}……${rem}`
    return formatItem(dividend, '÷', divisor, ans)
  }
  return null
}

export const defaultMentalConfig = (): MentalConfig => ({
  ops: ['+', '-'],
  min: 0,
  max: 20,
  count: 12,
  columns: 4,
  requireCarry: null,
  requireBorrow: null,
  mulMax: 9,
  divExact: true,
  chainRatio: 0,
})

export function generateMentalItems(config: MentalConfig): MentalItem[] {
  const seed = config.seed ?? Date.now()
  const rng = createRng(seed)
  const ops = config.ops.length ? config.ops : (['+'] as Operator[])
  const chainRatio = config.chainRatio ?? 0
  const items: MentalItem[] = []
  let guard = 0
  while (items.length < config.count && guard < config.count * 100) {
    guard++
    const wantChain = chainRatio > 0 && (ops.includes('+') || ops.includes('-')) && rng() < chainRatio
    if (wantChain) {
      const item = genChain(rng, config)
      if (item) {
        items.push(item)
        continue
      }
    }
    const op = pick(rng, ops)
    const item = genOne(rng, config, op)
    if (item) items.push(item)
  }
  return items
}

export function createMentalBlock(
  partial?: Partial<MentalConfig> & { title?: string; score?: number; pinyin?: string },
): MentalBlock {
  const config: MentalConfig = {
    ...defaultMentalConfig(),
    ...partial,
    seed: partial?.seed ?? Date.now(),
  }
  return {
    id: uid('mental'),
    type: 'mental',
    title: partial?.title ?? '直接写出得数',
    pinyin: partial?.pinyin,
    score: partial?.score ?? 12,
    config,
    items: generateMentalItems(config),
  }
}

export function regenerateMentalBlock(block: MentalBlock, newSeed?: number): MentalBlock {
  const config = { ...block.config, seed: newSeed ?? Date.now() }
  return { ...block, config, items: generateMentalItems(config) }
}

export { evalTokens }
