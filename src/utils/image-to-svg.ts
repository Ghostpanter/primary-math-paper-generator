/**
 * PNG/JPG → 黑白线稿 SVG
 * 使用 imagetracerjs（Unlicense / 公有领域），无 GPL。
 */
// @ts-expect-error imagetracerjs 无官方类型
import ImageTracer from 'imagetracerjs'

export interface TraceOptions {
  /** 颜色数；1~2 接近黑白线稿 */
  colors?: number
  /** 去噪 */
  filterSpeckle?: number
  ltres?: number
  qtres?: number
  pathomit?: number
  blurradius?: number
  scale?: number
}

const BW_OPTS = {
  corsenabled: false,
  numberofcolors: 2,
  colorquantcycles: 2,
  layering: 0,
  strokewidth: 1,
  linefilter: true,
  pathomit: 8,
  ltres: 1,
  qtres: 1,
  blurradius: 0,
  blurdelta: 20,
  scale: 1,
  viewbox: true,
  desc: false,
  rightangleenhance: true,
}

function toBwSvg(svg: string): string {
  // 强制描边/填充为黑白线稿风格
  return svg
    .replace(/fill\s*=\s*"[^"]*"/gi, (m) => {
      const v = m.slice(6, -1).toLowerCase()
      if (v === 'none') return m
      // 亮色→白/透明，暗色→黑
      if (/#fff|#ffffff|white|rgb\(\s*255/i.test(v)) return 'fill="none"'
      return 'fill="none"'
    })
    .replace(/stroke\s*=\s*"[^"]*"/gi, 'stroke="#111"')
    .replace(/<path\b([^>]*?)>/gi, (_m, attrs: string) => {
      let a = attrs
      if (!/\bstroke\s*=/.test(a)) a += ' stroke="#111"'
      if (!/\bfill\s*=/.test(a)) a += ' fill="none"'
      if (!/\bstroke-width\s*=/.test(a)) a += ' stroke-width="1.2"'
      return `<path${a}>`
    })
}

export function imageDataToLineSvg(
  imageData: { width: number; height: number; data: Uint8ClampedArray | Uint8Array },
  opts: TraceOptions = {},
): string {
  const options = {
    ...BW_OPTS,
    numberofcolors: opts.colors ?? 2,
    pathomit: opts.pathomit ?? 8,
    ltres: opts.ltres ?? 1,
    qtres: opts.qtres ?? 1,
    blurradius: opts.blurradius ?? 0,
    scale: opts.scale ?? 1,
  }
  const id = {
    width: imageData.width,
    height: imageData.height,
    data: imageData.data,
  }
  const raw = ImageTracer.imagedataToSVG(id, options) as string
  return toBwSvg(raw)
}

/** 浏览器：从 File / Blob 转 SVG */
export async function fileToLineSvg(file: Blob, opts: TraceOptions = {}): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('无法创建 canvas')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0)
  bitmap.close?.()
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  // 先做简单阈值二值化，便于线稿
  const d = imageData.data
  for (let i = 0; i < d.length; i += 4) {
    const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
    const v = y < 160 ? 0 : 255
    d[i] = d[i + 1] = d[i + 2] = v
    d[i + 3] = 255
  }
  return imageDataToLineSvg(imageData, opts)
}

/** data URL → SVG（浏览器） */
export async function dataUrlToLineSvg(dataUrl: string, opts: TraceOptions = {}): Promise<string> {
  const res = await fetch(dataUrl)
  const blob = await res.blob()
  return fileToLineSvg(blob, opts)
}

export const IMAGE_TRACER_LICENSE = 'Unlicense (public domain) — imagetracerjs'
