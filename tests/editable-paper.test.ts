import { describe, expect, it } from 'vitest'
import { createDefaultChrome, ensureChrome, createDefaultMeta } from '../src/types/paper'
import { resolveChromeText, headerForPage, footerForPage } from '../src/utils/chrome'
import { createCustomBlock, createCustomItem } from '../src/generators/custom'
import { builtinTemplates, instantiateTemplate, TEMPLATE_GROUPS, templatesByGroup } from '../src/utils/templates'
import { imageDataToLineSvg, IMAGE_TRACER_LICENSE } from '../src/utils/image-to-svg'
import { collectPaperAnswers } from '../src/utils/answers'
import { estimateBlockHeightMm } from '../src/utils/pagination'
import { buildReferenceSamplePaper } from '../src/generators/sample-paper'

describe('chrome headers/footers', () => {
  it('resolves placeholders', () => {
    const meta = createDefaultMeta()
    meta.title = '测试卷'
    meta.school = '实验小学'
    meta.chrome = createDefaultChrome()
    meta.chrome.continuePrefix = '（续）'
    const text = resolveChromeText('{{continue}}{{title}} P{{page}}/{{pages}} {{school}}', meta, {
      page: 2,
      pages: 3,
      isFirst: false,
    })
    expect(text).toBe('（续）测试卷 P2/3 实验小学')
  })

  it('uses different templates for first vs continue', () => {
    const meta = createDefaultMeta()
    meta.title = '一年级卷'
    meta.chrome = createDefaultChrome()
    meta.chrome.continuePrefix = ''
    meta.chrome.continueHeader.center = '{{title}}'
    const h0 = headerForPage(meta, { page: 1, pages: 2, isFirst: true })
    const h1 = headerForPage(meta, { page: 2, pages: 2, isFirst: false })
    expect(h0.center).toContain('一年级卷')
    expect(h1.center).toBe('一年级卷')
    expect(h1.center.includes('续')).toBe(false)
    const f = footerForPage(meta, { page: 2, pages: 2, isFirst: false })
    expect(f.center).toBe('2')
  })

  it('ensureChrome fills defaults', () => {
    const c = ensureChrome({ ...createDefaultMeta(), chrome: undefined })
    expect(c.firstHeader.center).toBe('{{title}}')
    expect(c.showMetaRow).toBe(true)
  })
})

describe('custom questions', () => {
  it('creates editable custom block', () => {
    const b = createCustomBlock({
      title: '看图列式',
      stem: '根据图意列式计算',
      items: [createCustomItem({ stem: '一共有多少个？', options: ['3', '4', '5'], answer: '4' })],
    })
    expect(b.type).toBe('custom')
    expect(b.items[0].options).toEqual(['3', '4', '5'])
    expect(estimateBlockHeightMm(b)).toBeGreaterThan(20)
    const answers = collectPaperAnswers({ version: 1, meta: createDefaultMeta(), blocks: [b] })
    expect(answers[0].answers.join('')).toContain('4')
  })
})

describe('image to svg tracer', () => {
  it('uses Unlicense imagetracerjs', () => {
    expect(IMAGE_TRACER_LICENSE.toLowerCase()).toContain('unlicense')
  })

  it('traces a simple black square ImageData to svg', () => {
    const w = 32
    const h = 32
    const data = new Uint8ClampedArray(w * h * 4)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4
        const ink = x > 8 && x < 24 && y > 8 && y < 24
        data[i] = data[i + 1] = data[i + 2] = ink ? 0 : 255
        data[i + 3] = 255
      }
    }
    const svg = imageDataToLineSvg({ width: w, height: h, data })
    expect(svg).toContain('<svg')
    expect(svg.length).toBeGreaterThan(50)
  })
})

describe('course content template groups', () => {
  it('covers all required groups', () => {
    expect(TEMPLATE_GROUPS).toEqual(['计算', '图形与几何', '观察物体/积木', '找规律', '综合卷'])
    const grouped = templatesByGroup()
    for (const g of TEMPLATE_GROUPS) {
      expect(grouped[g].length).toBeGreaterThan(0)
    }
    const ids = builtinTemplates().map((t) => t.id)
    expect(ids).toContain('builtin-calc')
    expect(ids).toContain('builtin-geometry')
    expect(ids).toContain('builtin-blocks-obs')
    expect(ids).toContain('builtin-pattern')
    expect(ids).toContain('builtin-grade1-ref')
  })

  it('instantiates each group model', () => {
    for (const tpl of builtinTemplates()) {
      const doc = instantiateTemplate(tpl, 42)
      expect(doc.blocks.length).toBeGreaterThan(0)
      expect(doc.meta.chrome || ensureChrome(doc.meta)).toBeTruthy()
    }
  })
})

describe('reference paper still builds', () => {
  it('has sections and editable fields', () => {
    const doc = buildReferenceSamplePaper(1)
    expect(doc.sections?.length).toBeGreaterThan(0)
    expect(doc.blocks.every((b) => typeof b.title === 'string')).toBe(true)
  })
})
