/**
 * 按年级 / 册生成期末卷骨架与单元练习卷
 */
import type { PaperDocument, PaperSection, PaperBlock, CustomItem } from '../types/paper'
import { createDefaultMeta, createDefaultChrome, uid } from '../types/paper'
import { createMentalBlock } from './mental-math'
import { createCustomBlock, createCustomItem } from './custom'
import { generateSolidsBlock } from './grade1-visual'
import {
  abacusSvg,
  stickBundlesSvg,
  countersSvg,
  boatShapesSvg,
  stockTableSvg,
  patternSequenceSvg,
  planeViewsSvg,
  numberPatternRow,
  compareCirclesLine,
} from './grade1-figures'
import type { GradeId, SemesterId } from '../utils/grade-catalog'
import { findSemester, gradeLabel } from '../utils/grade-catalog'

function metaBase(title: string, extra?: Partial<PaperDocument['meta']>): PaperDocument['meta'] {
  const chrome = createDefaultChrome()
  // 标题只印在卷面正文，避免页眉再出一份
  chrome.firstHeader = { left: '', center: '', right: '' }
  chrome.continueHeader = { left: '', center: '{{continue}}', right: '' }
  return {
    ...createDefaultMeta(),
    title,
    totalScore: '100',
    fontFamily: '宋体',
    fontSize: 14,
    showPinyin: false,
    chrome,
    ...extra,
  }
}

function section(title: string, score: number, blocks: PaperBlock[]): PaperSection {
  return { id: uid('sec'), title, score, blockIds: blocks.map((b) => b.id) }
}

function customFill(title: string, score: number, stems: string[], opts?: { options?: string[][]; answers?: string[] }) {
  const items: CustomItem[] = stems.map((stem, i) =>
    createCustomItem({
      stem,
      options: opts?.options?.[i],
      answer: opts?.answers?.[i] || '',
    }),
  )
  return createCustomBlock({ title, score, items, stem: '' })
}

