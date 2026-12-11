/**
 * 等距投影小正方体积木（黑白线稿）。
 * 体素坐标：x 右、y 上、z 前（屏幕下方）。
 */

export type Voxel = { x: number; y: number; z: number }

export function voxelKey(v: Voxel): string {
  return `${v.x},${v.y},${v.z}`
}

export function voxelsFromKeys(keys: Iterable<string>): Voxel[] {
  return [...keys].map((k) => {
    const [x, y, z] = k.split(',').map(Number)
    return { x, y, z }
  })
}

export function normalizeVoxels(voxels: Voxel[]): Voxel[] {
  if (!voxels.length) return []
  const minX = Math.min(...voxels.map((v) => v.x))
  const minY = Math.min(...voxels.map((v) => v.y))
  const minZ = Math.min(...voxels.map((v) => v.z))
  return voxels.map((v) => ({ x: v.x - minX, y: v.y - minY, z: v.z - minZ }))
}

export function countVoxels(voxels: Voxel[]): number {
  return new Set(voxels.map(voxelKey)).size
}

/** 从列高度数组生成一排堆叠（z=0 平面） */
export function voxelsFromHeights(heights: number[]): Voxel[] {
  const out: Voxel[] = []
  heights.forEach((h, x) => {
    for (let y = 0; y < h; y++) out.push({ x, y, z: 0 })
  })
  return out
}

/** 矩形实心块 */
export function boxVoxels(sx: number, sy: number, sz: number, ox = 0, oy = 0, oz = 0): Voxel[] {
  const out: Voxel[] = []
  for (let x = 0; x < sx; x++)
    for (let y = 0; y < sy; y++)
      for (let z = 0; z < sz; z++) out.push({ x: ox + x, y: oy + y, z: oz + z })
  return out
}

/** L 形（底面 2×2 缺一角，高 1）或自定义 */
export function lShapeVoxels(arm = 3, thickness = 1): Voxel[] {
  const out: Voxel[] = []
  for (let x = 0; x < arm; x++) for (let t = 0; t < thickness; t++) out.push({ x, y: 0, z: t })
  for (let z = thickness; z < arm; z++) for (let t = 0; t < thickness; t++) out.push({ x: 0, y: 0, z })
  return out
}

/** 阶梯 */
export function stairVoxels(steps: number): Voxel[] {
  const out: Voxel[] = []
  for (let i = 0; i < steps; i++) {
    for (let x = 0; x <= i; x++) out.push({ x, y: i, z: 0 })
  }
  return normalizeVoxels(out)
}

/** 并集体素（去重） */
export function unionVoxels(...sets: Voxel[][]): Voxel[] {
  const s = new Set<string>()
  for (const set of sets) for (const v of set) s.add(voxelKey(v))
  return voxelsFromKeys(s)
}

/** 差集 A - B */
export function diffVoxels(a: Voxel[], b: Voxel[]): Voxel[] {
  const ban = new Set(b.map(voxelKey))
  return a.filter((v) => !ban.has(voxelKey(v)))
}

/** 两堆能否拼成目标（平移对齐后集合相等） */
export function canAssemble(target: Voxel[], partA: Voxel[], partB: Voxel[]): boolean {
  const t = new Set(normalizeVoxels(target).map(voxelKey))
  if (t.size !== countVoxels(partA) + countVoxels(partB)) return false
  // 暴力：在合理偏移范围内尝试放置 B 相对 A
  const a = normalizeVoxels(partA)
  const b0 = normalizeVoxels(partB)
  const aKeys = new Set(a.map(voxelKey))
  const ranges = [-4, -3, -2, -1, 0, 1, 2, 3, 4]
  for (const dx of ranges)
    for (const dy of ranges)
      for (const dz of ranges) {
        const merged = new Set(aKeys)
        let ok = true
        for (const v of b0) {
          const k = voxelKey({ x: v.x + dx, y: v.y + dy, z: v.z + dz })
          if (merged.has(k)) {
            ok = false
            break
          }
          merged.add(k)
        }
        if (!ok) continue
        const norm = new Set(normalizeVoxels(voxelsFromKeys(merged)).map(voxelKey))
        if (norm.size === t.size && [...norm].every((k) => t.has(k))) return true
      }
  return false
}

/** 按 y 分层拆分 */
export function splitLayers(voxels: Voxel[]): { upper: Voxel[]; lower: Voxel[] } {
  if (!voxels.length) return { upper: [], lower: [] }
  const ys = voxels.map((v) => v.y)
  const mid = (Math.min(...ys) + Math.max(...ys)) / 2
  const lower = voxels.filter((v) => v.y <= mid)
  const upper = voxels.filter((v) => v.y > mid)
  // 若 mid 落在整数层，尽量上下各一半高度
  if (!upper.length || !lower.length) {
    const maxY = Math.max(...ys)
    const cut = Math.floor(maxY / 2)
    return {
      lower: voxels.filter((v) => v.y <= cut),
      upper: voxels.filter((v) => v.y > cut),
    }
  }
  return { upper: normalizeVoxels(upper), lower: normalizeVoxels(lower) }
}

