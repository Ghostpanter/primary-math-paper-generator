/**
 * 一年级参考卷视觉题：立体圈画填、积木拼合、分层、规律、包装、补块、连线等
 */
import type {
  SolidsBlock,
  SolidsConfig,
  BlocksMatchBlock,
  BlocksMatchConfig,
  BlocksLayersBlock,
  BlocksLayersConfig,
  PatternBlock,
  PatternConfig,
  PackagingBlock,
  PackagingConfig,
  BlocksAddBlock,
  BlocksAddConfig,
  BlocksConnectBlock,
  BlocksConnectConfig,
  ComposeBlock,
  ComposeConfig,
} from '../types/paper'
import { uid } from '../types/paper'
import { createRng, pick, randInt, shuffle } from './rng'
import {
  PRESET_SHAPES,
  boxVoxels,
  canAssemble,
  countVoxels,
  diffVoxels,
  normalizeVoxels,
  renderIsoVoxels,
  splitLayers,
  unionVoxels,
  type Voxel,
} from './iso-cubes'
import { SOLID_NAMES, solidSvg, solidsRowSvg, type SolidKind } from './solids'

const ALL_SOLIDS: SolidKind[] = ['cube', 'cuboid', 'sphere', 'cylinder']

function pickVoxels(rng: () => number): Voxel[] {
  const keys = Object.keys(PRESET_SHAPES)
  return PRESET_SHAPES[pick(rng, keys)]()
}

function twoPartsOf(target: Voxel[], rng: () => number): { a: Voxel[]; b: Voxel[] } {
  const t = normalizeVoxels(target)
  if (t.length < 2) return { a: t, b: [] }
  const shuffled = shuffle(rng, [...t])
  const cut = randInt(rng, 1, shuffled.length - 1)
  return {
    a: normalizeVoxels(shuffled.slice(0, cut)),
    b: normalizeVoxels(shuffled.slice(cut)),
  }
}

/* ---------- 立体图形圈一圈 ---------- */

export const defaultSolidsConfig = (): SolidsConfig => ({
  count: 8,
  seed: undefined,
})

export function generateSolidsBlock(
  partial?: Partial<SolidsConfig> & { title?: string; score?: number; pinyin?: string },
): SolidsBlock {
  const config: SolidsConfig = {
    ...defaultSolidsConfig(),
    ...partial,
    seed: partial?.seed ?? Date.now(),
  }
  const rng = createRng(config.seed!)
  const kinds: SolidKind[] = []
  for (let i = 0; i < config.count; i++) kinds.push(pick(rng, ALL_SOLIDS))
  // 保证每种至少出现一次（若长度够）
  if (config.count >= 4) {
    ALL_SOLIDS.forEach((k, i) => {
      kinds[i] = k
    })
    // 打乱后半
    const rest = shuffle(rng, kinds.slice(4))
    for (let i = 0; i < rest.length; i++) kinds[4 + i] = rest[i]
  }

  const counts: Record<SolidKind, number> = { cube: 0, cuboid: 0, sphere: 0, cylinder: 0 }
  kinds.forEach((k) => counts[k]++)

  const targetCount = pick(rng, ALL_SOLIDS.filter((k) => counts[k] > 0))
  const fromRight = pick(rng, ALL_SOLIDS)
  // 从右边数第几个是某种图形
  let rightIndex = 1
  let rightKind: SolidKind = kinds[kinds.length - 1]
  for (let i = kinds.length - 1; i >= 0; i--) {
    if (kinds[i] === fromRight || rng() > 0.5) {
      rightIndex = kinds.length - i
      rightKind = kinds[i]
      break
    }
  }
  const circleIndex = randInt(rng, 1, kinds.length)

  const questions = [
    { id: uid('sq'), text: `一共有（  ）个${SOLID_NAMES[targetCount]}。`, answer: String(counts[targetCount]) },
    {
      id: uid('sq'),
      text: `从右边数，第（  ）个是${SOLID_NAMES[rightKind]}。`,
      answer: String(kinds.length - kinds.lastIndexOf(rightKind)),
    },
    { id: uid('sq'), text: `圈出从左边数第 ${circleIndex} 个图形。`, answer: SOLID_NAMES[kinds[circleIndex - 1]] },
    {
      id: uid('sq'),
      text: `${SOLID_NAMES.sphere}有（  ）个，${SOLID_NAMES.cylinder}有（  ）个。`,
      answer: `${counts.sphere},${counts.cylinder}`,
    },
  ]

  return {
    id: uid('solids'),
    type: 'solids',
    title: partial?.title ?? '圈一圈，画一画，填一填',
    pinyin: partial?.pinyin,
    score: partial?.score ?? 10,
    config,
    kinds,
    svg: solidsRowSvg(kinds),
    questions,
  }
}