/** 一年级下册：按参考图《小学数学一年级下册期末练习（一）》 */
export function buildGrade1LowerFinal(seed = 20261212): PaperDocument {
  const calcDirect = createMentalBlock({
    title: '直接写出得数。',
    score: 20,
    min: 0,
    max: 20,
    count: 20,
    columns: 5,
    ops: ['+', '-'],
    chainRatio: 0.2,
    requireBorrow: null,
    requireCarry: null,
    seed: seed + 1,
    dedupe: true,
  })
  calcDirect.layout = { columns: 5, showItemNumbers: false, gapMm: 6 }

  // 二、认真读题：拆成多块，便于同页续排，并带真实插图
  const q1 = createCustomBlock({
    title: ' ',
    score: 6,
    stem: '',
    items: [
      createCustomItem({
        stem: '1．看图写数。计数器上表示的数是（　　）。',
        svg: abacusSvg(3, 5),
        answer: '35',
      }),
      createCustomItem({
        stem: '2．看图写数。一共有（　　）个圆片。',
        svg: countersSvg(2, 5),
        answer: '10',
      }),
    ],
    layout: { columns: 2, figureScale: 1, gapMm: 10, showItemNumbers: false },
  })

  const q2 = createCustomBlock({
    title: ' ',
    score: 6,
    items: [
      createCustomItem({
        stem: '3．用小棒表示：下面是（　　）捆又（　　）根，是（　　）。',
        svg: stickBundlesSvg(2, 4),
        answer: '2；4；24',
      }),
      createCustomItem({
        stem: '4．数的组成：87 =（　　）个十和（　　）个一。',
        answer: '8；7',
      }),
    ],
    layout: { columns: 2, figureScale: 1, gapMm: 8, showItemNumbers: false },
  })

  const q3 = createCustomBlock({
    title: ' ',
    score: 8,
    items: [
      createCustomItem({
        stem: `5．在○里填＞＜＝。　${compareCirclesLine([['45', '54'], ['70', '69'], ['38', '38']])}`,
        answer: '＜；＞；＝',
      }),
      createCustomItem({
        stem: '6．数一数：图中正方形（　　）个，长方形（　　）个，三角形（　　）个，圆形（　　）个。',
        svg: boatShapesSvg(),
        answer: '2；2；2；2',
      }),
    ],
    layout: { columns: 1, figureScale: 1, gapMm: 8, showItemNumbers: false },
  })

  const q4 = createCustomBlock({
    title: ' ',
    score: 6,
    stem: '7．在（　　）里填上合适的数字。',
    items: [
      createCustomItem({ stem: '□＋7＝40', answer: '33' }),
      createCustomItem({ stem: '88＝81＋□', answer: '7' }),
      createCustomItem({ stem: '15－□＋9＞18', answer: '（开放）' }),
      createCustomItem({ stem: '32○□＜27', answer: '' }),
    ],
    layout: { columns: 2, gapMm: 6, showItemNumbers: false },
  })

  const q5 = createCustomBlock({
    title: ' ',
    score: 5,
    items: [
      createCustomItem({
        stem: '8．看图表填一填（原有 / 卖出 / 还剩）。',
        svg: stockTableSvg(),
        answer: '',
      }),
    ],
    layout: { columns: 1, figureScale: 1, showItemNumbers: false },
  })

  const q6 = createCustomBlock({
    title: ' ',
    score: 5,
    items: [
      createCustomItem({
        stem: `9．找规律填数：${numberPatternRow([2, 4, 6], 3)}`,
        answer: '8；10；12',
      }),
      createCustomItem({
        stem: '找规律，接着画（在虚线框内继续规律）。',
        svg: patternSequenceSvg(),
        answer: '△',
      }),
    ],
    layout: { columns: 1, figureScale: 1, gapMm: 8, showItemNumbers: false },
  })

  const q7 = createCustomBlock({
    title: ' ',
    score: 5,
    items: [
      createCustomItem({
        stem: '10．下面是玩具飞机的四个面，在（　　）里写出从该面看到的形状名称。',
        svg: planeViewsSvg(),
        answer: '',
      }),
    ],
    layout: { columns: 1, figureScale: 1, showItemNumbers: false },
  })

  const choice = createCustomBlock({
    title: ' ',
    score: 8,
    stem: '在正确答案后面的□里画“√”。',
    items: [
      createCustomItem({
        stem: '下面哪个算式的得数最大？',
        options: ['28＋7', '35－9', '40－6', '19＋18'],
        answer: '19＋18',
      }),
      createCustomItem({
        stem: '估一估：39＋28 大约等于（　　）。',
        options: ['50', '60', '70', '80'],
        answer: '70',
      }),
      createCustomItem({
        stem: '哪个数最接近 50？',
        options: ['39', '48', '61', '45'],
        answer: '48',
      }),
      createCustomItem({
        stem: '下面哪个是退位减法？',
        options: ['48－5', '36－12', '50－30', '27－4'],
        answer: '48－5',
      }),
    ],
    layout: { columns: 1, optionLayout: 'row', optionMark: 'box', gapMm: 8 },
  })

  const fillBlocks = [q1, q2, q3, q4, q5, q6, q7]
  const blocks = [calcDirect, ...fillBlocks, choice]
  const sections: PaperSection[] = [
    section('看清算式，细心计算', 20, [calcDirect]),
    section('认真读题，准确填写', 41, fillBlocks),
    section('认真辨析，慎重选择', 8, [choice]),
  ]

  return {
    version: 1,
    meta: metaBase('小学数学一年级下册期末练习（一）'),
    blocks,
    sections,
  }
}

