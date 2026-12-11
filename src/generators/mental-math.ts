import type { MentalBlock, MentalConfig, MentalItem, MentalMode, Operator } from '../types/paper'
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

function formatItem(left: number, op: Operator, right: number, answer: number | string, mode: MentalMode = 'fill'): MentalItem {
  return {
    id: uid('q'),
    left,
    op,
    right,
    answer,
    text: `${left}${op}${right}=______`,
    mode,
  }
}

function formatChain(tokens: string[], answer: number): MentalItem {
  const text = `${tokens.join('')}=______`
  return {
    id: uid('q'),
    left: Number(tokens[0]) || 0,
    op: (tokens[1] as Operator) || '+',
    right: Number(tokens[2]) || 0,
    answer,
    text,
    tokens,
    mode: 'fill',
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

/** 求未知数：如 3+□=8、□-2=5、9-□=4 */
function genUnknown(rng: () => number, config: MentalConfig): MentalItem | null {
  const ops = (config.ops.filter((o) => o === '+' || o === '-') as ('+' | '-')[]) || ['+', '-']
  const op = pick(rng, ops.length ? ops : (['+', '-'] as const))
  const { min, max } = config
  for (let attempt = 0; attempt < 80; attempt++) {
    if (op === '+') {
      const a = randInt(rng, min, max)
      const b = randInt(rng, min, max)
      const sum = a + b
      if (sum > max * 2) continue
      const blank = pick(rng, ['left', 'right', 'result'] as const)
      if (blank === 'left') {
        return {
          id: uid('q'),
          left: a,
          op: '+',
          right: b,
          answer: a,
          text: `□+${b}=${sum}`,
          mode: 'unknown',
          blank: 'left',
        }
      }
      if (blank === 'right') {
        return {
          id: uid('q'),
          left: a,
          op: '+',
          right: b,
          answer: b,
          text: `${a}+□=${sum}`,
          mode: 'unknown',
          blank: 'right',
        }
      }
      return {
        id: uid('q'),
        left: a,
        op: '+',
        right: b,
        answer: sum,
        text: `${a}+${b}=□`,
        mode: 'unknown',
        blank: 'result',
      }
    }
    // subtraction
    let left = randInt(rng, min, max)
    let right = randInt(rng, min, max)
    if (left < right) [left, right] = [right, left]
    const diff = left - right
    const blank = pick(rng, ['left', 'right', 'result'] as const)
    if (blank === 'left') {
      return {
        id: uid('q'),
        left,
        op: '-',
        right,
        answer: left,
        text: `□-${right}=${diff}`,
        mode: 'unknown',
        blank: 'left',
      }
    }
    if (blank === 'right') {
      return {
        id: uid('q'),
        left,
        op: '-',
        right,
        answer: right,
        text: `${left}-□=${diff}`,
        mode: 'unknown',
        blank: 'right',
      }
    }
    return {
      id: uid('q'),
      left,
      op: '-',
      right,
      answer: diff,
      text: `${left}-${right}=□`,
      mode: 'unknown',
      blank: 'result',
    }
  }
  return null
}

/** 比大小：3+4○8、9○5+3 等 */
function genCompare(rng: () => number, config: MentalConfig): MentalItem | null {
  const { min, max } = config
  for (let attempt = 0; attempt < 80; attempt++) {
    const style = pick(rng, [0, 1, 2] as const)
    if (style === 0) {
      // a+b ○ c
      const a = randInt(rng, min, max)
      const b = randInt(rng, min, max)
      const c = randInt(rng, min, Math.min(max * 2, a + b + randInt(rng, -3, 3)))
      const left = a + b
      const cmp: '>' | '<' | '=' = left > c ? '>' : left < c ? '<' : '='
      return {
        id: uid('q'),
        left: a,
        op: '+',
        right: b,
        answer: cmp,
        text: `${a}+${b}○${c}`,
        mode: 'compare',
        compareAnswer: cmp,
      }
    }
    if (style === 1) {
      // a ○ b+c
      const b = randInt(rng, min, max)
      const c = randInt(rng, min, max)
      const a = randInt(rng, min, Math.min(max * 2, b + c + randInt(rng, -3, 3)))
      const right = b + c
      const cmp: '>' | '<' | '=' = a > right ? '>' : a < right ? '<' : '='
      return {
        id: uid('q'),
        left: a,
        op: '+',
        right: b,
        answer: cmp,
        text: `${a}○${b}+${c}`,
        mode: 'compare',
        compareAnswer: cmp,
      }
    }
    // a-b ○ c
    let a = randInt(rng, min, max)
    let b = randInt(rng, min, max)
    if (a < b) [a, b] = [b, a]
    const c = randInt(rng, 0, max)
    const left = a - b
    const cmp: '>' | '<' | '=' = left > c ? '>' : left < c ? '<' : '='
    return {
      id: uid('q'),
      left: a,
      op: '-',
      right: b,
      answer: cmp,
      text: `${a}-${b}○${c}`,
      mode: 'compare',
      compareAnswer: cmp,
    }
  }
  return null
}

/** 竖式：文本用多行表示，预览用 pre */
function genVertical(rng: () => number, config: MentalConfig): MentalItem | null {
  const ops = (config.ops.filter((o) => o === '+' || o === '-') as ('+' | '-')[]) || ['+', '-']
  const op = pick(rng, ops.length ? ops : (['+', '-'] as const))
  const base = genOne(rng, { ...config, chainRatio: 0 }, op)
  if (!base) return null
  const a = String(base.left)
  const b = String(base.right)
  const width = Math.max(a.length, b.length) + 1
  const line1 = a.padStart(width, ' ')
  const line2 = `${op}${b.padStart(width - 1, ' ')}`
  const bar = '─'.repeat(width)
  const text = `${line1}\n${line2}\n${bar}\n${' '.repeat(width)}`
  return {
    ...base,
    id: uid('q'),
    text,
    mode: 'vertical',
  }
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
  mode: 'fill',
  dedupe: true,
})

export function generateMentalItems(config: MentalConfig): MentalItem[] {
  const seed = config.seed ?? Date.now()
  const rng = createRng(seed)
  const ops = config.ops.length ? config.ops : (['+'] as Operator[])
  const chainRatio = config.chainRatio ?? 0
  const mode: MentalMode = config.mode ?? 'fill'
  const dedupe = config.dedupe !== false
  const items: MentalItem[] = []
  const seen = new Set<string>()
  let guard = 0
  while (items.length < config.count && guard < config.count * 120) {
    guard++
    let item: MentalItem | null = null
    if (mode === 'unknown') {
      item = genUnknown(rng, config)
    } else if (mode === 'compare') {
      item = genCompare(rng, config)
    } else if (mode === 'vertical') {
      item = genVertical(rng, config)
    } else {
      const wantChain = chainRatio > 0 && (ops.includes('+') || ops.includes('-')) && rng() < chainRatio
      if (wantChain) {
        item = genChain(rng, config)
      }
      if (!item) {
        const op = pick(rng, ops)
        item = genOne(rng, config, op)
      }
    }
    if (!item) continue
    if (dedupe && seen.has(item.text)) continue
    seen.add(item.text)
    items.push(item)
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
