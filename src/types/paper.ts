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
  /** 是否在大题标题上方显示拼音；默认关闭（避免无声调/错位拼音） */
  showPinyin?: boolean
}

/** 大题分组：一个大题下可挂多个小题块 */
export interface PaperSection {
  id: string
  title: string
  score?: number
  pinyin?: string
  blockIds: string[]
}

export type BlockType =
  | 'mental'
  | 'train'
  | 'connect'
  | 'solids'
  | 'blocks'
  | 'blocks-match'
  | 'blocks-layers'
  | 'blocks-add'
  | 'blocks-connect'
  | 'compose'
  | 'packaging'
  | 'pattern'
  | 'shapes'
  | 'graphics'

export interface BaseBlock {
  id: string
  type: BlockType
  title: string
  /** 标题上方拼音（可选） */
  pinyin?: string
  score?: number
}

export interface MentalItem {
  id: string
  left: number
  op: Operator
  right: number
  answer: number | string
  text: string
  /** 多步运算表达式，如 ["5","+","4","-","4"] */
  tokens?: string[]
}

export interface MentalConfig {
  ops: Operator[]
  min: number
  max: number
  count: number
  columns: number
  requireCarry: boolean | null
  requireBorrow: boolean | null
  mulMax?: number
  divExact?: boolean
  /** 生成连加连减两步题的比例 0~1 */
  chainRatio?: number
  seed?: number
}

export interface MentalBlock extends BaseBlock {
  type: 'mental'
  config: MentalConfig
  items: MentalItem[]
}

export interface BlocksItem {
  id: string
  svg: string
  prompt: string
  answer: number
}

export interface BlocksConfig {
  count: number
  minCubes: number
  maxCubes: number
  /** 仅等距立体线稿 */
  isoOnly?: boolean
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
  hour?: number
  minute?: number
  rows?: number
  cols?: number
  axisMin?: number
  axisMax?: number
  prompt?: string
  svg: string
}

/* ---- 火车算式 ---- */
export interface TrainConfig {
  count: number
  cars: number
  minStart: number
  maxStart: number
  maxStep: number
  allowZero: boolean
  seed?: number
}

export interface TrainItem {
  id: string
  start: number
  ops: { op: '+' | '-'; value: number }[]
  answers: number[]
  svg: string
}

export interface TrainBlock extends BaseBlock {
  type: 'train'
  config: TrainConfig
  items: TrainItem[]
}

/* ---- 算式连一连 ---- */
export interface ConnectConfig {
  count: number
  max: number
  chain: boolean
  seed?: number
}

export interface ConnectItem {
  id: string
  expressions: { text: string; answer: number }[]
  answers: number[]
  svg: string
}

export interface ConnectBlock extends BaseBlock {
  type: 'connect'
  config: ConnectConfig
  item: ConnectItem
}

/* ---- 立体图形 ---- */
export type SolidKind = 'cube' | 'cuboid' | 'sphere' | 'cylinder'

export interface SolidsConfig {
  count: number
  seed?: number
}

export interface SolidsBlock extends BaseBlock {
  type: 'solids'
  config: SolidsConfig
  kinds: SolidKind[]
  svg: string
  questions: { id: string; text: string; answer: string }[]
}

/* ---- 积木拼合 ---- */
export interface BlocksMatchConfig {
  mode: 'piles' | 'pieces'
  candidates: number
  seed?: number
}

export interface BlocksMatchBlock extends BaseBlock {
  type: 'blocks-match'
  config: BlocksMatchConfig
  targetSvg: string
  candidateSvgs: string[]
  labels: string[]
  answerIndexes: number[]
}

/* ---- 分层 ---- */
export interface BlocksLayersConfig {
  candidates: number
  seed?: number
}

export interface BlocksLayersBlock extends BaseBlock {
  type: 'blocks-layers'
  config: BlocksLayersConfig
  sourceSvg: string
  candidateSvgs: string[]
  answerIndexes: number[]
}

/* ---- 补积木 ---- */
export interface BlocksAddConfig {
  count: number
  seed?: number
}

export interface BlocksAddBlock extends BaseBlock {
  type: 'blocks-add'
  config: BlocksAddConfig
  targetSvg: string
  items: { id: string; partialSvg: string; need: number }[]
}