export function regenerateSolidsBlock(block: SolidsBlock, newSeed?: number): SolidsBlock {
  return generateSolidsBlock({
    ...block.config,
    seed: newSeed ?? Date.now(),
    title: block.title,
    score: block.score,
    pinyin: block.pinyin,
  })
}

/* ---------- 哪两块/两堆可以拼成 ---------- */

export const defaultBlocksMatchConfig = (): BlocksMatchConfig => ({
  mode: 'piles',
  candidates: 4,
  seed: undefined,
})

export function generateBlocksMatchBlock(
  partial?: Partial<BlocksMatchConfig> & { title?: string; score?: number; pinyin?: string },
): BlocksMatchBlock {
  const config: BlocksMatchConfig = {
    ...defaultBlocksMatchConfig(),
    ...partial,
    seed: partial?.seed ?? Date.now(),
  }
  const rng = createRng(config.seed!)

  // 目标：由两块真实拼成
  let partA = pickVoxels(rng)
  let partB = pickVoxels(rng)
  // 避免完全相同且保证有体积
  if (countVoxels(partA) === 0) partA = boxVoxels(2, 1, 1)
  if (countVoxels(partB) === 0) partB = boxVoxels(1, 2, 1)

  // 放置 B 到 A 旁边组成目标
  const target = normalizeVoxels(
    unionVoxels(
      partA,
      partB.map((v) => ({ x: v.x + 3, y: v.y, z: v.z })),
    ),
  )
  // 重新拆分以保证答案正确
  const parts = twoPartsOf(target, rng)
  partA = parts.a
  partB = parts.b

  const decoys: Voxel[][] = []
  while (decoys.length < config.candidates - 2) {
    const d = pickVoxels(rng)
    if (countVoxels(d) === countVoxels(partA) && canAssemble(target, partA, d)) continue
    decoys.push(d)
  }

  const candidates = shuffle(rng, [partA, partB, ...decoys])
  const answerIndexes: number[] = []
  candidates.forEach((c, i) => {
    if (
      countVoxels(c) === countVoxels(partA) &&
      new Set(normalizeVoxels(c).map((v) => `${v.x},${v.y},${v.z}`)).size ===
        new Set(normalizeVoxels(partA).map((v) => `${v.x},${v.y},${v.z}`)).size
    ) {
      // 粗匹配：用 canAssemble 找配对
    }
  })
  // 精确：找出能拼成目标的两个下标
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      if (canAssemble(target, candidates[i], candidates[j])) {
        answerIndexes.push(i, j)
        break
      }
    }
    if (answerIndexes.length) break
  }
  // 若算法失败，强制放入正确答案
  if (answerIndexes.length < 2) {
    candidates[0] = partA
    candidates[1] = partB
    answerIndexes.length = 0
    answerIndexes.push(0, 1)
  }

  const labels = 'ABCD'
  return {
    id: uid('bmatch'),
    type: 'blocks-match',
    title: partial?.title ?? (config.mode === 'piles' ? '哪两堆可以拼成目标图形？' : '哪两块可以拼成？'),
    pinyin: partial?.pinyin,
    score: partial?.score ?? 8,
    config,
    targetSvg: renderIsoVoxels(target),
    candidateSvgs: candidates.map((c) => renderIsoVoxels(c)),
    labels: candidates.map((_, i) => labels[i] || String(i + 1)),
    answerIndexes,
  }
}