/** 一年级上册：结构借用下册，内容按上册大纲（20以内） */
export function buildGrade1UpperFinal(seed = 20261212): PaperDocument {
  const calc = createMentalBlock({
    title: '直接写出得数',
    score: 20,
    min: 0,
    max: 20,
    count: 20,
    columns: 5,
    ops: ['+', '-'],
    chainRatio: 0.3,
    requireBorrow: false,
    seed: seed + 1,
  })
  const fill = customFill('认真读题，准确填写', 40, [
    '写出 5 以内的数：____ ____ ____ ____ ____',
    '6～10：____ 比 7 大 1，____ 比 9 小 1。',
    '11～20：十和几，15 = 10 + ____。',
    '认识立体图形：长方体、正方体、圆柱、球（圈出圆柱）。',
    '凑十：8＋____＝10，9＋____＝10。',
  ])
  const solids = generateSolidsBlock({ title: '圈一圈，画一画', score: 10, seed: seed + 2 })
  const choice = customFill('认真辨析，慎重选择', 10, [
    '下面哪个是正方体？　　A. 皮球　　B. 魔方　　C. 罐头',
    '7＋3 得数是？　　A. 9　　B. 10　　C. 11',
  ])
  choice.items.forEach((it) => {
    it.options = []
  })
  const solve = customFill('解决问题', 20, [
    '小红有 8 支铅笔，又买了 2 支，一共有多少支？',
    '停车场有 15 辆车，开走 5 辆，还剩多少辆？',
  ])
  const blocks = [calc, fill, solids, choice, solve]
  return {
    version: 1,
    meta: metaBase('小学数学一年级上册期末练习（结构借用下册）'),
    blocks,
    sections: [
      section('看清算式，细心计算', 20, [calc]),
      section('认真读题，准确填写', 40, [fill]),
      section('圈画与图形', 10, [solids]),
      section('认真辨析，慎重选择', 10, [choice]),
      section('解决问题', 20, [solve]),
    ],
  }
}

export function buildGrade2LowerFinal(seed = 20261212): PaperDocument {
  const fill = customFill('填一填', 20, [
    '看钟表：现在是____时____分。',
    '有余数的除法：25÷4＝____……____。',
    '平均分：18 个苹果平均分给 3 人，每人____个。',
    '万以内数：四千零五十写作____。',
  ])
  const choice = customFill('选一选', 10, [
    '下面哪个算式有余数？　　A. 16÷4　　B. 17÷4　　C. 20÷5',
    '最接近 1000 的数是？　　A. 989　　B. 1002　　C. 910',
  ])
  choice.items.forEach((it) => {
    it.options = []
  })
  const calc = createMentalBlock({
    title: '算一算',
    score: 30,
    min: 0,
    max: 100,
    count: 16,
    columns: 4,
    ops: ['+', '-', '×', '÷'],
    mulMax: 9,
    divExact: false,
    chainRatio: 0.1,
    seed: seed + 1,
  })
  const doIt = customFill('按要求做一做', 15, [
    '画出指针指向 3 时 30 分的钟面（可插入图片或手绘说明）。',
    '把 23 个○平均分成每组 5 个，可以分成____组，还剩____个。',
  ])
  const solve = customFill('解决问题', 25, [
    '一本故事书 28 元，买 3 本要多少元？',
    '学校买了 240 本练习本，每班分 30 本，可以分给几个班？',
    '停车场上午停了 186 辆车，又开来 75 辆，现在一共多少辆？',
  ])
  const blocks = [fill, choice, calc, doIt, solve]
  return {
    version: 1,
    meta: metaBase('小学数学二年级下册期末测试卷'),
    blocks,
    sections: [
      section('填一填', 20, [fill]),
      section('选一选', 10, [choice]),
      section('算一算', 30, [calc]),
      section('按要求做一做', 15, [doIt]),
      section('解决问题', 25, [solve]),
    ],
  }
}

export function buildGrade2UpperFinal(seed = 20261212): PaperDocument {
  const doc = buildGrade2LowerFinal(seed + 100)
  doc.meta.title = '小学数学二年级上册期末练习（结构借用下册）'
  // 上册侧重表内乘除与厘米米
  const calc = doc.blocks.find((b) => b.type === 'mental')
  if (calc && calc.type === 'mental') {
    calc.config.max = 81
    calc.config.ops = ['×', '÷']
    calc.config.mulMax = 9
    calc.config.divExact = true
    calc.title = '表内乘除口算'
  }
  const fill = doc.blocks.find((b) => b.type === 'custom' && b.title === '填一填')
  if (fill && fill.type === 'custom') {
    fill.items = [
      createCustomItem({ stem: '1 米 =（　　）厘米。' }),
      createCustomItem({ stem: '6×7＝（　　），42÷6＝（　　）。' }),
      createCustomItem({ stem: '分类：把下面图形按形状分一分（文字说明即可）。' }),
      createCustomItem({ stem: '量一量：一支铅笔大约长（　　）厘米。' }),
    ]
  }
  return doc
}

