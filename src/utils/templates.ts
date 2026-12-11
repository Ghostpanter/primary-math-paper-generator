/**
 * 试卷模板库：内置一年级参考卷 + 用户自定义模板。
 */
import type { PaperDocument, PaperMeta, BlockType } from '../types/paper'
import { createEmptyPaper, createDefaultMeta } from '../types/paper'
import { buildReferenceSamplePaper } from '../generators/sample-paper'
import { createMentalBlock } from '../generators/mental-math'
import { createBlocksBlock } from '../generators/blocks'
import {
  generateBlocksMatchBlock,
  generateBlocksLayersBlock,
  generateBlocksAddBlock,
} from '../generators/grade1-visual'

export interface PaperTemplate {
  id: string
  name: string
  description: string
  builtin: boolean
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
      id: 'builtin-grade1-ref',
      name: '一年级参考练习卷',
      description: '对齐参考卷题型：口算/火车/连一连/立体/积木拼合等，默认关闭拼音',
      builtin: true,
    },
    {
      id: 'builtin-grade1-mental',
      name: '一年级口算专练',
      description: '20 以内加减 + 连加连减，4 列网格',
      builtin: true,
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
      layout: {
        title: '一年级积木专练',
        fontFamily: '宋体',
        fontSize: 14,
        preferredTypes: ['blocks-match', 'blocks-layers', 'blocks', 'blocks-add'],
      },
    },
  ]
}

export function instantiateTemplate(tpl: PaperTemplate, seed = Date.now()): PaperDocument {
  if (tpl.id === 'builtin-grade1-ref') {
    return buildReferenceSamplePaper(seed)
  }
  if (tpl.paper) {
    return JSON.parse(JSON.stringify(tpl.paper)) as PaperDocument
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
    })
    return {
      version: 1,
      meta: {
        ...createDefaultMeta(),
        title: tpl.layout?.title || '一年级口算专练',
        fontFamily: tpl.layout?.fontFamily || '楷体',
        fontSize: tpl.layout?.fontSize || 16,
        showPinyin: false,
        totalScore: '100',
      },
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
      meta: {
        ...createDefaultMeta(),
        title: tpl.layout?.title || '一年级积木专练',
        fontFamily: '宋体',
        fontSize: 14,
        showPinyin: false,
        totalScore: '100',
      },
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
    return Array.isArray(list) ? list.filter((t) => t && !t.builtin) : []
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

export function savePaperAsTemplate(name: string, description: string, paper: PaperDocument): PaperTemplate {
  const tpl: PaperTemplate = {
    id: `user_${Date.now().toString(36)}`,
    name,
    description,
    builtin: false,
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
