/**
 * A4 分页估算（用于预览拆页与样卷 HTML）。
 * 实际打印以 CSS @page / printToPDF 为准；这里给预览一个稳定分页，避免同一小题跨页。
 */

import type { PaperBlock } from '../types/paper'

export const A4_WIDTH_MM = 210
export const A4_HEIGHT_MM = 297
/** 内容区可用高度（扣除页边距后的约略值，单位 mm） */
export const A4_CONTENT_HEIGHT_MM = 268

export interface PageSlice {
  pageIndex: number
  blockIds: string[]
}

/**
 * 按各题块预估高度把题块分配到页。
 * heightsMm: blockId -> 预估高度 mm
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
    current.push(id)
    used += h
  }
  flush()
  if (!pages.length) pages.push({ pageIndex: 0, blockIds: [] })
  return pages
}

/** 口算题高度粗估 */
export function estimateMentalHeightMm(count: number, columns: number, fontSize: number): number {
  const rows = Math.ceil(count / Math.max(1, columns))
  const rowMm = Math.max(7, fontSize * 0.55)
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
      return estimateMentalHeightMm(block.items.length, block.config.columns, fontSize)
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
    default:
      return 70
  }
}

export function heightsForPaper(blocks: PaperBlock[], fontSize = 14): Record<string, number> {
  const map: Record<string, number> = {}
  for (const b of blocks) map[b.id] = estimateBlockHeightMm(b, fontSize)
  return map
}