export function buildGrade3LowerFinal(seed = 20261212): PaperDocument {
  const fill = customFill('填空题', 20, [
    '长方形的周长＝（　　）×2，面积＝（　　）。',
    '小数：十分之三写作（　　）。',
    '除数是一位数：648÷3＝（　　）。',
  ])
  const judge = customFill('判断题', 10, [
    '正方形的四条边都相等。（　　）',
    '小数点后面的 0 都可以去掉。（　　）',
  ])
  const choice = customFill('选择题', 10, [
    '一个长方形长 8 厘米、宽 5 厘米，面积是（　　）。　　A. 13　　B. 26　　C. 40',
  ])
  choice.items.forEach((it) => {
    it.options = []
  })
  const calc = createMentalBlock({
    title: '计算题',
    score: 25,
    min: 10,
    max: 999,
    count: 12,
    columns: 3,
    ops: ['+', '-', '×', '÷'],
    mulMax: 9,
    divExact: true,
    seed: seed + 1,
  })
  const draw = customFill('作图题', 10, [
    '在方格纸上画一个长 6 格、宽 4 格的长方形，并求出面积。（可插入图片）',
  ])
  const solve = customFill('解答题', 25, [
    '一块长方形草地长 24 米、宽 15 米，面积是多少平方米？',
    '把 456 本练习本平均分给 6 个班，每班多少本？',
  ])
  const blocks = [fill, judge, choice, calc, draw, solve]
  return {
    version: 1,
    meta: metaBase('小学数学三年级下册期末测试卷'),
    blocks,
    sections: [
      section('填空题', 20, [fill]),
      section('判断题', 10, [judge]),
      section('选择题', 10, [choice]),
      section('计算题', 25, [calc]),
      section('作图题', 10, [draw]),
      section('解答题', 25, [solve]),
    ],
  }
}

export function buildGrade3UpperFinal(seed = 20261212): PaperDocument {
  const doc = buildGrade3LowerFinal(seed + 50)
  doc.meta.title = '小学数学三年级上册期末练习（结构借用下册）'
  const fill = doc.blocks[0]
  if (fill?.type === 'custom') {
    fill.items = [
      createCustomItem({ stem: '1 千米 =（　　）米；1 千克 =（　　）克。' }),
      createCustomItem({ stem: '从正面看下面物体，看到的是（　　）。（可插入图片）' }),
      createCustomItem({ stem: '几分之一：把一个圆平均分成 4 份，每份是整体的（　　）。' }),
      createCustomItem({ stem: '线段有（　　）个端点；射线有（　　）个端点。' }),
    ]
  }
  return doc
}

export function buildGrade4UpperFinal(seed = 20261212): PaperDocument {
  const choice = customFill('选择题', 15, [
    '1 亿是（　　）个一千万。　　A. 10　　B. 100　　C. 1000',
    '一个角的度数是 90°，它是（　　）。　　A. 锐角　　B. 直角　　C. 钝角',
  ])
  choice.items.forEach((it) => {
    it.options = []
  })
  const fill = customFill('填空题', 20, [
    '读出大数：100000000 读作（　　）。',
    '平行四边形有（　　）组平行边。',
    '条形统计图中，横轴一般表示（　　）。',
  ])
  const calc = createMentalBlock({
    title: '计算题',
    score: 25,
    min: 10,
    max: 999,
    count: 10,
    columns: 2,
    ops: ['+', '-', '×'],
    mulMax: 12,
    seed: seed + 1,
  })
  const op = customFill('操作题', 10, [
    '用量角器量出一个角的度数，并画一个同样大的角。（可插入图片）',
  ])
  const app = customFill('应用题', 15, [
    '一台电视机 2890 元，买 12 台大约需要多少元？（先估算再计算）',
  ])
  const solve = customFill('解答题', 15, [
    '根据条形统计图（请自行插入或绘制）回答：哪个月产量最高？',
  ])
  const blocks = [choice, fill, calc, op, app, solve]
  return {
    version: 1,
    meta: metaBase('小学数学四年级上册期末测试卷'),
    blocks,
    sections: [
      section('选择题', 15, [choice]),
      section('填空题', 20, [fill]),
      section('计算题', 25, [calc]),
      section('操作题', 10, [op]),
      section('应用题', 15, [app]),
      section('解答题', 15, [solve]),
    ],
  }
}