export interface IsoRenderOptions {
  size?: number
  stroke?: string
  strokeWidth?: number
  pad?: number
  fillTop?: string
  fillLeft?: string
  fillRight?: string
}

/** 等距投影：屏坐标 */
function project(x: number, y: number, z: number, s: number): { px: number; py: number } {
  return {
    px: (x - z) * s * 0.5,
    py: (x + z) * s * 0.25 - y * s * 0.5,
  }
}

function cubeFaces(
  x: number,
  y: number,
  z: number,
  s: number,
  stroke: string,
  sw: number,
  fillTop: string,
  fillLeft: string,
  fillRight: string,
): string {
  const p = (dx: number, dy: number, dz: number) => project(x + dx, y + dy, z + dz, s)
  const a = p(0, 1, 0)
  const b = p(1, 1, 0)
  const c = p(1, 1, 1)
  const d = p(0, 1, 1)
  const e = p(0, 0, 0)
  const f = p(1, 0, 0)
  const g = p(1, 0, 1)
  const h = p(0, 0, 1)
  const poly = (pts: { px: number; py: number }[], fill: string) =>
    `<polygon points="${pts.map((t) => `${t.px.toFixed(2)},${t.py.toFixed(2)}`).join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`
  // 绘制顺序：远到近 —— 先左后右再顶（画家算法由外层排序保证）
  return (
    poly([e, f, b, a], fillLeft) +
    poly([f, g, c, b], fillRight) +
    poly([a, b, c, d], fillTop)
  )
}

/**
 * 将体素渲染为黑白线稿 SVG。
 * 画家算法：按 (x+z) 升序、再 y 升序绘制。
 */
export function renderIsoVoxels(voxels: Voxel[], opts: IsoRenderOptions = {}): string {
  const unique = normalizeVoxels(
    voxelsFromKeys(new Set(voxels.map(voxelKey))),
  )
  if (!unique.length) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"></svg>`
  }
  const s = opts.size ?? 22
  const stroke = opts.stroke ?? '#111'
  const sw = opts.strokeWidth ?? 1.2
  const fillTop = opts.fillTop ?? '#fff'
  const fillLeft = opts.fillLeft ?? '#f5f5f5'
  const fillRight = opts.fillRight ?? '#e8e8e8'
  const pad = opts.pad ?? 8

  const sorted = [...unique].sort((a, b) => a.x + a.z - (b.x + b.z) || a.y - b.y || a.x - b.x)

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  const corners = (v: Voxel) => {
    const pts = [
      project(v.x, v.y, v.z, s),
      project(v.x + 1, v.y, v.z, s),
      project(v.x, v.y + 1, v.z, s),
      project(v.x, v.y, v.z + 1, s),
      project(v.x + 1, v.y + 1, v.z, s),
      project(v.x + 1, v.y, v.z + 1, s),
      project(v.x, v.y + 1, v.z + 1, s),
      project(v.x + 1, v.y + 1, v.z + 1, s),
    ]
    for (const p of pts) {
      minX = Math.min(minX, p.px)
      maxX = Math.max(maxX, p.px)
      minY = Math.min(minY, p.py)
      maxY = Math.max(maxY, p.py)
    }
  }
  unique.forEach(corners)

  const w = Math.ceil(maxX - minX + pad * 2)
  const h = Math.ceil(maxY - minY + pad * 2)
  const ox = -minX + pad
  const oy = -minY + pad

  const parts = sorted
    .map((v) => {
      // 临时偏移：在 cubeFaces 里加 ox,oy —— 改用 group transform
      return `<g transform="translate(${ox},${oy})">${cubeFaces(v.x, v.y, v.z, s, stroke, sw, fillTop, fillLeft, fillRight)}</g>`
    })
    .join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${parts}</svg>`
}

/** 常用预设形状 */
export const PRESET_SHAPES: Record<string, () => Voxel[]> = {
  single: () => boxVoxels(1, 1, 1),
  bar2: () => boxVoxels(2, 1, 1),
  bar3: () => boxVoxels(3, 1, 1),
  bar4: () => boxVoxels(4, 1, 1),
  square2: () => boxVoxels(2, 1, 2),
  cube2: () => boxVoxels(2, 2, 2),
  tower3: () => boxVoxels(1, 3, 1),
  L: () => lShapeVoxels(3, 1),
  stair3: () => stairVoxels(3),
  flat6: () => boxVoxels(3, 1, 2),
}
