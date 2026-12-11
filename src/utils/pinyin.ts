/**
 * 带声调的逐字拼音（pinyin-pro，保留变调/轻声）。
 * 用于大题标题 <ruby> 与 Word 两行模拟。
 */
import { pinyin } from 'pinyin-pro'

export interface RubyPair {
  char: string
  py: string
  /** 标点/空白/数字等非汉字：不标拼音 */
  skip: boolean
}

const HAN = /[\u4e00-\u9fff]/

/** 从纯汉字标题文本生成逐字拼音对（忽略编号与分值后缀由调用方剥离） */
export function toRubyPairs(text: string): RubyPair[] {
  const chars = [...text]
  const hans = chars.filter((c) => HAN.test(c))
  const pys =
    hans.length > 0
      ? (pinyin(hans.join(''), { type: 'array', toneType: 'symbol' }) as string[])
      : []
  let hi = 0
  return chars.map((char) => {
    if (!HAN.test(char)) return { char, py: '', skip: true }
    const py = pys[hi] ?? pinyin(char, { toneType: 'symbol' })
    hi++
    return { char, py: String(py), skip: false }
  })
}

/** HTML <ruby> 字符串（可直接 v-html） */
export function toRubyHtml(text: string): string {
  const pairs = toRubyPairs(text)
  const inner = pairs
    .map((p) => {
      if (p.skip) return escapeHtml(p.char)
      return `<ruby>${escapeHtml(p.char)}<rt>${escapeHtml(p.py)}</rt></ruby>`
    })
    .join('')
  return `<span class="ruby-title">${inner}</span>`
}

/** Word 两行模拟：上行拼音、下行汉字 */
export function toWordPinyinLines(text: string): { pinyinLine: string; charLine: string } {
  const pairs = toRubyPairs(text)
  const pinyinLine = pairs.map((p) => (p.skip ? p.char : p.py || ' ')).join(' ')
  const charLine = pairs.map((p) => p.char).join('')
  return { pinyinLine, charLine }
}

/** 纯拼音串（空格分隔），兼容旧字段 */
export function toPinyinString(text: string): string {
  return toRubyPairs(text)
    .filter((p) => !p.skip)
    .map((p) => p.py)
    .join(' ')
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