export function regenerateBlocksMatchBlock(block: BlocksMatchBlock, newSeed?: number): BlocksMatchBlock {
  return generateBlocksMatchBlock({
    ...block.config,
    seed: newSeed ?? Date.now(),
    title: block.title,
    score: block.score,
    pinyin: block.pinyin,
  })
}

/* ---------- 上下层分开 ---------- */

export const defaultBlocksLayersConfig = (): BlocksLayersConfig => ({
  candidates: 4,
  seed: undefined,
})

export function generateBlocksLayersBlock(
  partial?: Partial<BlocksLayersConfig> & { title?: string; score?: number; pinyin?: string },
): BlocksLayersBlock {
  const config: BlocksLayersConfig = {
    ...defaultBlocksLayersConfig(),
    ...partial,
    seed: partial?.seed ?? Date.now(),
  }
  const rng = createRng(config.seed!)
  // 构造明确上下两层
  const baseLower = normalizeVoxels(boxVoxels(3, 1, 2))
  const baseUpper = normalizeVoxels(boxVoxels(2, 1, 1).map((v) => ({ ...v, y: 1 })))
  const whole = normalizeVoxels(unionVoxels(baseLower, baseUpper))
  const split = splitLayers(whole)
  const upper = normalizeVoxels(split.upper)
  const lower = normalizeVoxels(split.lower)
  if (!countVoxels(upper) || !countVoxels(lower)) {
    // 兜底：保证上下层都有体素
    upper.splice(0, upper.length, ...baseUpper)
    lower.splice(0, lower.length, ...baseLower)
  }
  const decoys = [
    PRESET_SHAPES.single(),
    PRESET_SHAPES.bar3(),
    PRESET_SHAPES.L(),
    PRESET_SHAPES.square2(),
    PRESET_SHAPES.tower3(),
  ].filter((c) => countVoxels(c) > 0)
  const pool = [upper, lower, ...decoys].filter((c) => countVoxels(c) > 0)
  const candidates = shuffle(rng, pool).slice(0, Math.max(4, config.candidates))
  // 确保 upper/lower 都在候选中
  for (const n of [upper, lower]) {
    const key = JSON.stringify(normalizeVoxels(n))
    if (!candidates.some((c) => JSON.stringify(normalizeVoxels(c)) === key)) {
      const idx = candidates.findIndex((c) => {
        const ck = JSON.stringify(normalizeVoxels(c))
        return ck !== JSON.stringify(normalizeVoxels(upper)) && ck !== JSON.stringify(normalizeVoxels(lower))
      })
      candidates[idx >= 0 ? idx : candidates.length - 1] = n
    }
  }
  while (candidates.length < config.candidates) {
    candidates.push(PRESET_SHAPES.bar2())
  }
  const finalCandidates = candidates.slice(0, config.candidates).map((c) => normalizeVoxels(c))

  const answerIndexes: number[] = []
  finalCandidates.forEach((c, i) => {
    const k = JSON.stringify(c)
    if (k === JSON.stringify(normalizeVoxels(upper)) || k === JSON.stringify(normalizeVoxels(lower))) {
      answerIndexes.push(i)
    }
  })

  return {
    id: uid('blayer'),
    type: 'blocks-layers',
    title: partial?.title ?? '把左边积木的上下层分开，能得到右边哪两个物体？',
    pinyin: partial?.pinyin,
    score: partial?.score ?? 8,
    config,
    sourceSvg: renderIsoVoxels(whole),
    candidateSvgs: finalCandidates.map((c) => renderIsoVoxels(c)),
    answerIndexes,
  }
}

export function regenerateBlocksLayersBlock(block: BlocksLayersBlock, newSeed?: number): BlocksLayersBlock {
  return generateBlocksLayersBlock({
    ...block.config,
    seed: newSeed ?? Date.now(),
    title: block.title,
    score: block.score,
    pinyin: block.pinyin,
  })
}

/* ---------- 找规律 ---------- */

export const defaultPatternConfig = (): PatternConfig => ({
  count: 2,
  seed: undefined,
})

