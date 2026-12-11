/** 插入图片：默认保留原图；可选矢量化 */

export function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(reader.error || new Error('读取图片失败'))
    reader.readAsDataURL(file)
  })
}

/** 把 data URL / 原图包成可嵌入预览的 <img> */
export function rasterFigureHtml(dataUrl: string, widthPx = 280): string {
  const safe = dataUrl.replace(/"/g, '&quot;')
  const w = Math.max(24, Math.round(widthPx))
  return `<img src="${safe}" alt="" style="width:${w}px;max-width:100%;height:auto;display:block;margin:4px auto;" />`
}

export function hasRaster(item: { imageDataUrl?: string; svg?: string; preferVector?: boolean }): boolean {
  return !!item.imageDataUrl
}

/** 优先原图；preferVector 时用 SVG。widthPx 控制原图显示宽。 */
export function displayFigureHtml(
  item: {
    imageDataUrl?: string
    svg?: string
    preferVector?: boolean
    figureWidthPx?: number
  },
  widthPx = 280,
): string | null {
  const w = item.figureWidthPx != null && item.figureWidthPx > 0 ? item.figureWidthPx : widthPx
  if (item.preferVector && item.svg) return item.svg
  if (item.imageDataUrl && !item.preferVector) return rasterFigureHtml(item.imageDataUrl, w)
  if (item.svg) return item.svg
  if (item.imageDataUrl) return rasterFigureHtml(item.imageDataUrl, w)
  return null
}

/** 当前应展示原图还是矢量 */
export function prefersRasterDisplay(item: {
  imageDataUrl?: string
  svg?: string
  preferVector?: boolean
}): boolean {
  if (item.preferVector && item.svg) return false
  if (item.imageDataUrl && !item.preferVector) return true
  if (item.svg) return false
  return !!item.imageDataUrl
}
