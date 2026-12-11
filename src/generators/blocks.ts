import type { BlocksBlock, BlocksConfig, BlocksItem } from '../types/paper'
import { uid } from '../types/paper'
import { createRng, randInt, shuffle } from './rng'
import {
  boxVoxels,
  countVoxels,
  lShapeVoxels,
  normalizeVoxels,
  renderIsoVoxels,
  stairVoxels,
  voxelsFromHeights,
  type Voxel,
} from './iso-cubes'

function randomStructure(rng: () => number, minCubes: number, maxCubes: number): Voxel[] {
  const total = randInt(rng, minCubes, maxCubes)
  const mode = randInt(rng, 0, 4)
  if (mode === 0) {
    // 列高堆叠
    const cols = randInt(rng, 2, Math.min(4, total))
    const heights = Array(cols).fill(0)
    for (let t = 0; t < total; t++) heights[randInt(rng, 0, cols - 1)]++
    return voxelsFromHeights(heights.filter((h) => h > 0))
  }
  if (mode === 1) {
    const sx = randInt(rng, 1, 3)
    const sz = randInt(rng, 1, 3)
    const sy = Math.max(1, Math.floor(total / (sx * sz)))
    return boxVoxels(sx, sy, sz)
  }
  if (mode === 2) return stairVoxels(randInt(rng, 2, Math.min(4, total)))
  if (mode === 3) return lShapeVoxels(randInt(rng, 2, 4), 1)
  // 随机体素粘连生长
  const set: Voxel[] = [{ x: 0, y: 0, z: 0 }]
  const dirs = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ]
  while (set.length < total) {
    const base = set[randInt(rng, 0, set.length - 1)]
    const d = dirs[randInt(rng, 0, dirs.length - 1)]
    const n = { x: base.x + d[0], y: Math.max(0, base.y + d[1]), z: base.z + d[2] }
    if (!set.some((v) => v.x === n.x && v.y === n.y && v.z === n.z)) set.push(n)
  }
  return normalizeVoxels(set)
}

export const defaultBlocksConfig = (): BlocksConfig => ({
  count: 4,
  minCubes: 3,
  maxCubes: 12,
  isoOnly: true,
  seed: undefined,
})

export function generateBlocksItems(config: BlocksConfig): BlocksItem[] {
  const rng = createRng(config.seed ?? Date.now())
  const items: BlocksItem[] = []
  for (let i = 0; i < config.count; i++) {
    const voxels = randomStructure(rng, config.minCubes, config.maxCubes)
    const count = countVoxels(voxels)
    const svg = renderIsoVoxels(voxels, { size: 20 })
    items.push({
      id: uid('blk'),
      svg,
      prompt: '数一数，一共有多少个小正方体？',
      answer: count,
    })
  }
  return items
}

export function createBlocksBlock(
  partial?: Partial<BlocksConfig> & { title?: string; score?: number; pinyin?: string },
): BlocksBlock {
  const config: BlocksConfig = {
    ...defaultBlocksConfig(),
    ...partial,
    seed: partial?.seed ?? Date.now(),
  }
  return {
    id: uid('blocks'),
    type: 'blocks',
    title: partial?.title ?? '上面的物体分别是由几个□组成的？',
    pinyin: partial?.pinyin,
    score: partial?.score ?? 8,
    config,
    items: generateBlocksItems(config),
  }
}

export function regenerateBlocksBlock(block: BlocksBlock, newSeed?: number): BlocksBlock {
  const config = { ...block.config, seed: newSeed ?? Date.now() }
  return { ...block, config, items: generateBlocksItems(config) }
}
