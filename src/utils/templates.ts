/**
 * 试卷模板库：按课程内容分组 + 用户自定义模板。
 */
import type { PaperDocument, PaperMeta, BlockType } from '../types/paper'
import { createEmptyPaper, createDefaultMeta, createDefaultChrome } from '../types/paper'
import { buildReferenceSamplePaper } from '../generators/sample-paper'
import { createMentalBlock } from '../generators/mental-math'
import { createBlocksBlock } from '../generators/blocks'
import { createConnectBlock } from '../generators/connect'
import { createTrainBlock } from '../generators/train'
import {
  generateBlocksMatchBlock,
  generateBlocksLayersBlock,
  generateBlocksAddBlock,
  generateBlocksConnectBlock,
  generateSolidsBlock,
  generateComposeBlock,
  generatePackagingBlock,
  generatePatternBlock,
} from '../generators/grade1-visual'

/** 课程内容分组 */
export type TemplateGroup = '计算' | '图形与几何' | '观察物体/积木' | '找规律' | '综合卷'

export const TEMPLATE_GROUPS: TemplateGroup[] = ['计算', '图形与几何', '观察物体/积木', '找规律', '综合卷']

export interface PaperTemplate {
  id: string
  name: string
  description: string
  builtin: boolean
  group: TemplateGroup
  /** 完整试卷快照；builtin 可为空，由 factory 生成 */
  paper?: PaperDocument
  /** 仅布局/题型组合偏好 */
  layout?: Partial<PaperMeta> & { preferredTypes?: BlockType[] }
  updatedAt?: string
}

const STORAGE_KEY = 'primary-math-paper-templates-v1'

export function builtinTemplates(): PaperTemplate[] {
  return [
    {
      id: 'builtin-calc',
      name: '计算专练卷',
      description: '口算、火车算式、连一连',
      builtin: true,
      group: '计算',
      layout: { title: '计算专练卷', preferredTypes: ['mental', 'train', 'connect'] },
    },
    {
      id: 'builtin-geometry',
      name: '图形与几何卷',
      description: '立体图形、组合图形、包装盒',
      builtin: true,
      group: '图形与几何',
      layout: { title: '图形与几何练习卷', preferredTypes: ['solids', 'compose', 'packaging'] },
    },
    {
      id: 'builtin-blocks-obs',
      name: '观察物体与积木卷',
      description: '积木拼合、分层、连线、数一数、补积木',
      builtin: true,
      group: '观察物体/积木',
      layout: {
        title: '观察物体与积木练习卷',
        preferredTypes: ['blocks-match', 'blocks-layers', 'blocks-connect', 'blocks', 'blocks-add'],
      },
    },
    {
      id: 'builtin-pattern',
      name: '找规律专练卷',
      description: '图形与积木规律题',
      builtin: true,
      group: '找规律',
      layout: { title: '找规律练习卷', preferredTypes: ['pattern'] },
    },
    {
      id: 'builtin-grade1-ref',
      name: '一年级综合参考卷',
      description: '对齐参考卷题型的综合练习',
      builtin: true,
      group: '综合卷',
    },
    {
      id: 'builtin-grade1-mental',
      name: '一年级口算专练',
      description: '20 以内加减 + 连加连减，4 列网格',
      builtin: true,
      group: '计算',
      layout: {
        title: '一年级口算专练',
        fontFamily: '楷体',
        fontSize: 16,
        showPinyin: false,
        preferredTypes: ['mental'],
      },
    },
    {
      id: 'builtin-grade1-blocks',
      name: '一年级积木专练',
      description: '积木拼合、分层、数一数、补积木',
      builtin: true,
      group: '观察物体/积木',
      layout: {
        title: '一年级积木专练',
        fontFamily: '宋体',
        fontSize: 14,
        preferredTypes: ['blocks-match', 'blocks-layers', 'blocks', 'blocks-add'],
      },
    },
  ]
}

function withChrome(meta: PaperMeta): PaperMeta {
  return { ...meta, chrome: meta.chrome || createDefaultChrome() }
}

