import type { ConnectBlock, ConnectConfig, ConnectItem } from '../types/paper'
import { uid } from '../types/paper'
import { createRng, pick, randInt, shuffle } from './rng'

const FIGURES = ['🐵', '🐻', '🐰', '🐸', '🐯', '🐼', '🦊', '🐮']

function figureSvg(label: string, expr: string): string {
  // 用简洁线稿小人 + 对话框，避免依赖彩色 emoji 打印效果
  return `<svg xmlns="http://www.w3.org/2000/svg" width="90" height="100" viewBox="0 0 90 100">
    <circle cx="45" cy="38" r="18" fill="#fff" stroke="#111" stroke-width="1.5"/>
    <circle cx="38" cy="35" r="2" fill="#111"/>
    <circle cx="52" cy="35" r="2" fill="#111"/>
    <path d="M38 44 Q45 50 52 44" fill="none" stroke="#111" stroke-width="1.2"/>
    <line x1="45" y1="56" x2="45" y2="72" stroke="#111" stroke-width="1.5"/>
    <line x1="45" y1="62" x2="30" y2="70" stroke="#111" stroke-width="1.5"/>
    <line x1="45" y1="62" x2="60" y2="70" stroke="#111" stroke-width="1.5"/>
    <line x1="45" y1="72" x2="34" y2="88" stroke="#111" stroke-width="1.5"/>
    <line x1="45" y1="72" x2="56" y2="88" stroke="#111" stroke-width="1.5"/>
    <rect x="8" y="4" width="74" height="20" rx="8" fill="#fff" stroke="#111" stroke-width="1.2"/>
    <text x="45" y="18" text-anchor="middle" font-size="12" font-family="serif">${expr}</text>
    <text x="45" y="98" text-anchor="middle" font-size="9" fill="#666">${label}</text>
  </svg>`
}

function answerCircleSvg(n: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">
    <circle cx="22" cy="22" r="18" fill="#fff" stroke="#111" stroke-width="1.5"/>
    <text x="22" y="27" text-anchor="middle" font-size="16" font-family="serif">${n}</text>
  </svg>`
}

function evalChain(parts: { n: number; op?: '+' | '-' }[]): number {
  let v = parts[0].n
  for (let i = 1; i < parts.length; i++) {
    const op = parts[i - 1].op || '+'
    v = op === '+' ? v + parts[i].n : v - parts[i].n
  }
  return v
}

function formatExpr(parts: { n: number; op?: '+' | '-' }[]): string {
  let s = String(parts[0].n)
  for (let i = 1; i < parts.length; i++) {
    s += `${parts[i - 1].op || '+'}${parts[i].n}`
  }
  return s
}

export const defaultConnectConfig = (): ConnectConfig => ({
  count: 4,
  max: 10,
  chain: true,
  seed: undefined,
})

export function generateConnectItems(config: ConnectConfig): ConnectItem {
  const rng = createRng(config.seed ?? Date.now())
  const n = config.count
  const exprs: { text: string; answer: number; svg: string }[] = []
  const usedAnswers = new Set<number>()

  for (let i = 0; i < n; i++) {
    let parts: { n: number; op?: '+' | '-' }[]
    let answer = 0
    let guard = 0
    do {
      guard++
      if (config.chain && rng() > 0.35) {
        const a = randInt(rng, 0, config.max)
        const b = randInt(rng, 0, config.max)
        const c = randInt(rng, 0, Math.min(6, config.max))
        const op1 = pick(rng, ['+', '-'] as const)
        const op2 = pick(rng, ['+', '-'] as const)
        parts = [
          { n: a, op: op1 },
          { n: b, op: op2 },
          { n: c },
        ]
        // 保证中间结果与最终结果非负
        let v = a
        v = op1 === '+' ? v + b : v - b
        if (v < 0) {
          parts = [
            { n: a, op: '+' },
            { n: b, op: op2 },
            { n: c },
          ]
          v = a + b
        }
        v = (parts[1].op === '+' ? v + c : v - c)
        if (v < 0) parts[1].op = '+'
      } else {
        const a = randInt(rng, 0, config.max)
        const b = randInt(rng, 0, config.max)
        const op = pick(rng, ['+', '-'] as const)
        if (op === '-' && a < b) parts = [{ n: b, op: '-' }, { n: a }]
        else parts = [{ n: a, op }, { n: b }]
      }
      answer = evalChain(parts)
    } while ((answer < 0 || usedAnswers.has(answer)) && guard < 60)

    usedAnswers.add(answer)
    const text = formatExpr(parts!)
    exprs.push({
      text,
      answer,
      svg: figureSvg(FIGURES[i % FIGURES.length], text),
    })
  }

  const answers = shuffle(
    rng,
    exprs.map((e) => e.answer),
  )
  const answerSvgs = answers.map(answerCircleSvg)

  // 整块 SVG：上方形象，下方答案
  const topW = n * 100
  const top = exprs
    .map((e, i) => {
      const inner = e.svg.replace(/<\/?svg[^>]*>/g, '')
      return `<g transform="translate(${i * 100},0)">${inner}</g>`
    })
    .join('')
  const bottom = answerSvgs
    .map((s, i) => {
      const inner = s.replace(/<\/?svg[^>]*>/g, '')
      const x = 28 + i * 100
      return `<g transform="translate(${x},110)">${inner}</g>`
    })
    .join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${topW}" height="160" viewBox="0 0 ${topW} 160">${top}${bottom}</svg>`

  return {
    id: uid('conn'),
    expressions: exprs.map((e) => ({ text: e.text, answer: e.answer })),
    answers,
    svg,
  }
}

export function createConnectBlock(
  partial?: Partial<ConnectConfig> & { title?: string; score?: number; pinyin?: string },
): ConnectBlock {
  const config: ConnectConfig = {
    ...defaultConnectConfig(),
    ...partial,
    seed: partial?.seed ?? Date.now(),
  }
  return {
    id: uid('connect'),
    type: 'connect',
    title: partial?.title ?? '连一连',
    pinyin: partial?.pinyin,
    score: partial?.score ?? 4,
    config,
    item: generateConnectItems(config),
  }
}

export function regenerateConnectBlock(block: ConnectBlock, newSeed?: number): ConnectBlock {
  const config = { ...block.config, seed: newSeed ?? Date.now() }
  return { ...block, config, item: generateConnectItems(config) }
}
