/**
 * A4 分页估算（用于预览拆页）。
 * 实际打印以 CSS @page / printToPDF 为准；这里给预览一个稳定分页。
 */

export const A4_WIDTH_MM = 210
export const A4_HEIGHT_MM = 297
/** 内容区可用高度（扣除页边距后的约略值，单位 mm） */
export const A4_CONTENT_HEIGHT_MM = 257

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
      used = 8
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
  return 10 + rows * rowMm
}

export function estimateItemGridHeightMm(itemCount: number, perRow: number, itemMm: number, titleMm = 10): number {
  const rows = Math.ceil(itemCount / Math.max(1, perRow))
  return titleMm + rows * itemMm
}
