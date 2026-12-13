/** 试卷与题型核心数据模型 */

/** 字体名：可为系统字体列表中的任意名称；内置几个常用中文字体作为回退 */
export type FontFamily = string
export type Operator = '+' | '-' | '×' | '÷'

/** 口算题展示/生成模式 */
export type MentalMode = 'fill' | 'unknown' | 'compare' | 'vertical'

/** 页眉/页脚一行：左中右，支持占位符 {{title}} {{page}} {{pages}} {{school}} {{class}} {{name}} {{date}} {{score}} {{continue}} */
export interface ChromeLine {
  left: string
  center: string
  right: string
}

/** 首页与续页的页眉页脚 */
export interface PaperChrome {
  firstHeader: ChromeLine
  continueHeader: ChromeLine
  firstFooter: ChromeLine
  continueFooter: ChromeLine
  /** 首页是否显示学校/班级/姓名/日期/满分信息行 */
  showMetaRow: boolean
  /** 续页前缀，默认「（续）」；置空即关闭 */
  continuePrefix: string
}

export interface BlockLayout {
  /** 每行题数/列数 */
  columns?: number
  /** 图形缩放，1 为默认 */
  figureScale?: number
  /** 间距 mm 量级的相对值，用于 CSS gap */
  gapMm?: number
  align?: 'left' | 'center' | 'right'
  optionLayout?: 'row' | 'column' | 'grid2'
  /** 小题是否显示 1. 2. 编号；口算参考卷常为 false */
  showItemNumbers?: boolean
  /** 选择题选项标记：letter=A/B/C；box=选项后加□（参考一年级卷） */
  optionMark?: 'letter' | 'box'
}

/** 拼音标注目标类别 */
export type PinyinTarget =
  | 'paperTitle'
  | 'majorTitle'
  | 'subTitle'
  | 'stem'
  | 'chrome'
  | 'questionText'
  | 'all'

/** 码位区间 [start, end)，与 utils/pinyin 一致 */
export interface PinyinCharRange {
  start: number
  end: number
}

export interface PaperMeta {

