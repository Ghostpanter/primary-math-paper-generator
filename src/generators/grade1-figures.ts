/**
 * 一年级下册期末参考图所需的简笔 SVG（计数器、小棒、小船图形、表格玩具、三视图等）
 */

function svg(w: number, h: number, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`
}

/** 计数器：十位 / 个位，珠子可配置 */
export function abacusSvg(tens: number, ones: number): string {
  const bead = (cx: number, cy: number) =>
    `<circle cx="${cx}" cy="${cy}" r="7" fill="none" stroke="#111" stroke-width="1.5"/>`
  let beads = ''
  for (let i = 0; i < tens; i++) beads += bead(48, 78 - i * 16)
  for (let i = 0; i < ones; i++) beads += bead(108, 78 - i * 16)
  return svg(
    160,
    110,
    `<rect x="16" y="8" width="128" height="88" rx="4" fill="none" stroke="#111" stroke-width="2"/>
     <line x1="80" y1="8" x2="80" y2="96" stroke="#111" stroke-width="1.5"/>
     <line x1="48" y1="18" x2="48" y2="90" stroke="#111"/>
     <line x1="108" y1="18" x2="108" y2="90" stroke="#111"/>
     ${beads}
     <text x="48" y="108" text-anchor="middle" font-size="12">十位</text>
     <text x="108" y="108" text-anchor="middle" font-size="12">个位</text>`,
  )
}

/** 成捆小棒 + 零散小棒 */
export function stickBundlesSvg(bundles: number, loose: number): string {
  let g = ''
  for (let b = 0; b < bundles; b++) {
    const x = 18 + b * 36
    for (let i = 0; i < 5; i++) {
      g += `<line x1="${x + i * 3}" y1="18" x2="${x + i * 3}" y2="78" stroke="#111" stroke-width="2"/>`
    }
    g += `<ellipse cx="${x + 6}" cy="48" rx="12" ry="8" fill="none" stroke="#111" stroke-width="1.5"/>`
  }
  const lx0 = 18 + bundles * 36 + 10
  for (let i = 0; i < loose; i++) {
    g += `<line x1="${lx0 + i * 10}" y1="22" x2="${lx0 + i * 10}" y2="78" stroke="#111" stroke-width="2"/>`
  }
  return svg(Math.max(160, lx0 + loose * 10 + 20), 90, g)
}

/** 竖放小棒（一根一根） */
export function verticalRodsSvg(count: number): string {
  let g = ''
  const cols = Math.min(count, 10)
  for (let i = 0; i < count; i++) {
    const col = i % cols
    const row = Math.floor(i / cols)
    const x = 16 + col * 14
    const y = 12 + row * 50
    g += `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 36}" stroke="#111" stroke-width="2.5"/>`
  }
  const rows = Math.ceil(count / cols)
  return svg(16 + cols * 14 + 8, 12 + rows * 50, g)
}

/** 圆片阵列（看图写数） */
export function countersSvg(rows: number, cols: number): string {
  let g = ''
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = 18 + c * 22
      const cy = 18 + r * 22
      g += `<circle cx="${cx}" cy="${cy}" r="8" fill="none" stroke="#111" stroke-width="1.6"/>`
    }
  }
  return svg(12 + cols * 22, 12 + rows * 22, g)
}

/** 小船里的平面图形：方、长方、三角、圆 */
export function boatShapesSvg(): string {
  return svg(
    280,
    120,
    `<!-- hull -->
     <path d="M30,70 Q140,110 250,70 L230,55 Q140,75 50,55 Z" fill="none" stroke="#111" stroke-width="1.8"/>
     <path d="M70,55 L90,20 L110,55 Z" fill="none" stroke="#111" stroke-width="1.5"/>
     <!-- shapes on boat -->
     <rect x="50" y="48" width="18" height="18" fill="none" stroke="#111"/>
     <rect x="78" y="52" width="28" height="14" fill="none" stroke="#111"/>
     <polygon points="120,66 132,42 144,66" fill="none" stroke="#111"/>
     <circle cx="168" cy="56" r="10" fill="none" stroke="#111"/>
     <rect x="188" y="48" width="16" height="16" fill="none" stroke="#111"/>
     <polygon points="214,66 226,44 238,66" fill="none" stroke="#111"/>
     <circle cx="252" cy="58" r="9" fill="none" stroke="#111"/>
     <rect x="100" y="58" width="24" height="12" fill="none" stroke="#111"/>
     <text x="40" y="16" font-size="11">数一数船上的图形</text>`,
  )
}

/** 简单玩具简笔画：小汽车 */
export function toyCarSvg(): string {
  return svg(
    70,
    44,
    `<rect x="12" y="14" width="46" height="16" rx="3" fill="none" stroke="#111"/>
     <path d="M22,14 L28,4 H44 L50,14" fill="none" stroke="#111"/>
     <circle cx="24" cy="32" r="6" fill="none" stroke="#111"/>
     <circle cx="48" cy="32" r="6" fill="none" stroke="#111"/>`,
  )
}

export function toyBallSvg(): string {
  return svg(50, 44, `<circle cx="25" cy="22" r="16" fill="none" stroke="#111"/><path d="M9,22 H41 M25,6 V38" fill="none" stroke="#111"/>`)
}