export function generatePatternBlock(
  partial?: Partial<PatternConfig> & { title?: string; score?: number; pinyin?: string },
): PatternBlock {
  const config: PatternConfig = {
    ...defaultPatternConfig(),
    ...partial,
    seed: partial?.seed ?? Date.now(),
  }
  const rng = createRng(config.seed!)
  const items = []

  for (let i = 0; i < config.count; i++) {
    if (i % 2 === 0) {
      // 立体图形规律
      const cycle: SolidKind[] = shuffle(rng, [...ALL_SOLIDS]).slice(0, 3) as SolidKind[]
      const seq: SolidKind[] = []
      for (let k = 0; k < 5; k++) seq.push(cycle[k % cycle.length])
      const next = cycle[5 % cycle.length]
      const choices = shuffle(rng, [next, ...ALL_SOLIDS.filter((x) => x !== next)].slice(0, 4))
      items.push({
        id: uid('pat'),
        sequenceSvg: solidsRowSvg(seq),
        choiceSvgs: choices.map((c) => solidSvg(c, 48)),
        answerIndex: choices.indexOf(next),
        kind: 'solids' as const,
      })
    } else {
      // 积木规律：单块、条、L 循环
      const cycleV = [PRESET_SHAPES.single(), PRESET_SHAPES.bar2(), PRESET_SHAPES.L()]
      const seqV = []
      for (let k = 0; k < 5; k++) seqV.push(cycleV[k % 3])
      const nextV = cycleV[5 % 3]
      const decoy = [PRESET_SHAPES.tower3(), PRESET_SHAPES.square2(), PRESET_SHAPES.bar3()]
      const choicesV = shuffle(rng, [nextV, ...decoy]).slice(0, 4)
      // 找 next 下标
      let answerIndex = 0
      const nextKey = JSON.stringify(normalizeVoxels(nextV))
      choicesV.forEach((c, idx) => {
        if (JSON.stringify(normalizeVoxels(c)) === nextKey) answerIndex = idx
      })
      const seqParts = seqV
        .map((v, idx) => {
          const svg = renderIsoVoxels(v, { size: 14 })
          const inner = svg.replace(/<\/?svg[^>]*>/g, '')
          return `<g transform="translate(${idx * 70},0)">${inner}</g>`
        })
        .join('')
      const sequenceSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${5 * 70}" height="70" viewBox="0 0 ${5 * 70} 70">${seqParts}</svg>`
      items.push({
        id: uid('pat'),
        sequenceSvg,
        choiceSvgs: choicesV.map((c) => renderIsoVoxels(c, { size: 16 })),
        answerIndex,
        kind: 'blocks' as const,
      })
    }
  }

  return {
    id: uid('pattern'),
    type: 'pattern',
    title: partial?.title ?? '接下来应该摆什么？圈出正确答案',
    pinyin: partial?.pinyin,
    score: partial?.score ?? 6,
    config,
    items,
  }
}

export function regeneratePatternBlock(block: PatternBlock, newSeed?: number): PatternBlock {
  return generatePatternBlock({
    ...block.config,
    seed: newSeed ?? Date.now(),
    title: block.title,
    score: block.score,
    pinyin: block.pinyin,
  })
}

/* ---------- 包装盒 ---------- */

export const defaultPackagingConfig = (): PackagingConfig => ({
  count: 3,
  seed: undefined,
})

export function generatePackagingBlock(
  partial?: Partial<PackagingConfig> & { title?: string; score?: number; pinyin?: string },
): PackagingBlock {
  const config: PackagingConfig = {
    ...defaultPackagingConfig(),
    ...partial,
    seed: partial?.seed ?? Date.now(),
  }
  const rng = createRng(config.seed!)
  const items: { name: string; kind: SolidKind }[] = shuffle(rng, [
    { name: '瓶子', kind: 'cylinder' as const },
    { name: '皮球', kind: 'sphere' as const },
    { name: '魔方', kind: 'cube' as const },
    { name: '文具盒', kind: 'cuboid' as const },
  ]).slice(0, config.count)

  const boxKinds = shuffle(rng, [...ALL_SOLIDS])
  const itemSvgs = items.map((it) => solidSvg(it.kind, 52))
  const boxSvgs = boxKinds.map((k) => solidSvg(k, 52))
  const answerIndexes = items.map((it) => boxKinds.indexOf(it.kind))

  return {
    id: uid('pack'),
    type: 'packaging',
    title: partial?.title ?? '为下列各物品选择最合适的包装盒',
    pinyin: partial?.pinyin,
    score: partial?.score ?? 6,
    config,
    itemLabels: items.map((i) => i.name),
    itemSvgs,
    boxSvgs,
    boxLabels: boxKinds.map((k) => SOLID_NAMES[k]),
    answerIndexes,
  }
}