  title: string
  school: string
  className: string
  studentName: string
  date: string
  totalScore: string
  fontFamily: FontFamily
  fontSize: number
  /** 是否显示拼音；默认关闭。具体标哪些文字由 pinyinTargets / pinyinFieldRanges 决定 */
  showPinyin?: boolean
  /**
   * 开启拼音后要标注的文字类别。
   * 未设置时默认只标大题标题（兼容旧行为）。含 'all' 时标全部类别。
   */
  pinyinTargets?: PinyinTarget[]
  /**
   * 字段级码位区间覆盖。键示例：
   * meta.title / chrome.continueHeader.center /
   * section.<id>.title / block.<id>.title / block.<id>.stem /
   * block.<id>.item.<itemId>.stem|text|prompt / block.<id>.question.<qid>.text
   * 值为空数组表示该字段强制不标；有区间则只标这些码位。
   */
  pinyinFieldRanges?: Record<string, PinyinCharRange[]>
  /** 教师卷：行内显示答案，并附答案页 */
  teacherEdition?: boolean
  /** 单独附答案页（学生卷也可开） */
  showAnswerPage?: boolean
  /** 页眉页脚定制 */
  chrome?: PaperChrome
  /**
   * 画布排版：预览以绝对定位文本框为主。
   * 打开年级卷后会自动把标题/题干/题目/选项/图等提升为文本框。
   */
  canvasLayout?: boolean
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
  | 'custom'

export interface BaseBlock {
  id: string
  type: BlockType
  title: string
  /** 标题上方拼音（可选） */
  pinyin?: string
  score?: number
  /** 题干说明（可编辑，显示在标题下） */
  stem?: string
  /** 布局：列数、图大小、间距、对齐、选项排列 */
  layout?: BlockLayout
  /**
   * 非自定义题型中单张图的显示宽度（px），键由 utils/figure-size 的 blockFigureEntries 给出。
   * 自定义题用 item/part 上的 figureWidthPx。
   */
  figureWidths?: Record<string, number>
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
  /** fill=填得数；unknown=求未知数；compare=比大小；vertical=竖式 */
  mode?: MentalMode
  /** 未知数位置：left / right / result（unknown 模式） */
  blank?: 'left' | 'right' | 'result'
  /** 比大小中间符号答案：> < = */
  compareAnswer?: '>' | '<' | '='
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
  /** 题目模式；默认 fill */
  mode?: MentalMode
  /** 去重（按 text） */
  dedupe?: boolean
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

/* ---- 自定义题目 ---- */
export interface CustomPart {
  id: string
  kind: 'text' | 'image' | 'svg' | 'blank'
  text?: string
  /** SVG 标记或经过矢量化的 SVG */
  svg?: string
  /** 原始图片 data URL（可选保留） */
  imageDataUrl?: string
  /** 单张图显示宽度（px），覆盖整题 figureScale */
  figureWidthPx?: number
}

export interface CustomItem {
  id: string
  stem: string
  options?: string[]
  answer?: string
  parts?: CustomPart[]
  /** 主图 SVG（手绘/矢量化结果） */
  svg?: string
  /** 原始光栅图 data URL；默认插入图片时保留，矢量化后也可保留以便还原 */
  imageDataUrl?: string
  /** 当前展示是否使用矢量化 SVG；false/缺省且有 imageDataUrl 时显示原图 */
  preferVector?: boolean
  /** 单张主图显示宽度（px），覆盖整题 figureScale */
  figureWidthPx?: number
}

export interface CustomBlock extends BaseBlock {
  type: 'custom'
  /** 大题说明 */
  stem: string
  items: CustomItem[]
  answer?: string
  layout: BlockLayout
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
  | CustomBlock

/** 画布自由文本框（Word 文本框式：可拖动、缩放、编辑） */
export type CanvasBoxKind = 'text' | 'image' | 'svg' | 'blank'

export interface CanvasBoxStyle {
  fontSize?: number
  fontFamily?: string
  fontWeight?: string | number
  textAlign?: 'left' | 'center' | 'right'
  color?: string
  /** 编辑时是否显示边框；导出/打印默认不显示 */
  showBorder?: boolean
  background?: string
  lineHeight?: number
}

export interface CanvasTextBox {
  id: string
  kind: CanvasBoxKind
  /** 文本内容（text/blank）；图片/矢量可附说明文字 */
  content: string
  /** 相对页面内容区左上角的位置与尺寸（px，预览 96dpi） */
  x: number
  y: number
  width: number
  height: number
  pageIndex: number
  style?: CanvasBoxStyle
  svg?: string
  imageDataUrl?: string
  /** 所属组合；同组一起移动/保存为片段模板 */
  groupId?: string | null
  zIndex?: number
  /** 对应试卷元素的引用（可选）；自由框可无 */
  sourceRef?: string
  /** 用户已拖动/缩放过：重新测量时不再覆盖位置尺寸 */
  userPlaced?: boolean
  /** 由试卷流式元素提升而来 */
  fromFlow?: boolean
}

export interface CanvasGroup {
  id: string
  name?: string
  boxIds: string[]
}

export interface PaperDocument {
  version: 1
  meta: PaperMeta
  blocks: PaperBlock[]
  /** 可选大题分组；有则按「大题 + 小题」层级渲染 */
  sections?: PaperSection[]
  /**
   * 自由定位文本框层。与 blocks 并存：
   * - 年级卷等仍用 blocks 文档流，保证可打开可编辑
   * - 用户自行设计/从空白画布添加的元素写入 canvasBoxes
   */
  canvasBoxes?: CanvasTextBox[]
  canvasGroups?: CanvasGroup[]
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
    teacherEdition: false,
    showAnswerPage: false,
    chrome: createDefaultChrome(),
  }
}

export function createDefaultChrome(): PaperChrome {
  return {
    firstHeader: { left: '', center: '{{title}}', right: '' },
    continueHeader: { left: '', center: '{{continue}}{{title}}', right: '' },
    firstFooter: { left: '', center: '{{page}}', right: '' },
    continueFooter: { left: '', center: '{{page}}', right: '' },
    showMetaRow: true,
    continuePrefix: '（续）',
  }
}

export function ensureChrome(meta: PaperMeta): PaperChrome {
  return meta.chrome ? { ...createDefaultChrome(), ...meta.chrome,
    firstHeader: { ...createDefaultChrome().firstHeader, ...(meta.chrome.firstHeader || {}) },
    continueHeader: { ...createDefaultChrome().continueHeader, ...(meta.chrome.continueHeader || {}) },
    firstFooter: { ...createDefaultChrome().firstFooter, ...(meta.chrome.firstFooter || {}) },
    continueFooter: { ...createDefaultChrome().continueFooter, ...(meta.chrome.continueFooter || {}) },
  } : createDefaultChrome()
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

export const FALLBACK_FONTS: string[] = ['宋体', '楷体', '黑体', '微软雅黑']

export const FONT_CSS_PRESETS: Record<string, string> = {
  宋体: '"SimSun", "Songti SC", "Noto Serif CJK SC", serif',
  楷体: '"KaiTi", "STKaiti", "Kaiti SC", "Noto Serif CJK SC", serif',
  黑体: '"SimHei", "Heiti SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
  微软雅黑: '"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif',
}

/** 兼容旧代码：按名称取 CSS，未知字体则直接引用字体名 */
export const FONT_CSS: Record<string, string> = new Proxy(FONT_CSS_PRESETS, {
  get(target, prop: string) {
    if (prop in target) return target[prop]
    const quoted = prop.includes(' ') ? `"${prop}"` : prop
    return `${quoted}, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`
  },
}) as Record<string, string>

export function fontCssFor(name: string): string {
  return FONT_CSS_PRESETS[name] || `"${name.replace(/"/g, '')}", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`
}
