import { describe, expect, it } from 'vitest'
import { GRADE_CATALOG, findSemester } from '../src/utils/grade-catalog'
import {
  buildGrade1LowerFinal,
  buildFinalPaper,
  buildUnitPaper,
  describeSemesterPaper,
} from '../src/generators/grade-papers'
import {
  builtinTemplates,
  instantiateTemplate,
  gradeTreeTemplates,
  templatesByGroup,
  TEMPLATE_GROUPS,
} from '../src/utils/templates'
import { majorSectionTitle } from '../src/types/paper'
import { displayFigureHtml, rasterFigureHtml } from '../src/utils/image-insert'

describe('grade catalog', () => {
  it('has 6 grades and 12 semesters', () => {
    expect(GRADE_CATALOG).toHaveLength(6)
    expect(GRADE_CATALOG.flatMap((g) => g.semesters)).toHaveLength(12)
  })

  it('removes 综合实践 but keeps 厘米和米 / 克千克吨', () => {
    const g2u = findSemester(2, '上册')!
    const names = g2u.units.map((u) => u.name).join('；')
    expect(names).toContain('厘米和米')
    expect(names).not.toContain('校园小导游')
    expect(names).not.toContain('身体上的尺子')
    const g2x = findSemester(2, '下册')!
    expect(g2x.units.map((u) => u.name).join('')).not.toContain('时间在哪里')
    const g3u = findSemester(3, '上册')!
    expect(g3u.units.map((u) => u.name).join('；')).toContain('认识克、千克、吨')
    expect(g3u.units.map((u) => u.name).join('')).not.toContain('曹冲')
  })
})

describe('grade1 lower final matches reference image sections', () => {
  it('uses the three named majors from 期末练习（一） plus 解决问题', () => {
    const doc = buildGrade1LowerFinal(42)
    expect(doc.meta.title).toBe('小学数学一年级下册期末练习（一）')
    expect(doc.sections?.map((s) => s.title)).toEqual([
      '看清算式，细心计算',
      '认真读题，准确填写',
      '认真辨析，慎重选择',
    ])
    expect(doc.sections?.[0].score).toBe(20)
    expect(doc.sections?.[1].score).toBe(41)
    expect(doc.sections?.[2].score).toBe(8)
    const mental = doc.blocks.find((b) => b.type === 'mental' && b.title.includes('直接写出得数'))
    expect(mental?.type).toBe('mental')
    if (mental?.type === 'mental') {
      expect(mental.config.columns).toBe(5)
      expect(mental.layout?.showItemNumbers).toBe(false)
      expect(mental.items.length).toBe(20)
    }
    const withFig = doc.blocks.filter((b) => b.type === 'custom' && b.items.some((it) => !!it.svg))
    expect(withFig.length).toBeGreaterThanOrEqual(4)
    const choice = doc.blocks.find((b) => b.type === 'custom' && b.stem?.includes('□'))
    expect(choice?.type).toBe('custom')
    if (choice?.type === 'custom') {
      expect(choice.layout.optionMark).toBe('box')
      expect(choice.items[0].options?.length).toBeGreaterThan(0)
    }
    expect(doc.meta.chrome?.firstHeader.center).toBe('')
    expect(majorSectionTitle(0, doc.sections![0].title, doc.sections![0].score)).toContain('一、看清算式')
  })
})

describe('all semester finals instantiate', () => {
  it('builds 12 finals and unit papers', () => {
    for (const g of GRADE_CATALOG) {
      for (const sem of g.semesters) {
        const doc = buildFinalPaper(g.grade, sem.id, 7)
        expect(doc.blocks.length).toBeGreaterThan(0)
        expect(doc.sections?.length).toBeGreaterThan(0)
        expect(describeSemesterPaper(g.grade, sem.id).length).toBeGreaterThan(0)
        const unit = buildUnitPaper(g.grade, sem.id, sem.units[0].name, 9)
        expect(unit.meta.title).toContain(sem.units[0].name)
      }
    }
  })
})

describe('template grade tree', () => {
  it('exposes grade→semester→final/unit and keeps content groups', () => {
    const tree = gradeTreeTemplates()
    expect(tree).toHaveLength(6)
    expect(tree[0].semesters[1].finals[0].id).toContain('lower-final')
    const grouped = templatesByGroup()
    for (const g of TEMPLATE_GROUPS) {
      expect(grouped[g].length).toBeGreaterThan(0)
    }
    // finals/units are not dumped into content groups
    expect(grouped['综合卷'].some((t) => t.kind === 'final')).toBe(false)
    for (const tpl of builtinTemplates().filter((t) => t.kind === 'final')) {
      const doc = instantiateTemplate(tpl, 11)
      expect(doc.blocks.length).toBeGreaterThan(0)
    }
  })
})

describe('image insert defaults to raster', () => {
  it('prefers original image unless vector opted in', () => {
    const dataUrl = 'data:image/png;base64,aaa'
    const html = displayFigureHtml({ imageDataUrl: dataUrl, svg: '<svg></svg>', preferVector: false })
    expect(html).toContain('<img')
    expect(html).toContain(dataUrl)
    const vec = displayFigureHtml({ imageDataUrl: dataUrl, svg: '<svg id="v"></svg>', preferVector: true })
    expect(vec).toContain('<svg')
    expect(rasterFigureHtml(dataUrl)).toContain('img')
  })
})
