/**
 * 年级 → 册 → 单元 / 卷 目录（已去掉综合实践）
 */
export type GradeId = 1 | 2 | 3 | 4 | 5 | 6
export type SemesterId = '上册' | '下册'

export interface GradeUnit {
  id: string
  name: string
}

export interface SemesterCatalog {
  id: SemesterId
  note?: string
  units: GradeUnit[]
  /** 有参考卷时的说明 */
  referenceNote?: string
  /** 结构借用说明 */
  borrowNote?: string
}

export interface GradeCatalog {
  grade: GradeId
  label: string
  semesters: SemesterCatalog[]
}

export const GRADE_CATALOG: GradeCatalog[] = [
  {
    grade: 1,
    label: '一年级',
    semesters: [
      {
        id: '上册',
        note: '先适应小学：认识20以内的数，会不退位加减，能辨认图形',
        borrowNote: '结构借用一年级下册期末练习（一）的大题分布',
        units: [
          { id: 'g1u-s1', name: '5以内数的认识和加减（包括0）' },
          { id: 'g1u-s2', name: '6到10的认识和加减、连加连减、加减混合' },
          { id: 'g1u-s3', name: '认识长方体、正方体、圆柱、球，会拼搭' },
          { id: 'g1u-s4', name: '11到20各数，十和几' },
          { id: 'g1u-s5', name: '20以内的进位加法（凑十）' },
        ],
      },
      {
        id: '下册',
        referenceNote: '大题分布按《小学数学一年级下册期末练习（一）》参考图',
        units: [
          { id: 'g1u-x1', name: '认识长方形、正方形、三角形、圆' },
          { id: 'g1u-x2', name: '20以内的退位减法' },
          { id: 'g1u-x3', name: '100以内数的认识' },
          { id: 'g1u-x4', name: '100以内口算、笔算加减' },
          { id: 'g1u-x5', name: '数量间的加减关系' },
        ],
      },
    ],
  },
  {
    grade: 2,
    label: '二年级',
    semesters: [
      {
        id: '上册',
        borrowNote: '结构借用二年级下册参考卷大题分布；保留厘米和米知识点',
        units: [
          { id: 'g2u-s1', name: '分类与整理' },
          { id: 'g2u-s2', name: '1到6的表内乘法，接着学1到6的表内除法' },
          { id: 'g2u-s3', name: '厘米和米' },
          { id: 'g2u-s4', name: '7到9的表内乘除' },
        ],
      },
      {
        id: '下册',
        referenceNote: '参考卷：填一填、选一选、算一算、按要求做一做、解决问题；钟表题保留',
        units: [
          { id: 'g2u-x1', name: '有余数的除法' },
          { id: 'g2u-x2', name: '数量间的乘除关系（平均分、几个几）' },
          { id: 'g2u-x3', name: '万以内数的认识' },
          { id: 'g2u-x4', name: '万以内加减法' },
        ],
      },
    ],
  },
  {
    grade: 3,
    label: '三年级',
    semesters: [
      {
        id: '上册',
        borrowNote: '结构借用三年级下册参考卷；保留认识克、千克、吨',
        units: [
          { id: 'g3u-s1', name: '观察物体（正面、侧面、上面，尝试展开）' },
          { id: 'g3u-s2', name: '混合运算（含三位数）' },
          { id: 'g3u-s3', name: '毫米、分米、千米' },
          { id: 'g3u-s4', name: '认识克、千克、吨' },
          { id: 'g3u-s5', name: '多位数乘一位数；估算；数字编码' },
          { id: 'g3u-s6', name: '线和角：线段、直线、射线，角的大小' },
          { id: 'g3u-s7', name: '分数的初步认识' },
        ],
      },
      {
        id: '下册',
        referenceNote: '参考卷：填空、判断、选择、计算、作图、解答',
        units: [
          { id: 'g3u-x1', name: '生活中的运动现象' },
          { id: 'g3u-x2', name: '除数是一位数的除法' },
          { id: 'g3u-x3', name: '长方形和正方形' },
          { id: 'g3u-x4', name: '图形的面积' },
          { id: 'g3u-x5', name: '数据的收集与整理' },
          { id: 'g3u-x6', name: '小数的初步认识' },
        ],
      },
    ],
  },
  {
    grade: 4,
    label: '四年级',
    semesters: [
      {
        id: '上册',
        referenceNote: '参考卷：选择、填空、计算、操作、应用、解答；内容按大纲（两位数除法/平均数在下册）',
        units: [
          { id: 'g4u-s1', name: '万以上数的认识，1亿有多大' },
          { id: 'g4u-s2', name: '角的度量' },
          { id: 'g4u-s3', name: '多位数乘两位数' },
          { id: 'g4u-s4', name: '加法模型和乘法模型' },
          { id: 'g4u-s5', name: '平行四边形和梯形' },
          { id: 'g4u-s6', name: '条形统计图' },
        ],
      },
      {
        id: '下册',
        note: '2027年春',
        borrowNote: '结构借用四年级上册参考卷大题分布',
        units: [
          { id: 'g4u-x1', name: '除数是两位数的除法' },
          { id: 'g4u-x2', name: '混合运算和运算律' },
          { id: 'g4u-x3', name: '三角形' },
          { id: 'g4u-x4', name: '小数的认识' },
          { id: 'g4u-x5', name: '小数加减法' },
          { id: 'g4u-x6', name: '平均数' },
        ],
      },
    ],
  },
  {
    grade: 5,
    label: '五年级',
    semesters: [
      {
        id: '上册',
        borrowNote: '结构借用五年级下册参考卷大题分布',
        units: [
          { id: 'g5u-s1', name: '观察简单组合体' },
          { id: 'g5u-s2', name: '小数乘法、小数除法' },
          { id: 'g5u-s3', name: '图形的运动' },
          { id: 'g5u-s4', name: '用字母表示数和数量关系（不列方程）' },
          { id: 'g5u-s5', name: '多边形的面积' },
          { id: 'g5u-s6', name: '可能性' },
        ],
      },
      {
        id: '下册',
        note: '2027年春',
        referenceNote: '参考卷：填空、判断、选择、计算、解答',
        units: [
          { id: 'g5u-x1', name: '因数和倍数' },
          { id: 'g5u-x2', name: '分数的认识' },
          { id: 'g5u-x3', name: '分数加减法' },
          { id: 'g5u-x4', name: '长方体和正方体' },
          { id: 'g5u-x5', name: '折线统计图' },
        ],
      },
    ],
  },
  {
    grade: 6,
    label: '六年级',
    semesters: [
      {
        id: '上册',
        borrowNote: '结构借用六年级期末卷：填空、判断、选择、计算、操作、解决问题；去掉反比例与综合实践，保留解方程',
        units: [
          { id: 'g6u-s1', name: '确定位置' },
          { id: 'g6u-s2', name: '分数乘法、分数除法' },
          { id: 'g6u-s3', name: '圆' },
          { id: 'g6u-s4', name: '百分数（部分占整体的百分之几）' },
        ],
      },
      {
        id: '下册',
        note: '2027年春',
        referenceNote: '参考多套期末卷结构；正比例保留，反比例与综合实践去掉，解方程保留',
        units: [
          { id: 'g6u-x1', name: '比和比例关系（正比例）' },
          { id: 'g6u-x2', name: '扇形统计图' },
          { id: 'g6u-x3', name: '圆柱和圆锥' },
        ],
      },
    ],
  },
]

export function gradeLabel(g: GradeId): string {
  return GRADE_CATALOG.find((x) => x.grade === g)?.label || `${g}年级`
}

export function findSemester(grade: GradeId, semester: SemesterId): SemesterCatalog | undefined {
  return GRADE_CATALOG.find((x) => x.grade === grade)?.semesters.find((s) => s.id === semester)
}
