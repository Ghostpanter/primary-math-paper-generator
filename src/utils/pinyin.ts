/**
 * 带声调的逐字拼音（pinyin-pro，保留变调/轻声）。
 * 支持按码位区间只标注局部文字；可用于标题 <ruby> 与 Word 两行模拟。
 */
import { pinyin } from 'pinyin-pro'

export interface RubyPair {
  char: string
  py: string
  /** 标点/空白/数字等非汉字，或区间外：不标拼音 */
  skip: boolean
}

/** 码位区间 [start, end)，按 Unicode 码位（[...text]）下标 */
export interface PinyinCharRange {
  start: number
  end: number
}

export interface RubyOptions {
  /** 只标注这些区间内的汉字；undefined=整段；[]=全部不标 */
  ranges?: PinyinCharRange[]
  /**
   * 自动跳过大题编号「一、」或小题编号「1. 」以及末尾「（N分）」不标拼音。
   * 与 ranges 同时存在时：先算自动可标区间，再与 ranges 求交。
   */
  skipSectionNumber?: 'major' | 'sub' | false
}

const HAN = /[\u4e00-\u9fff]/

function clampRange(r: PinyinCharRange, len: number): PinyinCharRange | null {
  const start = Math.max(0, Math.min(len, Math.floor(r.start)))
  const end = Math.max(0, Math.min(len, Math.floor(r.end)))
  if (end <= start) return null
  return { start, end }
}

/** 大题/小题标题中默认应标注的码位区间（去掉编号与分值后缀） */
export function titleAnnotatableRanges(
  text: string,
  style: 'major' | 'sub' | false = false,
): PinyinCharRange[] {
  const chars = [...text]
  let start = 0
  let end = chars.length
  if (style === 'major') {
    const m = text.match(/^[一二三四五六七八九十]+[、.．]/)
    if (m) start = [...m[0]].length
  } else if (style === 'sub') {
    const m = text.match(/^\d+[.．、]\s*/)
    if (m) start = [...m[0]].length
  }
  const score = text.match(/（\d+分）[。.．]?$/)
  if (score) end -= [...score[0]].length
  // 去掉标题末尾单独的句号
  while (end > start && /[。．.]/.test(chars[end - 1] || '')) end--
  if (start >= end) return []
  return [{ start, end }]
}

/** 区间求交；任一侧为空数组则结果为空 */
export function intersectRanges(
  a: PinyinCharRange[],
  b: PinyinCharRange[],
): PinyinCharRange[] {
  const out: PinyinCharRange[] = []
  for (const ra of a) {
    for (const rb of b) {
      const start = Math.max(ra.start, rb.start)
      const end = Math.min(ra.end, rb.end)
      if (end > start) out.push({ start, end })
    }
  }
  return out
}

function resolveRanges(text: string, options?: RubyOptions): PinyinCharRange[] | undefined {
  const len = [...text].length
  const skip = options?.skipSectionNumber
  const auto = skip ? titleAnnotatableRanges(text, skip) : undefined
  const user = options?.ranges

  if (user !== undefined) {
    const normalized = user
      .map((r) => clampRange(r, len))
      .filter((r): r is PinyinCharRange => !!r)
    if (auto) return intersectRanges(auto, normalized)
    return normalized
  }
  if (auto) return auto
  return undefined // 整段
}

function indexAllowed(i: number, ranges: PinyinCharRange[] | undefined): boolean {
  if (ranges === undefined) return true
  return ranges.some((r) => i >= r.start && i < r.end)
}

/** 从文本生成逐字拼音对 */
export function toRubyPairs(text: string, options?: RubyOptions): RubyPair[] {
  const chars = [...text]
  const ranges = resolveRanges(text, options)
  const annotateIdx: number[] = []
  chars.forEach((c, i) => {
    if (HAN.test(c) && indexAllowed(i, ranges)) annotateIdx.push(i)
  })
  const hans = annotateIdx.map((i) => chars[i])
  const pys =
    hans.length > 0
      ? (pinyin(hans.join(''), { type: 'array', toneType: 'symbol' }) as string[])
      : []
  let hi = 0
  return chars.map((char, i) => {
    if (!HAN.test(char) || !indexAllowed(i, ranges)) return { char, py: '', skip: true }
    const py = pys[hi] ?? pinyin(char, { toneType: 'symbol' })
    hi++
    return { char, py: String(py), skip: false }
  })
}

/** HTML <ruby> 字符串（可直接 v-html） */
export function toRubyHtml(text: string, options?: RubyOptions): string {
  const pairs = toRubyPairs(text, options)
  const inner = pairs
    .map((p) => {
      if (p.skip) return escapeHtml(p.char)
      return `<ruby>${escapeHtml(p.char)}<rt>${escapeHtml(p.py)}</rt></ruby>`
    })
    .join('')
  return `<span class="ruby-title">${inner}</span>`
}

/** Word 两行模拟：上行拼音、下行汉字；未标注的位置上行用空格或原字符占位 */
export function toWordPinyinLines(
  text: string,
  options?: RubyOptions,
): { pinyinLine: string; charLine: string } {
  const pairs = toRubyPairs(text, options)
  const pinyinLine = pairs
    .map((p) => {
      if (p.skip) {
        // 非汉字保留原字符；汉字但未标则用全角空格占位，避免挤在一起
        return HAN.test(p.char) ? '　' : p.char
      }
      return p.py || ' '
    })
    .join(' ')
  const charLine = pairs.map((p) => p.char).join('')
  return { pinyinLine, charLine }
}

/** 纯拼音串（空格分隔），兼容旧字段 */
export function toPinyinString(text: string, options?: RubyOptions): string {
  return toRubyPairs(text, options)
    .filter((p) => !p.skip)
    .map((p) => p.py)
    .join(' ')
}

/** 解析 UI 输入的区间串，如 "0-3,5-7" 或 "0,1,2"（单码位） */
export function parseRangeInput(raw: string, textLen?: number): PinyinCharRange[] {
  const s = raw.trim()
  if (!s) return []
  const out: PinyinCharRange[] = []
  for (const part of s.split(/[,，;\s]+/)) {
    if (!part) continue
    const m = part.match(/^(\d+)\s*[-~～到至]\s*(\d+)$/)
    if (m) {
      let start = Number(m[1])
      let end = Number(m[2])
      // 允许用户写闭区间 0-2 表示前 3 字：若 end>start 且像闭区间，约定 end 为开区间；
      // 若用户写 0-3 且习惯闭区间，我们约定输入为 [start, end) 半开；同时兼容 "0-3" 表示 3 个字时用户常写长度。
      // 产品约定：输入为码位半开区间 [start, end)。
      if (end < start) [start, end] = [end, start]
      out.push({ start, end })
      continue
    }
    const one = part.match(/^(\d+)$/)
    if (one) {
      const i = Number(one[1])
      out.push({ start: i, end: i + 1 })
    }
  }
  if (textLen != null) {
    return out
      .map((r) => clampRange(r, textLen))
      .filter((r): r is PinyinCharRange => !!r)
  }
  return out
}

export function formatRangeInput(ranges: PinyinCharRange[] | undefined): string {
  if (!ranges?.length) return ''
  return ranges.map((r) => (r.end === r.start + 1 ? String(r.start) : `${r.start}-${r.end}`)).join(',')
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