export function buildGrade4LowerFinal(seed = 20261212): PaperDocument {
  const doc = buildGrade4UpperFinal(seed + 40)
  doc.meta.title = '小学数学四年级下册期末练习（结构借用上册）'
  const fill = doc.blocks.find((b) => b.type === 'custom' && b.title === '填空题')
  if (fill && fill.type === 'custom') {
    fill.items = [
      createCustomItem({ stem: '三角形内角和是（　　）度。' }),
      createCustomItem({ stem: '0.7 读作（　　）；十分位上是（　　）。' }),
      createCustomItem({ stem: '一组数据的平均数是各数的和除以（　　）。' }),
    ]
  }
  return doc
}

export function buildGrade5LowerFinal(seed = 20261212): PaperDocument {
  const fill = customFill('填空题', 20, [
    '24 的因数有（　　）。',
    '分数：把单位“1”平均分成 5 份，取 3 份是（　　）。',
    '长方体有（　　）个面、（　　）条棱、（　　）个顶点。',
  ])
  const judge = customFill('判断题', 10, [
    '1 是最小的质数。（　　）',
    '折线统计图适合反映数量的增减变化。（　　）',
  ])
  const choice = customFill('选择题', 10, [
    '下面哪个是 18 和 24 的公因数？　　A. 8　　B. 6　　C. 9',
  ])
  choice.items.forEach((it) => {
    it.options = []
  })
  const calc = customFill('计算题', 30, [
    '计算：1/2＋1/3＝　　2/5－1/5＝　　（可改为竖式或脱式，自定义填写）',
    '3/4＋5/8＝　　7/6－1/3＝',
  ])
  const solve = customFill('解答题', 30, [
    '一个长方体长 8 cm、宽 5 cm、高 4 cm，表面积和体积各是多少？',
    '根据折线统计图（请插入图片）回答问题。',
  ])
  const blocks = [fill, judge, choice, calc, solve]
  return {
    version: 1,
    meta: metaBase('小学数学五年级下册期末测试卷'),
    blocks,
    sections: [
      section('填空题', 20, [fill]),
      section('判断题', 10, [judge]),
      section('选择题', 10, [choice]),
      section('计算题', 30, [calc]),
      section('解答题', 30, [solve]),
    ],
  }
}

export function buildGrade5UpperFinal(seed = 20261212): PaperDocument {
  const doc = buildGrade5LowerFinal(seed + 30)
  doc.meta.title = '小学数学五年级上册期末练习（结构借用下册）'
  const fill = doc.blocks[0]
  if (fill?.type === 'custom') {
    fill.items = [
      createCustomItem({ stem: '用字母表示：一个数的 3 倍是（　　）。' }),
      createCustomItem({ stem: '小数乘法：2.5×4＝（　　）。' }),
      createCustomItem({ stem: '三角形面积＝底×高÷（　　）。' }),
      createCustomItem({ stem: '抛一枚硬币，正面朝上的可能性是（　　）。' }),
    ]
  }
  return doc
}