export function regeneratePackagingBlock(block: PackagingBlock, newSeed?: number): PackagingBlock {
  return generatePackagingBlock({
    ...block.config,
    seed: newSeed ?? Date.now(),
    title: block.title,
    score: block.score,
    pinyin: block.pinyin,
  })
}

/* ---------- 补积木 ---------- */

export const defaultBlocksAddConfig = (): BlocksAddConfig => ({
  count: 3,
  seed: undefined,
})

export function generateBlocksAddBlock(
  partial?: Partial<BlocksAddConfig> & { title?: string; score?: number; pinyin?: string },
): BlocksAddBlock {
  const config: BlocksAddConfig = {
    ...defaultBlocksAddConfig(),
    ...partial,
    seed: partial?.seed ?? Date.now(),
  }
  const rng = createRng(config.seed!)
  const target = boxVoxels(2, 2, 2)
  const targetCount = countVoxels(target)
  const items = []
  for (let i = 0; i < config.count; i++) {
    const remove = randInt(rng, 1, Math.min(4, targetCount - 1))
    const shuffled = shuffle(rng, [...target])
    const remaining = shuffled.slice(remove)
    const need = targetCount - countVoxels(remaining)
    items.push({
      id: uid('badd'),
      partialSvg: renderIsoVoxels(remaining),
      need,
    })
  }
  return {
    id: uid('blocksadd'),
    type: 'blocks-add',
    title: partial?.title ?? '要拼成左边的物体，右边分别需要添加几个□',
    pinyin: partial?.pinyin,
    score: partial?.score ?? 6,
    config,
    targetSvg: renderIsoVoxels(target),
    items,
  }
}

export function regenerateBlocksAddBlock(block: BlocksAddBlock, newSeed?: number): BlocksAddBlock {
  return generateBlocksAddBlock({
    ...block.config,
    seed: newSeed ?? Date.now(),
    title: block.title,
    score: block.score,
    pinyin: block.pinyin,
  })
}

/* ---------- 组合物体与积木连线 ---------- */

export const defaultBlocksConnectConfig = (): BlocksConnectConfig => ({
  count: 4,
  seed: undefined,
})

export function generateBlocksConnectBlock(
  partial?: Partial<BlocksConnectConfig> & { title?: string; score?: number; pinyin?: string },
): BlocksConnectBlock {
  const config: BlocksConnectConfig = {
    ...defaultBlocksConnectConfig(),
    ...partial,
    seed: partial?.seed ?? Date.now(),
  }
  const rng = createRng(config.seed!)
  const pairs: { solid: SolidKind; voxels: Voxel[] }[] = [
    { solid: 'sphere', voxels: boxVoxels(2, 2, 2) }, // 示意：用积木近似
    { solid: 'cylinder', voxels: boxVoxels(2, 3, 2) },
    { solid: 'cube', voxels: boxVoxels(2, 2, 2) },
    { solid: 'cuboid', voxels: boxVoxels(3, 2, 2) },
  ]
  const chosen = shuffle(rng, pairs).slice(0, config.count)
  const top = shuffle(rng, chosen)
  const bottom = shuffle(rng, [...chosen])
  const answerMap = top.map((t) => bottom.findIndex((b) => b.solid === t.solid))

  const topSvgs = top.map((t) => {
    const inner = solidSvg(t.solid, 50).replace(/<\/?svg[^>]*>/g, '')
    return `<svg xmlns="http://www.w3.org/2000/svg" width="70" height="70" viewBox="0 0 70 70">
      <rect x="2" y="2" width="66" height="66" rx="12" fill="#fff" stroke="#111" stroke-width="1.5"/>
      <g transform="translate(7,7)">${inner}</g>
    </svg>`
  })
  const bottomSvgs = bottom.map((b) => renderIsoVoxels(b.voxels, { size: 14 }))

  return {
    id: uid('bconn'),
    type: 'blocks-connect',
    title: partial?.title ?? '把下面的组合物体与它所用的积木连起来',
    pinyin: partial?.pinyin,
    score: partial?.score ?? 8,
    config,
    topSvgs,
    bottomSvgs,
    answerMap,
  }
}

