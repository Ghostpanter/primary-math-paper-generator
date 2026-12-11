/** 试卷与题型核心数据模型 */

export type FontFamily = '宋体' | '楷体' | '黑体' | '微软雅黑'
export type Operator = '+' | '-' | '×' | '÷'

export interface PaperMeta {
  title: string
  school: string
  className: string
  studentName: string
  date: string
  totalScore: string
  fontFamily: FontFamily
  fontSize: number
}

export type BlockType = 'mental' | 'blocks' | 'shapes' | 'graphics'

export interface BaseBlock {
  id: string
  type: BlockType
  title: string
  score?: number
}

export interface MentalItem {
  id: string
  left: number
  op: Operator
  right: number
  /** 答案（导出时可隐藏） */
  answer: number | string
  /** 显示文本，如 "12 + 8 = ______" */
  text: string
}

export interface MentalConfig {
  ops: Operator[]
  min: number
  max: number
  count: number
  columns: number
  /** 加法是否要求进位；null 表示不限制 */
  requireCarry: boolean | null
  /** 减法是否要求退位；null 表示不限制 */
  requireBorrow: boolean | null
  /** 乘法最大乘数 */
  mulMax?: number
  /** 除法要求整除 */
  divExact?: boolean
  seed?: number
}

export interface MentalBlock extends BaseBlock {
  type: 'mental'
  config: MentalConfig
  items: MentalItem[]
}

export interface BlocksItem {
  id: string
  /** SVG 内容 */
  svg: string
  prompt: string
  answer: number
}

export interface BlocksConfig {
  count: number
  minCubes: number
  maxCubes: number
  seed?: number
}

export interface BlocksBlock extends BaseBlock {
  type: 'blocks'
  config: BlocksConfig
  items: BlocksItem[]
}

export type ShapeKind = 'circle' | 'square' | 'triangle' | 'rectangle' | 'pentagon' | 'hexagon' | 'star' | 'oval'

export interface ShapesItem {
  id: string
  svg: string
  prompt: string
  answer: string
  choices?: string[]
}

export interface ShapesConfig {
  count: number
  kinds: ShapeKind[]
  mode: 'name' | 'count'
  seed?: number
}

export interface ShapesBlock extends BaseBlock {
  type: 'shapes'
  config: ShapesConfig
  items: ShapesItem[]
}

export type GraphicKind = 'clock' | 'grid' | 'number-line' | 'blank-axes'

export interface GraphicsBlock extends BaseBlock {
  type: 'graphics'
  kind: GraphicKind
  /** 钟表：小时、分钟 */
  hour?: number
  minute?: number
  /** 方格：行列 */
  rows?: number
  cols?: number
  /** 数轴范围 */
  axisMin?: number
  axisMax?: number
  prompt?: string
  svg: string
}

export type PaperBlock = MentalBlock | BlocksBlock | ShapesBlock | GraphicsBlock

export interface PaperDocument {
  version: 1
  meta: PaperMeta
  blocks: PaperBlock[]
}

export function createDefaultMeta(): PaperMeta {
  const today = new Date()
  const y = today.getFullYear()
  const m = String(today.getMonth() + 1).padStart(2, '0')
  const d = String(today.getDate()).padStart(2, '0')
  return {
    title: '小学数学练习卷',
    school: '',
    className: '',
    studentName: '',
    date: `${y}-${m}-${d}`,
    totalScore: '100',
    fontFamily: '宋体',
    fontSize: 14,
  }
}

export function createEmptyPaper(): PaperDocument {
  return {
    version: 1,
    meta: createDefaultMeta(),
    blocks: [],
  }
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

export const FONT_CSS: Record<FontFamily, string> = {
  宋体: '"SimSun", "Songti SC", "Noto Serif CJK SC", serif',
  楷体: '"KaiTi", "STKaiti", "Kaiti SC", "Noto Serif CJK SC", serif',
  黑体: '"SimHei", "Heiti SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
  微软雅黑: '"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif',
}