export function buildGrade6Final(seed = 20261212, semester: SemesterId = '下册'): PaperDocument {
  const fill = customFill('填空题', 20, [
    semester === '上册'
      ? '圆的周长＝（　　），面积＝（　　）。'
      : '正比例关系：y/x＝（　　）（一定）。',
    '百分数：3/4＝（　　）%。',
    '解方程：x＋18＝45，x＝（　　）。',
  ])
  const judge = customFill('判断题', 10, [
    '圆是轴对称图形。（　　）',
    '所有的比都是正比例关系。（　　）',
  ])
  const choice = customFill('选择题', 10, [
    '扇形统计图中，各部分百分比之和是（　　）。　　A. 90%　　B. 100%　　C. 180%',
  ])
  choice.items.forEach((it) => {
    it.options = []
  })
  const calc = customFill('计算题', 25, [
    '计算：2/3×3/4＝　　4/5÷2/5＝　　25%×40＝',
    '解方程：3x－7＝14',
  ])
  const op = customFill('操作或作图题', 10, [
    semester === '上册'
      ? '画出半径为 2 cm 的圆，并标出圆心、半径。（可插入图片）'
      : '画出圆柱的展开图示意（侧面与两个底面）。',
  ])
  const solve = customFill('解决问题', 25, [
    semester === '上册'
      ? '一个圆形花坛半径 3 米，它的周长和面积各是多少？（π 取 3.14）'
      : '圆柱底面半径 4 cm、高 10 cm，体积是多少？',
    '一件商品原价 200 元，打八折后是多少元？便宜了百分之几？',
  ])
  const blocks = [fill, judge, choice, calc, op, solve]
  const title =
    semester === '上册'
      ? '小学数学六年级上册期末练习（结构借用期末卷）'
      : '小学数学六年级下册期末测试卷'
  return {
    version: 1,
    meta: metaBase(title),
    blocks,
    sections: [
      section('填空题', 20, [fill]),
      section('判断题', 10, [judge]),
      section('选择题', 10, [choice]),
      section('计算题', 25, [calc]),
      section('操作或作图题', 10, [op]),
      section('解决问题', 25, [solve]),
    ],
  }
}

export function buildFinalPaper(grade: GradeId, semester: SemesterId, seed = 20261212): PaperDocument {
  if (grade === 1 && semester === '下册') return buildGrade1LowerFinal(seed)
  if (grade === 1 && semester === '上册') return buildGrade1UpperFinal(seed)
  if (grade === 2 && semester === '下册') return buildGrade2LowerFinal(seed)
  if (grade === 2 && semester === '上册') return buildGrade2UpperFinal(seed)
  if (grade === 3 && semester === '下册') return buildGrade3LowerFinal(seed)
  if (grade === 3 && semester === '上册') return buildGrade3UpperFinal(seed)
  if (grade === 4 && semester === '上册') return buildGrade4UpperFinal(seed)
  if (grade === 4 && semester === '下册') return buildGrade4LowerFinal(seed)
  if (grade === 5 && semester === '下册') return buildGrade5LowerFinal(seed)
  if (grade === 5 && semester === '上册') return buildGrade5UpperFinal(seed)
  if (grade === 6) return buildGrade6Final(seed, semester)
  return buildGrade1LowerFinal(seed)
}

/** 单元练习：以该册期末结构为壳，缩小题量并聚焦单元名 */
export function buildUnitPaper(
  grade: GradeId,
  semester: SemesterId,
  unitName: string,
  seed = 20261212,
): PaperDocument {
  const finalDoc = buildFinalPaper(grade, semester, seed)
  const mental = createMentalBlock({
    title: '本单元相关计算',
    score: 40,
    min: 0,
    max: grade <= 1 ? 20 : grade <= 2 ? 100 : 1000,
    count: 12,
    columns: 4,
    ops: grade >= 2 ? ['+', '-', '×', '÷'] : ['+', '-'],
    mulMax: 9,
    seed: seed + 7,
  })
  const custom = customFill('本单元练习', 60, [
    `围绕「${unitName}」完成：写出相关概念或公式。`,
    `围绕「${unitName}」完成一道基础题（可在此直接编辑题干）。`,
    `围绕「${unitName}」完成一道提高题或看图题（可插入图片）。`,
    `解决问题：结合「${unitName}」列式计算。`,
  ])
  return {
    version: 1,
    meta: metaBase(`${gradeLabel(grade)}${semester}·${unitName}·单元练习`),
    blocks: [mental, custom],
    sections: [section('计算练习', 40, [mental]), section('本单元练习', 60, [custom])],
  }
}

export function describeSemesterPaper(grade: GradeId, semester: SemesterId): string {
  const sem = findSemester(grade, semester)
  const bits = [`${gradeLabel(grade)}${semester}期末卷`]
  if (sem?.referenceNote) bits.push(sem.referenceNote)
  if (sem?.borrowNote) bits.push(sem.borrowNote)
  if (sem?.note) bits.push(sem.note)
  return bits.join('；')
}