export function regenerateBlocksConnectBlock(block: BlocksConnectBlock, newSeed?: number): BlocksConnectBlock {
  return generateBlocksConnectBlock({
    ...block.config,
    seed: newSeed ?? Date.now(),
    title: block.title,
    score: block.score,
    pinyin: block.pinyin,
  })
}

/* ---------- 组合图形拆分（立体部件 + 圆角选项） ---------- */

export const defaultComposeConfig = (): ComposeConfig => ({
  count: 4,
  seed: undefined,
})

export function generateComposeBlock(
  partial?: Partial<ComposeConfig> & { title?: string; score?: number; pinyin?: string },
): ComposeBlock {
  const config: ComposeConfig = {
    ...defaultComposeConfig(),
    ...partial,
    seed: partial?.seed ?? Date.now(),
  }
  const rng = createRng(config.seed!)

  function comboSvg(parts: SolidKind[]): string {
    const pieces = parts
      .map((k, i) => {
        const inner = solidSvg(k, 44).replace(/<\/?svg[^>]*>/g, '')
        return `<g transform="translate(${i * 48}, 4) scale(0.9)">${inner}</g>`
      })
      .join('')
    const w = Math.max(120, parts.length * 50)
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="64" viewBox="0 0 ${w} 64">${pieces}</svg>`
  }

  const optionDefs: { key: string; parts: SolidKind[] }[] = [
    { key: 'A', parts: ['cuboid', 'cuboid'] },
    { key: 'B', parts: ['cube', 'cuboid'] },
    { key: 'C', parts: ['cylinder', 'cuboid'] },
    { key: 'D', parts: ['sphere', 'cuboid'] },
    { key: 'E', parts: ['cylinder', 'cylinder'] },
    { key: 'F', parts: ['cube', 'cube', 'cuboid'] },
  ]
  const targets = shuffle(rng, optionDefs).slice(0, config.count)
  const options = shuffle(rng, [...optionDefs]).slice(0, Math.max(4, config.count))
  const answerIndexes = targets.map((t) => {
    let idx = options.findIndex((o) => o.key === t.key)
    if (idx < 0) {
      options[0] = t
      idx = 0
    }
    return idx
  })

  return {
    id: uid('compose'),
    type: 'compose',
    title: partial?.title ?? '下面组合图形分别是用哪些图形拼搭成的？',
    pinyin: partial?.pinyin,
    score: partial?.score ?? 8,
    config,
    targetSvgs: targets.map((t) => comboSvg(t.parts)),
    optionSvgs: options.map((o) => {
      const inner = comboSvg(o.parts).replace(/<\/?svg[^>]*>/g, '')
      return `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="76" viewBox="0 0 150 76">
        <rect x="1" y="1" width="148" height="74" rx="14" fill="#fff" stroke="#111" stroke-width="1.5"/>
        <g transform="translate(8,6)">${inner}</g>
      </svg>`
    }),
    optionLabels: options.map((_, i) => String.fromCharCode(65 + i)),
    answerIndexes,
  }
}

export function regenerateComposeBlock(block: ComposeBlock, newSeed?: number): ComposeBlock {
  return generateComposeBlock({
    ...block.config,
    seed: newSeed ?? Date.now(),
    title: block.title,
    score: block.score,
    pinyin: block.pinyin,
  })
}

export { SOLID_NAMES, solidSvg }
