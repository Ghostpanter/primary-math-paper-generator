/** 插入图片：默认保留原图；可选矢量化 */

export function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(reader.error || new Error('读取图片失败'))
    reader.readAsDataURL(file)
  })
}

/** 把 data URL / 原图包成可嵌入预览的 <img> 或直接使用 */
export function rasterFigureHtml(dataUrl: string, maxWidth = 280): string {
  const safe = dataUrl.replace(/"/g, '&quot;')
  return `<img src="${safe}" alt="" style="max-width:${maxWidth}px;height:auto;display:block;margin:4px auto;" />`
}

export function hasRaster(item: { imageDataUrl?: string; svg?: string; preferVector?: boolean }): boolean {
  return !!item.imageDataUrl
}

export function displayFigureHtml(
  item: { imageDataUrl?: string; svg?: string; preferVector?: boolean },
  maxWidth = 280,
): string | null {
  if (item.preferVector && item.svg) return item.svg
  if (item.imageDataUrl && !item.preferVector) return rasterFigureHtml(item.imageDataUrl, maxWidth)
  if (item.svg) return item.svg
  if (item.imageDataUrl) return rasterFigureHtml(item.imageDataUrl, maxWidth)
  return null
}
