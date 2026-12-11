import type { BlocksBlock, BlocksConfig, BlocksItem } from '../types/paper'
import { uid } from '../types/paper'
import { createRng, randInt } from './rng'

/** 用等距投影小方块堆叠，生成可数的积木图 */
function cubePath(x: number, y: number, s: number): string {
  // 顶面、左面、右面
  const top = `M${x},${y} l${s * 0.5},${-s * 0.25} l${s * 0.5},${s * 0.25} l${-s * 0.5},${s * 0.25} Z`
  const left = `M${x},${y} l${s * 0.5},${s * 0.25} l0,${s * 0.5} l${-s * 0.5},${-s * 0.25} Z`
  const right = `M${x + s},${y} l${-s * 0.5},${s * 0.25} l0,${s * 0.5} l${s * 0.5},${-s * 0.25} Z`
  return `
    <path d="${top}" fill="#90caf9" stroke="#1565c0" stroke-width="1"/>
    <path d="${left}" fill="#42a5f5" stroke="#1565c0" stroke-width="1"/>
    <path d="${right}" fill="#1e88e5" stroke="#1565c0" stroke-width="1"/>
  `
}

/**
 * 生成一个由多层堆叠组成的积木结构。
 * 布局：若干列，每列高度不同，从侧面可见块数 = 各列高度之和（无遮挡计数策略：只画不重叠的可见结构，答案=块总数）
 */
function buildStackSvg(heights: number[]): { svg: string; count: number } {
  const s = 28
  const maxH = Math.max(...heights, 1)
  const width = heights.length * s + 40
  const height = maxH * s * 0.75 + 50
  let parts = ''
  let count = 0
  heights.forEach((h, col) => {
    for (let row = 0; row < h; row++) {
      const x = 20 + col * s
      const y = height - 20 - row * (s * 0.5) - col * 0 // 简化正交堆叠更易数
      // 改用正视图堆叠（正方形），更适合小学数方块
      void y
      count++
    }
  })
  // 正视图：每列一摞正方形
  parts = ''
  count = 0
  const cell = 26
  const w = heights.length * cell + 30
  const hMax = Math.max(...heights, 1)
  const h = hMax * cell + 30
  heights.forEach((hh, col) => {
    for (let row = 0; row < hh; row++) {
      const x = 15 + col * cell
      const y = h - 15 - (row + 1) * cell
      parts += `<rect x="${x}" y="${y}" width="${cell - 2}" height="${cell - 2}" fill="#64b5f6" stroke="#0d47a1" stroke-width="1.5" rx="2"/>`
      count++
    }
  })
  // 附上等距小装饰说明这是积木
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${parts}</svg>`
  return { svg, count }
}

/** 立体感更强的等距积木（答案为块数，结构保证每块可见边缘） */
function buildIsoSvg(heights: number[]): { svg: string; count: number } {
  const s = 22
  const maxH = Math.max(...heights, 1)
  const cols = heights.length
  const width = cols * s + maxH * s * 0.5 + 40
  const height = maxH * s * 0.6 + cols * s * 0.3 + 40
  let parts = ''
  let count = 0
  // 从后往前、从左到右绘制
  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < heights[col]; row++) {
      const x = 20 + col * s + row * 0
      const y = height - 30 - row * (s * 0.55) - col * (s * 0.1)
      parts += cubePath(x, y, s)
      count++
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(width)}" height="${Math.ceil(height)}" viewBox="0 0 ${Math.ceil(width)} ${Math.ceil(height)}">${parts}</svg>`
  return { svg, count }
}

export const defaultBlocksConfig = (): BlocksConfig => ({
  count: 4,
  minCubes: 3,
  maxCubes: 12,
  seed: undefined,
})

export function generateBlocksItems(config: BlocksConfig): BlocksItem[] {
  const rng = createRng(config.seed ?? Date.now())
  const items: BlocksItem[] = []
  for (let i = 0; i < config.count; i++) {
    const total = randInt(rng, config.minCubes, config.maxCubes)
    // 拆成 2~4 列
    const cols = randInt(rng, 2, Math.min(4, total))
    const heights = Array(cols).fill(0)
    for (let t = 0; t < total; t++) {
      heights[randInt(rng, 0, cols - 1)]++
    }
    // 保证每列至少有机会，去掉空列
    const filtered = heights.filter((h) => h > 0)
    // 交替使用正视与等距
    const built = i % 2 === 0 ? buildStackSvg(filtered) : buildIsoSvg(filtered)
    items.push({
      id: uid('blk'),
      svg: built.svg,
      prompt: '数一数，一共有多少个小正方体？',
      answer: built.count,
    })
  }
  return items
}

export function createBlocksBlock(
  partial?: Partial<BlocksConfig> & { title?: string; score?: number },
): BlocksBlock {
  const config: BlocksConfig = {
    ...defaultBlocksConfig(),
    ...partial,
    seed: partial?.seed ?? Date.now(),
  }
  return {
    id: uid('blocks'),
    type: 'blocks',
    title: partial?.title ?? '二、积木题（数一数）',
    score: partial?.score ?? 20,
    config,
    items: generateBlocksItems(config),
  }
}

export function regenerateBlocksBlock(block: BlocksBlock, newSeed?: number): BlocksBlock {
  const config = { ...block.config, seed: newSeed ?? Date.now() }
  return { ...block, config, items: generateBlocksItems(config) }
}
