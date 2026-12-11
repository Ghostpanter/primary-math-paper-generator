import type { ShapeKind, ShapesBlock, ShapesConfig, ShapesItem } from '../types/paper'
import { uid } from '../types/paper'
import { createRng, pick, randInt, shuffle } from './rng'

const SHAPE_NAMES: Record<ShapeKind, string> = {
  circle: '圆形',
  square: '正方形',
  triangle: '三角形',
  rectangle: '长方形',
  pentagon: '五边形',
  hexagon: '六边形',
  star: '星形',
  oval: '椭圆形',
}

function shapeSvg(kind: ShapeKind, color: string): string {
  const common = `xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"`
  switch (kind) {
    case 'circle':
      return `<svg ${common}><circle cx="40" cy="40" r="28" fill="${color}" stroke="#333" stroke-width="2"/></svg>`
    case 'square':
      return `<svg ${common}><rect x="16" y="16" width="48" height="48" fill="${color}" stroke="#333" stroke-width="2"/></svg>`
    case 'rectangle':
      return `<svg ${common}><rect x="10" y="22" width="60" height="36" fill="${color}" stroke="#333" stroke-width="2"/></svg>`
    case 'triangle':
      return `<svg ${common}><polygon points="40,12 68,64 12,64" fill="${color}" stroke="#333" stroke-width="2"/></svg>`
    case 'pentagon':
      return `<svg ${common}><polygon points="40,10 70,32 58,66 22,66 10,32" fill="${color}" stroke="#333" stroke-width="2"/></svg>`
    case 'hexagon':
      return `<svg ${common}><polygon points="40,8 68,24 68,56 40,72 12,56 12,24" fill="${color}" stroke="#333" stroke-width="2"/></svg>`
    case 'star':
      return `<svg ${common}><polygon points="40,8 48,30 72,30 52,44 60,68 40,54 20,68 28,44 8,30 32,30" fill="${color}" stroke="#333" stroke-width="2"/></svg>`
    case 'oval':
      return `<svg ${common}><ellipse cx="40" cy="40" rx="32" ry="22" fill="${color}" stroke="#333" stroke-width="2"/></svg>`
  }
}

const COLORS = ['#ef5350', '#42a5f5', '#66bb6a', '#ffa726', '#ab47bc', '#26c6da']

export const defaultShapesConfig = (): ShapesConfig => ({
  count: 6,
  kinds: ['circle', 'square', 'triangle', 'rectangle', 'pentagon', 'hexagon'],
  mode: 'name',
  seed: undefined,
})

export function generateShapesItems(config: ShapesConfig): ShapesItem[] {
  const rng = createRng(config.seed ?? Date.now())
  const kinds = config.kinds.length ? config.kinds : (['circle'] as ShapeKind[])
  const items: ShapesItem[] = []

  if (config.mode === 'name') {
    for (let i = 0; i < config.count; i++) {
      const kind = pick(rng, kinds)
      const color = pick(rng, COLORS)
      const answer = SHAPE_NAMES[kind]
      const distractors = shuffle(
        rng,
        Object.values(SHAPE_NAMES).filter((n) => n !== answer),
      ).slice(0, 3)
      const choices = shuffle(rng, [answer, ...distractors])
      items.push({
        id: uid('shp'),
        svg: shapeSvg(kind, color),
        prompt: '这个图形是什么形状？',
        answer,
        choices,
      })
    }
  } else {
    // count 模式：一图多形，数某种形状
    for (let i = 0; i < config.count; i++) {
      const target = pick(rng, kinds)
      const n = randInt(rng, 3, 8)
      const parts: string[] = []
      let hit = 0
      for (let j = 0; j < n; j++) {
        const k = rng() < 0.45 ? target : pick(rng, kinds)
        if (k === target) hit++
        const color = pick(rng, COLORS)
        // 小尺寸并排
        const inner = shapeSvg(k, color)
          .replace('width="80"', 'width="40"')
          .replace('height="80"', 'height="40"')
          .replace('viewBox="0 0 80 80"', 'viewBox="0 0 80 80"')
        parts.push(`<g transform="translate(${(j % 4) * 48}, ${Math.floor(j / 4) * 48})">${inner.replace(/<\/?svg[^>]*>/g, '')}</g>`)
      }
      if (hit === 0) {
        hit = 1
        const color = pick(rng, COLORS)
        const inner = shapeSvg(target, color).replace(/<\/?svg[^>]*>/g, '')
        parts.push(`<g transform="translate(0, ${Math.ceil(n / 4) * 48})">${inner}</g>`)
      }
      const rows = Math.ceil(Math.max(n, hit) / 4) + 1
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="${rows * 48}" viewBox="0 0 200 ${rows * 48}">${parts.join('')}</svg>`
      items.push({
        id: uid('shp'),
        svg,
        prompt: `图中有几个${SHAPE_NAMES[target]}？`,
        answer: String(hit),
      })
    }
  }
  return items
}

export function createShapesBlock(
  partial?: Partial<ShapesConfig> & { title?: string; score?: number },
): ShapesBlock {
  const config: ShapesConfig = {
    ...defaultShapesConfig(),
    ...partial,
    seed: partial?.seed ?? Date.now(),
  }
  return {
    id: uid('shapes'),
    type: 'shapes',
    title: partial?.title ?? '三、图形认识',
    score: partial?.score ?? 20,
    config,
    items: generateShapesItems(config),
  }
}

export function regenerateShapesBlock(block: ShapesBlock, newSeed?: number): ShapesBlock {
  const config = { ...block.config, seed: newSeed ?? Date.now() }
  return { ...block, config, items: generateShapesItems(config) }
}

export { SHAPE_NAMES, shapeSvg }
