/**
 * 拼音标注范围：类别开关 + 字段级码位区间，持久化在 PaperMeta。
 */
import type { PaperMeta, PinyinTarget, PinyinCharRange } from '../types/paper'
import { toRubyHtml, toWordPinyinLines, type RubyOptions } from './pinyin'

export const PINYIN_TARGET_OPTIONS: { id: PinyinTarget; label: string }[] = [
  { id: 'majorTitle', label: '大题标题' },
  { id: 'subTitle', label: '小题标题' },
  { id: 'stem', label: '题干/说明' },
  { id: 'paperTitle', label: '试卷标题' },
  { id: 'chrome', label: '页眉页脚' },
  { id: 'questionText', label: '题目正文' },
  { id: 'all', label: '全部文字' },
]

/** 开启拼音但未配置 targets 时，保持旧行为：只标大题标题 */
export const DEFAULT_PINYIN_TARGETS: PinyinTarget[] = ['majorTitle']

const KIND_TARGETS: Exclude<PinyinTarget, 'all'>[] = [
  'paperTitle',
  'majorTitle',
  'subTitle',
  'stem',
  'chrome',
  'questionText',
]

export function effectivePinyinTargets(meta: PaperMeta): PinyinTarget[] {
  if (!meta.showPinyin) return []
  if (meta.pinyinTargets?.includes('all')) return ['all', ...KIND_TARGETS]
  if (meta.pinyinTargets && meta.pinyinTargets.length > 0) return [...meta.pinyinTargets]
  return [...DEFAULT_PINYIN_TARGETS]
}

export function pinyinKindEnabled(
  meta: PaperMeta,
  kind: Exclude<PinyinTarget, 'all'>,
): boolean {
  if (!meta.showPinyin) return false
  const t = effectivePinyinTargets(meta)
  return t.includes('all') || t.includes(kind)
}

export function fieldRangeKey(
  ...parts: Array<string | number | null | undefined>
): string {
  return parts.filter((p) => p != null && p !== '').join('.')
}

export function getFieldRanges(
  meta: PaperMeta,
  key: string | undefined,
): PinyinCharRange[] | undefined {
  if (!key || !meta.pinyinFieldRanges) return undefined
  if (!Object.prototype.hasOwnProperty.call(meta.pinyinFieldRanges, key)) return undefined
  return meta.pinyinFieldRanges[key] || []
}

export function setFieldRanges(
  meta: PaperMeta,
  key: string,
  ranges: PinyinCharRange[] | undefined,
): void {
  if (!meta.pinyinFieldRanges) meta.pinyinFieldRanges = {}
  if (ranges === undefined) {
    delete meta.pinyinFieldRanges[key]
    if (Object.keys(meta.pinyinFieldRanges).length === 0) delete meta.pinyinFieldRanges
    return
  }
  meta.pinyinFieldRanges[key] = ranges
}

/**
 * 是否应对该字段出拼音，以及用什么 ranges/skip。
 * - 字段在 pinyinFieldRanges 中：空数组=强制不标；非空=只标这些区间
 * - 否则：类别开启则整段（可带 skipSectionNumber）
 */
export function resolveAnnotateOptions(
  meta: PaperMeta,
  kind: Exclude<PinyinTarget, 'all'>,
  fieldKey?: string,
  skipSectionNumber: RubyOptions['skipSectionNumber'] = false,
): { annotate: boolean; options: RubyOptions } {
  const fieldRanges = getFieldRanges(meta, fieldKey)
  if (fieldRanges !== undefined) {
    if (fieldRanges.length === 0) return { annotate: false, options: {} }
    return {
      annotate: true,
      options: {
        ranges: fieldRanges,
        skipSectionNumber: skipSectionNumber || false,
      },
    }
  }
  if (!pinyinKindEnabled(meta, kind)) return { annotate: false, options: {} }
  return {
    annotate: true,
    options: { skipSectionNumber: skipSectionNumber || false },
  }
}

/** 需要拼音时返回 ruby HTML，否则返回转义后的纯文本 HTML */
export function annotateHtml(
  text: string,
  meta: PaperMeta,
  kind: Exclude<PinyinTarget, 'all'>,
  fieldKey?: string,
  skipSectionNumber: RubyOptions['skipSectionNumber'] = false,
): { html: string; annotated: boolean } {
  const { annotate, options } = resolveAnnotateOptions(meta, kind, fieldKey, skipSectionNumber)
  if (!annotate) {
    return { html: escapeHtml(text), annotated: false }
  }
  return { html: toRubyHtml(text, options), annotated: true }
}

export function annotateWordLines(
  text: string,
  meta: PaperMeta,
  kind: Exclude<PinyinTarget, 'all'>,
  fieldKey?: string,
  skipSectionNumber: RubyOptions['skipSectionNumber'] = false,
): { pinyinLine: string; charLine: string; annotated: boolean } {
  const { annotate, options } = resolveAnnotateOptions(meta, kind, fieldKey, skipSectionNumber)
  if (!annotate) {
    return { pinyinLine: '', charLine: text, annotated: false }
  }
  const lines = toWordPinyinLines(text, options)
  return { ...lines, annotated: true }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
