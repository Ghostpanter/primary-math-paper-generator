import type { GraphicKind, GraphicsBlock } from '../types/paper'
import { uid } from '../types/paper'

export function clockSvg(hour: number, minute: number): string {
  const h = hour % 12
  const m = minute % 60
  const minuteAngle = m * 6 - 90
  const hourAngle = h * 30 + m * 0.5 - 90
  const mr = 52
  const hr = 36
  const rad = Math.PI / 180
  const mx = 80 + mr * Math.cos(minuteAngle * rad)
  const my = 80 + mr * Math.sin(minuteAngle * rad)
  const hx = 80 + hr * Math.cos(hourAngle * rad)
  const hy = 80 + hr * Math.sin(hourAngle * rad)
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = i * 30 - 90
    const x1 = 80 + 62 * Math.cos(a * rad)
    const y1 = 80 + 62 * Math.sin(a * rad)
    const x2 = 80 + 70 * Math.cos(a * rad)
    const y2 = 80 + 70 * Math.sin(a * rad)
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#333" stroke-width="2"/>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
    <circle cx="80" cy="80" r="72" fill="#fff" stroke="#333" stroke-width="3"/>
    ${ticks}
    <line x1="80" y1="80" x2="${hx}" y2="${hy}" stroke="#1565c0" stroke-width="4" stroke-linecap="round"/>
    <line x1="80" y1="80" x2="${mx}" y2="${my}" stroke="#c62828" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="80" cy="80" r="4" fill="#333"/>
  </svg>`
}

export function gridSvg(rows: number, cols: number): string {
  const cell = 24
  const w = cols * cell + 2
  const h = rows * cell + 2
  let lines = ''
  for (let i = 0; i <= rows; i++) {
    lines += `<line x1="1" y1="${1 + i * cell}" x2="${w - 1}" y2="${1 + i * cell}" stroke="#90caf9" stroke-width="1"/>`
  }
  for (let j = 0; j <= cols; j++) {
    lines += `<line x1="${1 + j * cell}" y1="1" x2="${1 + j * cell}" y2="${h - 1}" stroke="#90caf9" stroke-width="1"/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <rect x="1" y="1" width="${w - 2}" height="${h - 2}" fill="#e3f2fd"/>
    ${lines}
  </svg>`
}

export function numberLineSvg(min: number, max: number): string {
  const steps = max - min
  const unit = 40
  const w = steps * unit + 60
  const h = 60
  let marks = ''
  for (let i = 0; i <= steps; i++) {
    const x = 30 + i * unit
    marks += `<line x1="${x}" y1="22" x2="${x}" y2="38" stroke="#333" stroke-width="2"/>`
    marks += `<text x="${x}" y="54" text-anchor="middle" font-size="12" fill="#333">${min + i}</text>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <line x1="10" y1="30" x2="${w - 10}" y2="30" stroke="#333" stroke-width="2" marker-end="url(#arrow)"/>
    <defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#333"/></marker></defs>
    ${marks}
  </svg>`
}

export function blankAxesSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
    <rect width="200" height="200" fill="#fafafa"/>
    <line x1="20" y1="180" x2="190" y2="180" stroke="#333" stroke-width="2"/>
    <line x1="20" y1="180" x2="20" y2="10" stroke="#333" stroke-width="2"/>
    <text x="190" y="195" font-size="12">x</text>
    <text x="5" y="14" font-size="12">y</text>
    ${Array.from({ length: 8 }, (_, i) => {
      const v = 20 + (i + 1) * 20
      return `<line x1="${v}" y1="176" x2="${v}" y2="184" stroke="#999"/><line x1="16" y1="${180 - (i + 1) * 20}" x2="24" y2="${180 - (i + 1) * 20}" stroke="#999"/>`
    }).join('')}
  </svg>`
}

const PROMPTS: Record<GraphicKind, string> = {
  clock: '看图写时刻：______时______分',
  grid: '在方格纸上画一画',
  'number-line': '在数轴上标出指定的数',
  'blank-axes': '在坐标系中描点',
}

export function createGraphicsBlock(kind: GraphicKind, opts?: Partial<GraphicsBlock>): GraphicsBlock {
  const hour = opts?.hour ?? 3
  const minute = opts?.minute ?? 0
  const rows = opts?.rows ?? 8
  const cols = opts?.cols ?? 8
  const axisMin = opts?.axisMin ?? 0
  const axisMax = opts?.axisMax ?? 10

  let svg = ''
  if (kind === 'clock') svg = clockSvg(hour, minute)
  else if (kind === 'grid') svg = gridSvg(rows, cols)
  else if (kind === 'number-line') svg = numberLineSvg(axisMin, axisMax)
  else svg = blankAxesSvg()

  const titles: Record<GraphicKind, string> = {
    clock: '看钟表',
    grid: '方格纸',
    'number-line': '数轴',
    'blank-axes': '坐标系',
  }

  return {
    id: uid('gfx'),
    type: 'graphics',
    title: opts?.title ?? titles[kind],
    score: opts?.score,
    kind,
    hour,
    minute,
    rows,
    cols,
    axisMin,
    axisMax,
    prompt: opts?.prompt ?? PROMPTS[kind],
    svg,
  }
}

export function refreshGraphicsSvg(block: GraphicsBlock): GraphicsBlock {
  return createGraphicsBlock(block.kind, { ...block, id: block.id, title: block.title })
}