export function instantiateTemplate(tpl: PaperTemplate, seed = Date.now()): PaperDocument {
  if (tpl.id === 'builtin-grade1-ref') {
    const doc = buildReferenceSamplePaper(seed)
    doc.meta = withChrome(doc.meta)
    return doc
  }
  if (tpl.paper) {
    const doc = JSON.parse(JSON.stringify(tpl.paper)) as PaperDocument
    doc.meta = withChrome(doc.meta)
    return doc
  }
  if (tpl.id === 'builtin-calc') {
    const mental = createMentalBlock({
      title: '直接写出得数',
      score: 40,
      min: 0,
      max: 20,
      count: 16,
      columns: 4,
      ops: ['+', '-'],
      chainRatio: 0.3,
      seed,
      dedupe: true,
    })
    const train = createTrainBlock({ title: '火车算式', score: 30, count: 2, seed: seed + 1 })
    const connect = createConnectBlock({ title: '算式连一连', score: 30, seed: seed + 2 })
    return {
      version: 1,
      meta: withChrome({
        ...createDefaultMeta(),
        title: '计算专练卷',
        totalScore: '100',
        fontFamily: '楷体',
        fontSize: 15,
        showPinyin: false,
      }),
      blocks: [mental, train, connect],
    }
  }
  if (tpl.id === 'builtin-geometry') {
    const blocks = [
      generateSolidsBlock({ seed: seed + 1, score: 34 }),
      generateComposeBlock({ seed: seed + 2, score: 33 }),
      generatePackagingBlock({ seed: seed + 3, score: 33 }),
    ]
    return {
      version: 1,
      meta: withChrome({
        ...createDefaultMeta(),
        title: '图形与几何练习卷',
        totalScore: '100',
        showPinyin: false,
      }),
      blocks,
    }
  }
  if (tpl.id === 'builtin-blocks-obs') {
    const blocks = [
      generateBlocksMatchBlock({ seed: seed + 1, score: 20 }),
      generateBlocksLayersBlock({ seed: seed + 2, score: 20 }),
      generateBlocksConnectBlock({ seed: seed + 3, score: 20 }),
      createBlocksBlock({ seed: seed + 4, count: 4, minCubes: 3, maxCubes: 10, score: 20 }),
      generateBlocksAddBlock({ seed: seed + 5, score: 20 }),
    ]
    return {
      version: 1,
      meta: withChrome({
        ...createDefaultMeta(),
        title: '观察物体与积木练习卷',
        totalScore: '100',
        showPinyin: false,
      }),
      blocks,
    }
  }
  if (tpl.id === 'builtin-pattern') {
    const pattern = generatePatternBlock({ seed, score: 100, count: 4 })
    return {
      version: 1,
      meta: withChrome({
        ...createDefaultMeta(),
        title: '找规律练习卷',
        totalScore: '100',
        showPinyin: false,
      }),
      blocks: [pattern],
    }
  }
  if (tpl.id === 'builtin-grade1-mental') {
    const mental = createMentalBlock({
      title: '直接写出得数',
      score: 100,
      min: 0,
      max: 20,
      count: 24,
      columns: 4,
      ops: ['+', '-'],
      chainRatio: 0.35,
      seed,
      dedupe: true,
    })
    return {
      version: 1,
      meta: withChrome({
        ...createDefaultMeta(),
        title: tpl.layout?.title || '一年级口算专练',
        fontFamily: tpl.layout?.fontFamily || '楷体',
        fontSize: tpl.layout?.fontSize || 16,
        showPinyin: false,
        totalScore: '100',
      }),
      blocks: [mental],
    }
  }
  if (tpl.id === 'builtin-grade1-blocks') {
    const blocks = [
      generateBlocksMatchBlock({ seed: seed + 1, score: 25 }),
      generateBlocksLayersBlock({ seed: seed + 2, score: 25 }),
      createBlocksBlock({ seed: seed + 3, count: 4, minCubes: 3, maxCubes: 10, score: 25 }),
      generateBlocksAddBlock({ seed: seed + 4, score: 25 }),
    ]
    return {
      version: 1,
      meta: withChrome({
        ...createDefaultMeta(),
        title: tpl.layout?.title || '一年级积木专练',
        fontFamily: '宋体',
        fontSize: 14,
        showPinyin: false,
        totalScore: '100',
      }),
      blocks,
    }
  }
  return createEmptyPaper()
}

export function loadUserTemplates(): PaperTemplate[] {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const list = JSON.parse(raw) as PaperTemplate[]
    return Array.isArray(list)
      ? list
          .filter((t) => t && !t.builtin)
          .map((t) => ({ ...t, group: t.group || ('综合卷' as TemplateGroup) }))
      : []
  } catch {
    return []
  }
}

export function saveUserTemplates(list: PaperTemplate[]): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list.filter((t) => !t.builtin)))
}

export function listAllTemplates(): PaperTemplate[] {
  return [...builtinTemplates(), ...loadUserTemplates()]
}

export function templatesByGroup(): Record<TemplateGroup, PaperTemplate[]> {
  const out = Object.fromEntries(TEMPLATE_GROUPS.map((g) => [g, [] as PaperTemplate[]])) as Record<
    TemplateGroup,
    PaperTemplate[]
  >
  for (const t of listAllTemplates()) {
    const g = t.group || '综合卷'
    out[g].push(t)
  }
  return out
}

export function savePaperAsTemplate(
  name: string,
  description: string,
  paper: PaperDocument,
  group: TemplateGroup = '综合卷',
): PaperTemplate {
  const tpl: PaperTemplate = {
    id: `user_${Date.now().toString(36)}`,
    name,
    description,
    builtin: false,
    group,
    paper: JSON.parse(JSON.stringify(paper)),
    updatedAt: new Date().toISOString(),
  }
  const list = loadUserTemplates()
  list.unshift(tpl)
  saveUserTemplates(list)
  return tpl
}

export function deleteUserTemplate(id: string): void {
  saveUserTemplates(loadUserTemplates().filter((t) => t.id !== id))
}
