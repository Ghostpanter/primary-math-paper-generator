import { describe, expect, it } from 'vitest'
import {
  toRubyPairs,
  toRubyHtml,
  toWordPinyinLines,
  parseRangeInput,
  formatRangeInput,
  titleAnnotatableRanges,
  intersectRanges,
} from '../src/utils/pinyin'
import {
  effectivePinyinTargets,
  pinyinKindEnabled,
  annotateHtml,
  annotateWordLines,
  fieldRangeKey,
  resolveAnnotateOptions,
  DEFAULT_PINYIN_TARGETS,
} from '../src/utils/pinyin-scope'
import { createDefaultMeta, majorSectionTitle } from '../src/types/paper'

describe('pinyin ranges', () => {
  it('annotates only selected codepoint ranges', () => {
    const pairs = toRubyPairs('看图列式', { ranges: [{ start: 0, end: 2 }] })
    expect(pairs.map((p) => [p.char, p.skip, !!p.py])).toEqual([
      ['看', false, true],
      ['图', false, true],
      ['列', true, false],
      ['式', true, false],
    ])
    const html = toRubyHtml('看图列式', { ranges: [{ start: 0, end: 2 }] })
    expect(html).toContain('<ruby>看')
    expect(html).toContain('<ruby>图')
    expect(html).not.toContain('<ruby>列')
  })

  it('empty ranges annotate nothing', () => {
    const pairs = toRubyPairs('算一算', { ranges: [] })
    expect(pairs.every((p) => p.skip)).toBe(true)
  })

  it('skips major section numbers like 一、', () => {
    const title = majorSectionTitle(0, '算一算', 10)
    expect(title.startsWith('一、')).toBe(true)
    const pairs = toRubyPairs(title, { skipSectionNumber: 'major' })
    const yi = pairs.find((p) => p.char === '一' && pairs.indexOf(p) === 0)
    // 开头的「一」来自编号，应 skip
    expect(pairs[0].char).toBe('一')
    expect(pairs[0].skip).toBe(true)
    expect(pairs.some((p) => p.char === '算' && !p.skip)).toBe(true)
    // 「分」在「（10分）」后缀里也不标
    const fen = [...pairs].reverse().find((p) => p.char === '分')
    expect(fen?.skip).toBe(true)
  })

  it('parses and formats range input', () => {
    expect(parseRangeInput('0-2,4')).toEqual([
      { start: 0, end: 2 },
      { start: 4, end: 5 },
    ])
    expect(formatRangeInput([{ start: 0, end: 2 }, { start: 4, end: 5 }])).toBe('0-2,4')
  })

  it('intersects auto title ranges with user ranges', () => {
    const title = '一、连一连。（8分）'
    const auto = titleAnnotatableRanges(title, 'major')
    const user = [{ start: 0, end: 5 }]
    const hit = intersectRanges(auto, user)
    expect(hit.length).toBe(1)
    expect(hit[0].start).toBeGreaterThan(0) // 跳过「一、」
  })
})

describe('pinyin targets on paper meta', () => {
  it('defaults to majorTitle only when showPinyin on and targets unset', () => {
    const meta = createDefaultMeta()
    expect(meta.showPinyin).toBe(false)
    expect(effectivePinyinTargets(meta)).toEqual([])
    meta.showPinyin = true
    expect(effectivePinyinTargets(meta)).toEqual(DEFAULT_PINYIN_TARGETS)
    expect(pinyinKindEnabled(meta, 'majorTitle')).toBe(true)
    expect(pinyinKindEnabled(meta, 'stem')).toBe(false)
  })

  it('supports all and multi targets', () => {
    const meta = createDefaultMeta()
    meta.showPinyin = true
    meta.pinyinTargets = ['stem', 'questionText']
    expect(pinyinKindEnabled(meta, 'stem')).toBe(true)
    expect(pinyinKindEnabled(meta, 'majorTitle')).toBe(false)
    meta.pinyinTargets = ['all']
    expect(pinyinKindEnabled(meta, 'chrome')).toBe(true)
    expect(pinyinKindEnabled(meta, 'paperTitle')).toBe(true)
  })

  it('field ranges override: empty disables; non-empty annotates that span', () => {
    const meta = createDefaultMeta()
    meta.showPinyin = true
    meta.pinyinTargets = ['stem']
    const key = fieldRangeKey('block', 'b1', 'stem')
    meta.pinyinFieldRanges = { [key]: [] }
    expect(resolveAnnotateOptions(meta, 'stem', key).annotate).toBe(false)

    meta.pinyinFieldRanges = { [key]: [{ start: 1, end: 3 }] }
    const r = annotateHtml('看图列式计算', meta, 'stem', key)
    expect(r.annotated).toBe(true)
    expect(r.html).toContain('<ruby>图')
    expect(r.html).toContain('<ruby>列')
    expect(r.html).not.toContain('<ruby>看')
  })

  it('word lines respect targets and skip section numbers', () => {
    const meta = createDefaultMeta()
    meta.showPinyin = true
    meta.pinyinTargets = ['majorTitle']
    const title = majorSectionTitle(0, '连一连', 5)
    const lines = annotateWordLines(title, meta, 'majorTitle', undefined, 'major')
    expect(lines.annotated).toBe(true)
    expect(lines.charLine).toBe(title)
    const pairs = toRubyPairs(title, { skipSectionNumber: 'major' })
    expect(pairs[0].char).toBe('一')
    expect(pairs[0].skip).toBe(true)
    expect(pairs.some((p) => p.char === '连' && !p.skip)).toBe(true)
  })

  it('persists targets and field ranges on meta JSON', () => {
    const meta = createDefaultMeta()
    meta.showPinyin = true
    meta.pinyinTargets = ['majorTitle', 'stem', 'chrome']
    meta.pinyinFieldRanges = {
      'block.abc.stem': [{ start: 0, end: 2 }],
    }
    const round = JSON.parse(JSON.stringify(meta))
    expect(round.pinyinTargets).toEqual(['majorTitle', 'stem', 'chrome'])
    expect(round.pinyinFieldRanges['block.abc.stem'][0]).toEqual({ start: 0, end: 2 })
  })
})
