/**
 * A4 分页：优先使用测量得到的真实高度；无测量值时回退到题型估算。
 * 配合 CSS break-inside: avoid，避免同一题跨页拆开。
 */

import type { PaperBlock } from '../types/paper'

export const A4_WIDTH_MM = 210
export const A4_HEIGHT_MM = 297
/** 内容区可用高度（扣除页边距后的约略值，单位 mm） */
export const A4_CONTENT_HEIGHT_MM = 268
/** 96dpi 下 1mm ≈ 3.7795px；预览按 CSS mm */
export const PX_PER_MM = 96 / 25.4

export interface PageSlice {
  pageIndex: number
  blockIds: string[]
}

/**
 * 按各题块高度把题块分配到页。
 * heightsMm: blockId -> 高度 mm（真实测量或估算）
 */
export function paginateBlocks(
  blockIds: string[],
  heightsMm: Record<string, number>,
  pageContentMm = A4_CONTENT_HEIGHT_MM,
  headerMm = 28,
): PageSlice[] {
  const pages: PageSlice[] = []
  let current: string[] = []
  let used = headerMm

  const flush = () => {
    if (current.length) {
      pages.push({ pageIndex: pages.length, blockIds: current })
      current = []
      used = 10
    }
  }

  for (const id of blockIds) {
    const h = Math.max(12, heightsMm[id] ?? 40)
    if (used + h > pageContentMm && current.length) {
      flush()
    }
    // 单题过高：独占一页（仍不拆开）
    if (h > pageContentMm - 12 && current.length) {
      flush()
    }
    current.push(id)
    used += h
  }
  flush()
  if (!pages.length) pages.push({ pageIndex: 0, blockIds: [] })
  return pages
}

/** 口算题高度粗估 */
export function estimateMentalHeightMm(count: number, columns: number, fontSize: number, vertical = false): number {
  const rows = Math.ceil(count / Math.max(1, columns))
  const rowMm = vertical ? Math.max(14, fontSize * 1.1) : Math.max(7, fontSize * 0.55)
  return 14 + rows * rowMm
}

export function estimateItemGridHeightMm(itemCount: number, perRow: number, itemMm: number, titleMm = 10): number {
  const rows = Math.ceil(itemCount / Math.max(1, perRow))
  return titleMm + rows * itemMm
}

/** 按题型给出更保守的高度，避免跨页拆开 */
export function estimateBlockHeightMm(block: PaperBlock, fontSize = 14): number {
  switch (block.type) {
    case 'mental':
      return estimateMentalHeightMm(
        block.items.length,
        block.config.columns,
        fontSize,
        block.config.mode === 'vertical',
      )
    case 'train':
      return 16 + block.items.length * 26
    case 'connect':
      return 62
    case 'solids':
      return 68
    case 'blocks-match':
      return 88
    case 'compose':
      return 82
    case 'packaging':
      return 62
    case 'pattern':
      return 18 + block.items.length * 34
    case 'blocks-layers':
      return 78
    case 'blocks-connect':
      return 80
    case 'blocks':
      return estimateItemGridHeightMm(block.items.length, 2, 44, 14)
    case 'blocks-add':
      return 74
    case 'shapes':
      return estimateItemGridHeightMm(block.items.length, 2, 40, 12)
    case 'graphics':
      return 70
    case 'custom': {
      const cols = block.layout?.columns || 1
      const n = Math.max(1, block.items.length)
      const rows = Math.ceil(n / Math.max(1, cols))
      const hasFig = block.items.some((it) => !!(it.svg || it.imageDataUrl))
      const scale = block.layout?.figureScale || 1
      // 纯文字小题约 12–14mm；带简笔插图约 40–48mm，避免整页只排一题
      const rowMm = hasFig ? 42 * scale : 13
      return 10 + (block.stem ? 8 : 0) + rows * rowMm
    }
    default:
      return 70
  }
}

export function heightsForPaper(
  blocks: PaperBlock[],
  fontSize = 14,
  sections?: { blockIds: string[] }[] | null,
): Record<string, number> {
  const map: Record<string, number> = {}
  const majorIds = new Set<string>()
  const subIds = new Set<string>()
  if (sections?.length) {
    for (const sec of sections) {
      sec.blockIds.forEach((id, pos) => {
        if (pos === 0) majorIds.add(id)
        const block = blocks.find((b) => b.id === id)
        if (block && block.title.trim()) subIds.add(id)
      })
    }
  }
  for (const b of blocks) {
    let h = estimateBlockHeightMm(b, fontSize)
    // 估算路径也计入预览里会渲染的大题/小题标题（实测值会覆盖）
    if (sections?.length) {
      if (majorIds.has(b.id)) h += 14
      if (subIds.has(b.id)) h += 8
    } else {
      h += 10
    }
    map[b.id] = h
  }
  return map
}

/** 合并估算高度与 DOM 实测高度（px → mm） */
export function mergeMeasuredHeights(
  estimatesMm: Record<string, number>,
  measuredPx: Record<string, number>,
  pxPerMm = PX_PER_MM,
): Record<string, number> {
  const out: Record<string, number> = { ...estimatesMm }
  for (const [id, px] of Object.entries(measuredPx)) {
    if (px > 0) out[id] = Math.max(12, px / pxPerMm)
  }
  return out
}
