/** 图形显示尺寸：单张 figureWidthPx 覆盖整题 figureScale */

export const DEFAULT_SVG_WIDTH = 110
export const DEFAULT_SVG_HEIGHT = 90
export const DEFAULT_RASTER_WIDTH = 280

export interface FigureSizeInput {
  figureScale?: number
  /** 单张图显示宽度（px）；有值时覆盖 figureScale */
  figureWidthPx?: number
  /** 自然宽高比；缺省按默认 SVG/光栅比例 */
  aspect?: number
  kind?: 'svg' | 'raster'
}

export function resolveFigureWidth(input: FigureSizeInput): number {
  if (input.figureWidthPx != null && input.figureWidthPx > 0) {
    return Math.max(24, Math.round(input.figureWidthPx))
  }
  const scale = input.figureScale ?? 1
  const base = input.kind === 'raster' ? DEFAULT_RASTER_WIDTH : DEFAULT_SVG_WIDTH
  return Math.max(24, Math.round(base * scale))
}

export function resolveFigureSize(input: FigureSizeInput): { width: number; height: number } {
  const width = resolveFigureWidth(input)
  const aspect =
    input.aspect && input.aspect > 0
      ? input.aspect
      : input.kind === 'raster'
        ? 4 / 3
        : DEFAULT_SVG_WIDTH / DEFAULT_SVG_HEIGHT
  const height = Math.max(16, Math.round(width / aspect))
  return { width, height }
}

/** 从 SVG 标记里粗略取宽高比 */
export function aspectFromSvg(svg: string): number | undefined {
  const vb = svg.match(/viewBox\s*=\s*["']?\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)/i)
  if (vb) {
    const w = Number(vb[3])
    const h = Number(vb[4])
    if (w > 0 && h > 0) return w / h
  }
  const wm = svg.match(/\bwidth\s*=\s*["']?(\d+(?:\.\d+)?)/i)
  const hm = svg.match(/\bheight\s*=\s*["']?(\d+(?:\.\d+)?)/i)
  if (wm && hm) {
    const w = Number(wm[1])
    const h = Number(hm[1])
    if (w > 0 && h > 0) return w / h
  }
  return undefined
}

/** 解析 data URL 图片类型 */
export function dataUrlImageType(dataUrl: string): 'png' | 'jpg' | 'gif' | 'bmp' | null {
  const m = dataUrl.match(/^data:image\/(png|jpeg|jpg|gif|bmp)/i)
  if (!m) return null
  const t = m[1].toLowerCase()
  if (t === 'jpeg' || t === 'jpg') return 'jpg'
  if (t === 'png' || t === 'gif' || t === 'bmp') return t
  return null
}

export function dataUrlToBytes(dataUrl: string): Uint8Array | null {
  const m = dataUrl.match(/^data:[^;]+;base64,(.+)$/)
  if (!m) return null
  try {
    if (typeof atob === 'function') {
      const bin = atob(m[1])
      const out = new Uint8Array(bin.length)
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
      return out
    }
    // Node
    const buf = Buffer.from(m[1], 'base64')
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
  } catch {
    return null
  }
}

/**
 * 非自定义题型里的图：列出「图键 → SVG」，预览与 Word 导出共用同一套键，
 * 单张图的宽度保存在 block.figureWidths[key]。
 */
export function blockFigureEntries(block: import('../types/paper').PaperBlock): { key: string; svg: string }[] {
  const out: { key: string; svg: string }[] = []
  const push = (key: string, svg: string | undefined) => {
    if (svg) out.push({ key, svg })
  }
  switch (block.type) {
    case 'train':
      block.items.forEach((i) => push(`item.${i.id}`, i.svg))
      break
    case 'connect':
      push('item', block.item.svg)
      break
    case 'solids':
      push('svg', block.svg)
      break
    case 'blocks-match':
      push('target', block.targetSvg)
      block.candidateSvgs.forEach((s, i) => push(`cand.${i}`, s))
      break
    case 'compose':
      block.targetSvgs.forEach((s, i) => push(`target.${i}`, s))
      block.optionSvgs.forEach((s, i) => push(`option.${i}`, s))
      break
    case 'packaging':
      block.itemSvgs.forEach((s, i) => push(`item.${i}`, s))
      block.boxSvgs.forEach((s, i) => push(`box.${i}`, s))
      break
    case 'pattern':
      block.items.forEach((it) => {
        push(`item.${it.id}.seq`, it.sequenceSvg)
        it.choiceSvgs.forEach((s, ci) => push(`item.${it.id}.choice.${ci}`, s))
      })
      break
    case 'blocks-layers':
      push('source', block.sourceSvg)
      block.candidateSvgs.forEach((s, i) => push(`cand.${i}`, s))
      break
    case 'blocks-connect':
      block.topSvgs.forEach((s, i) => push(`top.${i}`, s))
      block.bottomSvgs.forEach((s, i) => push(`bottom.${i}`, s))
      break
    case 'blocks':
      block.items.forEach((i) => push(`item.${i.id}`, i.svg))
      break
    case 'blocks-add':
      push('target', block.targetSvg)
      block.items.forEach((i) => push(`item.${i.id}`, i.partialSvg))
      break
    case 'shapes':
      block.items.forEach((i) => push(`item.${i.id}`, i.svg))
      break
    case 'graphics':
      push('svg', block.svg)
      break
    default:
      break
  }
  return out
}

/** 读取非自定义题型中某张图保存的宽度 */
export function blockFigureWidth(
  block: { figureWidths?: Record<string, number> },
  key: string,
): number | undefined {
  const w = block.figureWidths?.[key]
  return w != null && w > 0 ? w : undefined
}

/** 读取原图（png/jpg/gif/bmp）的像素宽高，用于 Word 导出保持原图比例 */
export function rasterPixelSize(bytes: Uint8Array): { width: number; height: number } | undefined {
  const b = bytes
  const be32 = (o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0
  const be16 = (o: number) => (b[o] << 8) | b[o + 1]
  const le16 = (o: number) => b[o] | (b[o + 1] << 8)
  const le32 = (o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) | 0
  const ok = (width: number, height: number) => (width > 0 && height > 0 ? { width, height } : undefined)
  // PNG
  if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return ok(be32(16), be32(20))
  }
  // GIF
  if (b.length >= 10 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) {
    return ok(le16(6), le16(8))
  }
  // BMP
  if (b.length >= 26 && b[0] === 0x42 && b[1] === 0x4d) {
    return ok(Math.abs(le32(18)), Math.abs(le32(22)))
  }
  // JPEG：扫描 SOF 段
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) {
        i++
        continue
      }
      const marker = b[i + 1]
      if (marker === 0xff) {
        i++
        continue
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        i += 2
        continue
      }
      const len = be16(i + 2)
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      if (isSof) return ok(be16(i + 7), be16(i + 5))
      if (len < 2) break
      i += 2 + len
    }
  }
  return undefined
}

/** 原图宽高比（宽/高）；读不出时返回 undefined */
export function aspectFromRasterDataUrl(dataUrl: string): number | undefined {
  const bytes = dataUrlToBytes(dataUrl)
  if (!bytes) return undefined
  const size = rasterPixelSize(bytes)
  return size ? size.width / size.height : undefined
}
