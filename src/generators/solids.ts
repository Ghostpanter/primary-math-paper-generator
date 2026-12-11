/**
 * 立体图形黑白线稿：正方体、长方体、球、圆柱
 */

export type SolidKind = 'cube' | 'cuboid' | 'sphere' | 'cylinder'

export const SOLID_NAMES: Record<SolidKind, string> = {
  cube: '正方体',
  cuboid: '长方体',
  sphere: '球',
  cylinder: '圆柱',
}

export function solidSvg(kind: SolidKind, size = 56): string {
  const common = `xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 80 80"`
  const stroke = '#111'
  switch (kind) {
    case 'cube':
      return `<svg ${common}>
        <polygon points="22,28 40,18 58,28 40,38" fill="#fff" stroke="${stroke}" stroke-width="1.5"/>
        <polygon points="22,28 40,38 40,58 22,48" fill="#f2f2f2" stroke="${stroke}" stroke-width="1.5"/>
        <polygon points="40,38 58,28 58,48 40,58" fill="#e6e6e6" stroke="${stroke}" stroke-width="1.5"/>
      </svg>`
    case 'cuboid':
      return `<svg ${common}>
        <polygon points="14,32 44,18 66,28 36,42" fill="#fff" stroke="${stroke}" stroke-width="1.5"/>
        <polygon points="14,32 36,42 36,62 14,52" fill="#f2f2f2" stroke="${stroke}" stroke-width="1.5"/>
        <polygon points="36,42 66,28 66,48 36,62" fill="#e6e6e6" stroke="${stroke}" stroke-width="1.5"/>
      </svg>`
    case 'sphere':
      return `<svg ${common}>
        <circle cx="40" cy="40" r="26" fill="#fff" stroke="${stroke}" stroke-width="1.5"/>
        <ellipse cx="40" cy="40" rx="26" ry="10" fill="none" stroke="${stroke}" stroke-width="1"/>
        <path d="M40 14 C52 22 52 58 40 66" fill="none" stroke="${stroke}" stroke-width="1" opacity="0.7"/>
      </svg>`
    case 'cylinder':
      return `<svg ${common}>
        <ellipse cx="40" cy="22" rx="18" ry="8" fill="#fff" stroke="${stroke}" stroke-width="1.5"/>
        <path d="M22 22 V52" fill="none" stroke="${stroke}" stroke-width="1.5"/>
        <path d="M58 22 V52" fill="none" stroke="${stroke}" stroke-width="1.5"/>
        <ellipse cx="40" cy="52" rx="18" ry="8" fill="#f5f5f5" stroke="${stroke}" stroke-width="1.5"/>
      </svg>`
  }
}

export function solidsRowSvg(kinds: SolidKind[], gap = 8, size = 56): string {
  const w = kinds.length * (size + gap) - gap + 8
  const h = size + 8
  const parts = kinds
    .map((k, i) => {
      const inner = solidSvg(k, size).replace(/<\/?svg[^>]*>/g, '')
      return `<g transform="translate(${4 + i * (size + gap)},4)">${inner}</g>`
    })
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${parts}</svg>`
}
