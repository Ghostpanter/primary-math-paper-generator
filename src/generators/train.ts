import type { TrainBlock, TrainConfig, TrainItem } from '../types/paper'
import { uid } from '../types/paper'
import { createRng, pick, randInt } from './rng'

export const defaultTrainConfig = (): TrainConfig => ({
  count: 2,
  cars: 5,
  minStart: 1,
  maxStart: 9,
  maxStep: 6,
  allowZero: true,
})

function trainSvg(start: number, ops: { op: '+' | '-'; value: number }[]): string {
  const carW = 54
  const h = 72
  const engineW = 70
  const w = engineW + ops.length * carW + 16
  let x = 6
  let parts = ''
  parts += `<g transform="translate(${x},8)">
    <rect x="8" y="18" width="50" height="32" rx="4" fill="#fff" stroke="#111" stroke-width="1.5"/>
    <circle cx="20" cy="52" r="7" fill="#fff" stroke="#111" stroke-width="1.4"/>
    <circle cx="46" cy="52" r="7" fill="#fff" stroke="#111" stroke-width="1.4"/>
    <circle cx="28" cy="30" r="10" fill="#fff" stroke="#111" stroke-width="1.4"/>
    <circle cx="24" cy="28" r="1.5" fill="#111"/><circle cx="32" cy="28" r="1.5" fill="#111"/>
    <path d="M22 34 Q28 38 34 34" fill="none" stroke="#111" stroke-width="1.2"/>
    <rect x="0" y="26" width="10" height="12" rx="2" fill="#fff" stroke="#111" stroke-width="1.2"/>
    <text x="33" y="16" text-anchor="middle" font-size="16" font-family="SimSun, serif">${start}</text>
  </g>`
  x += engineW
  for (const car of ops) {
    parts += `<g transform="translate(${x},8)">
      <line x1="0" y1="34" x2="6" y2="34" stroke="#111" stroke-width="1.5"/>
      <rect x="6" y="14" width="42" height="36" rx="3" fill="#fff" stroke="#111" stroke-width="1.5"/>
      <rect x="14" y="22" width="26" height="20" fill="#fff" stroke="#111" stroke-width="1.2" stroke-dasharray="3 2"/>
      <text x="27" y="12" text-anchor="middle" font-size="13" font-family="SimSun, serif">${car.op}${car.value}</text>
      <circle cx="16" cy="54" r="5" fill="#fff" stroke="#111" stroke-width="1.2"/>
      <circle cx="38" cy="54" r="5" fill="#fff" stroke="#111" stroke-width="1.2"/>
    </g>`
    x += carW
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${parts}</svg>`
}

export function generateTrainItems(config: TrainConfig): TrainItem[] {
  const rng = createRng(config.seed ?? Date.now())
  const items: TrainItem[] = []
  for (let i = 0; i < config.count; i++) {
    let start = randInt(rng, config.minStart, config.maxStart)
    const ops: { op: '+' | '-'; value: number }[] = []
    const answers: number[] = []
    let cur = start
    for (let c = 0; c < config.cars; c++) {
      let op: '+' | '-' = pick(rng, ['+', '-'])
      let value = randInt(rng, config.allowZero ? 0 : 1, config.maxStep)
      let next = op === '+' ? cur + value : cur - value
      let tries = 0
      while ((next < 0 || next > config.maxStart + config.maxStep * 2) && tries < 30) {
        op = pick(rng, ['+', '-'])
        value = randInt(rng, config.allowZero ? 0 : 1, config.maxStep)
        next = op === '+' ? cur + value : cur - value
        tries++
      }
      if (next < 0) {
        op = '+'
        next = cur + value
      }
      ops.push({ op, value })
      cur = next
      answers.push(cur)
    }
    items.push({
      id: uid('train'),
      start,
      ops,
      answers,
      svg: trainSvg(start, ops),
    })
  }
  return items
}

export function createTrainBlock(
  partial?: Partial<TrainConfig> & { title?: string; score?: number; pinyin?: string },
): TrainBlock {
  const config: TrainConfig = {
    ...defaultTrainConfig(),
    ...partial,
    seed: partial?.seed ?? Date.now(),
  }
  return {
    id: uid('trainblk'),
    type: 'train',
    title: partial?.title ?? '看谁算得又对又快',
    pinyin: partial?.pinyin ?? 'kàn shuí suàn de yòu duì yòu kuài',
    score: partial?.score ?? 8,
    config,
    items: generateTrainItems(config),
  }
}

export function regenerateTrainBlock(block: TrainBlock, newSeed?: number): TrainBlock {
  const config = { ...block.config, seed: newSeed ?? Date.now() }
  return { ...block, config, items: generateTrainItems(config) }
}