export function toyBearSvg(): string {
  return svg(
    56,
    50,
    `<circle cx="28" cy="28" r="14" fill="none" stroke="#111"/>
     <circle cx="16" cy="14" r="6" fill="none" stroke="#111"/>
     <circle cx="40" cy="14" r="6" fill="none" stroke="#111"/>
     <circle cx="22" cy="26" r="2" fill="#111"/>
     <circle cx="34" cy="26" r="2" fill="#111"/>
     <path d="M22,34 Q28,38 34,34" fill="none" stroke="#111"/>`,
  )
}

/** 原有 / 卖出 / 还剩 表头 + 玩具格 */
export function stockTableSvg(): string {
  const car = toyCarSvg().replace('<svg', '<svg x="8" y="28"')
  // embed simplified inline instead
  return svg(
    320,
    100,
    `<rect x="1" y="1" width="318" height="98" fill="none" stroke="#111"/>
     <line x1="1" y1="28" x2="319" y2="28" stroke="#111"/>
     <line x1="107" y1="1" x2="107" y2="99" stroke="#111"/>
     <line x1="214" y1="1" x2="214" y2="99" stroke="#111"/>
     <text x="54" y="20" text-anchor="middle" font-size="13">原有</text>
     <text x="160" y="20" text-anchor="middle" font-size="13">卖出</text>
     <text x="266" y="20" text-anchor="middle" font-size="13">还剩</text>
     <!-- toys row -->
     <rect x="30" y="40" width="40" height="14" rx="2" fill="none" stroke="#111"/>
     <circle cx="40" cy="62" r="5" fill="none" stroke="#111"/>
     <circle cx="60" cy="62" r="5" fill="none" stroke="#111"/>
     <circle cx="150" cy="54" r="14" fill="none" stroke="#111"/>
     <circle cx="255" cy="40" r="6" fill="none" stroke="#111"/>
     <circle cx="275" cy="40" r="6" fill="none" stroke="#111"/>
     <circle cx="265" cy="58" r="10" fill="none" stroke="#111"/>
     <text x="54" y="88" text-anchor="middle" font-size="12">（　　）个</text>
     <text x="160" y="88" text-anchor="middle" font-size="12">（　　）个</text>
     <text x="266" y="88" text-anchor="middle" font-size="12">（　　）个</text>`,
  )
}

/** 找规律：图形序列 + 空格 */
export function patternSequenceSvg(): string {
  const shapes = [
    `<circle cx="20" cy="24" r="12" fill="none" stroke="#111"/>`,
    `<rect x="48" y="12" width="24" height="24" fill="none" stroke="#111"/>`,
    `<polygon points="100,36 112,12 124,36" fill="none" stroke="#111"/>`,
    `<circle cx="152" cy="24" r="12" fill="none" stroke="#111"/>`,
    `<rect x="180" y="12" width="24" height="24" fill="none" stroke="#111"/>`,
    `<rect x="220" y="12" width="28" height="24" fill="none" stroke="#111" stroke-dasharray="3 2"/>`,
    `<rect x="260" y="12" width="28" height="24" fill="none" stroke="#111" stroke-dasharray="3 2"/>`,
    `<rect x="300" y="12" width="28" height="24" fill="none" stroke="#111" stroke-dasharray="3 2"/>`,
  ]
  return svg(340, 48, shapes.join(''))
}

/** 数字规律：已给出若干，后面空括号 */
export function numberPatternRow(nums: number[], blanks = 3): string {
  const parts = [...nums.map(String), ...Array(blanks).fill('（　）')]
  return parts.join('、')
}

/** 玩具飞机四视图示意：正面 / 侧面 / 上面 / 后面，下方留（　） */
export function planeViewsSvg(): string {
  const cell = (x: number, label: string, body: string) =>
    `<g transform="translate(${x},0)">
      <text x="40" y="14" text-anchor="middle" font-size="11">${label}</text>
      ${body}
      <text x="40" y="88" text-anchor="middle" font-size="13">（　　）</text>
    </g>`
  const front = `<ellipse cx="40" cy="40" rx="18" ry="10" fill="none" stroke="#111"/>
    <line x1="40" y1="30" x2="40" y2="18" stroke="#111"/>
    <line x1="22" y1="40" x2="10" y2="40" stroke="#111"/>
    <line x1="58" y1="40" x2="70" y2="40" stroke="#111"/>`
  const side = `<ellipse cx="40" cy="42" rx="22" ry="8" fill="none" stroke="#111"/>
    <line x1="18" y1="42" x2="8" y2="34" stroke="#111"/>
    <line x1="40" y1="34" x2="40" y2="22" stroke="#111"/>
    <polygon points="55,42 70,36 70,48" fill="none" stroke="#111"/>`
  const top = `<ellipse cx="40" cy="42" rx="10" ry="20" fill="none" stroke="#111"/>
    <line x1="20" y1="42" x2="60" y2="42" stroke="#111"/>
    <line x1="40" y1="22" x2="40" y2="10" stroke="#111"/>`
  const back = `<ellipse cx="40" cy="40" rx="16" ry="9" fill="none" stroke="#111"/>
    <line x1="40" y1="49" x2="40" y2="60" stroke="#111"/>
    <line x1="24" y1="40" x2="12" y2="40" stroke="#111"/>
    <line x1="56" y1="40" x2="68" y2="40" stroke="#111"/>`
  return svg(
    340,
    96,
    cell(0, '正面', front) + cell(85, '侧面', side) + cell(170, '上面', top) + cell(255, '后面', back),
  )
}

export function compareCirclesLine(pairs: [string, string][]): string {
  return pairs.map(([a, b]) => `${a}○${b}`).join('　　')
}