/* ---- 物体与积木连线 ---- */
export interface BlocksConnectConfig {
  count: number
  seed?: number
}

export interface BlocksConnectBlock extends BaseBlock {
  type: 'blocks-connect'
  config: BlocksConnectConfig
  topSvgs: string[]
  bottomSvgs: string[]
  answerMap: number[]
}

/* ---- 组合图形拆分 ---- */
export interface ComposeConfig {
  count: number
  seed?: number
}

export interface ComposeBlock extends BaseBlock {
  type: 'compose'
  config: ComposeConfig
  targetSvgs: string[]
  optionSvgs: string[]
  optionLabels: string[]
  answerIndexes: number[]
}

/* ---- 包装盒 ---- */
export interface PackagingConfig {
  count: number
  seed?: number
}

export interface PackagingBlock extends BaseBlock {
  type: 'packaging'
  config: PackagingConfig
  itemLabels: string[]
  itemSvgs: string[]
  boxSvgs: string[]
  boxLabels: string[]
  answerIndexes: number[]
}

/* ---- 找规律 ---- */
export interface PatternConfig {
  count: number
  seed?: number
}

export interface PatternItem {
  id: string
  sequenceSvg: string
  choiceSvgs: string[]
  answerIndex: number
  kind: 'solids' | 'blocks'
}

export interface PatternBlock extends BaseBlock {
  type: 'pattern'
  config: PatternConfig
  items: PatternItem[]
}

export type PaperBlock =
  | MentalBlock
  | TrainBlock
  | ConnectBlock
  | SolidsBlock
  | BlocksBlock
  | BlocksMatchBlock
  | BlocksLayersBlock
  | BlocksAddBlock
  | BlocksConnectBlock
  | ComposeBlock
  | PackagingBlock
  | PatternBlock
  | ShapesBlock
  | GraphicsBlock

export interface PaperDocument {
  version: 1
  meta: PaperMeta
  blocks: PaperBlock[]
  /** 可选大题分组；有则按「大题 + 小题」层级渲染 */
  sections?: PaperSection[]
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
    showPinyin: false,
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

/** 中文大题编号 */
export const CN_SECTION = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二']

export function sectionTitle(index: number, title: string, score?: number, stripExisting = true): string {
  let t = title
  if (stripExisting) {
    t = t.replace(/^[一二三四五六七八九十]+[、.．]\s*/, '')
  }
  const head = `${CN_SECTION[index] || String(index + 1)}、${t}`
  if (score != null && !/（\d+分）/.test(head)) return `${head}。（${score}分）`
  if (score != null) return head
  return `${head}`
}



export function stripSectionPrefix(title: string): string {
  return title
    .replace(/^[一二三四五六七八九十]+[、.．]\s*/, '')
    .replace(/（\d+分）\.?/g, '')
    .replace(/·/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function scoreSuffix(title: string, score?: number): string {
  if (score == null) return /[？?！!。．]$/.test(title) ? '' : '。'
  const punct = /[？?！!]$/.test(title) ? '' : '。'
  return `${punct}（${score}分）`
}

export function majorSectionTitle(index: number, title: string, score?: number): string {
  const t = stripSectionPrefix(title).replace(/[。．.]+$/g, '')
  const head = `${CN_SECTION[index] || String(index + 1)}、${t}`
  return `${head}${scoreSuffix(t, score)}`
}

export function subQuestionTitle(index: number, title: string, score?: number): string {
  const t = stripSectionPrefix(title).replace(/[。．.]+$/g, '')
  return `${index}. ${t}${scoreSuffix(t, score)}`
}

export function findSectionIndex(doc: PaperDocument, blockId: string): number {
  if (!doc.sections?.length) return -1
  return doc.sections.findIndex((s) => s.blockIds.includes(blockId))
}

export const FONT_CSS: Record<FontFamily, string> = {
  宋体: '"SimSun", "Songti SC", "Noto Serif CJK SC", serif',
  楷体: '"KaiTi", "STKaiti", "Kaiti SC", "Noto Serif CJK SC", serif',
  黑体: '"SimHei", "Heiti SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
  微软雅黑: '"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif',
}
