import type { PaperDocument } from '../types/paper'
import { createDefaultMeta } from '../types/paper'
import { createMentalBlock } from './mental-math'
import { createTrainBlock } from './train'
import { createConnectBlock } from './connect'
import { createBlocksBlock } from './blocks'
import {
  generateSolidsBlock,
  generateBlocksMatchBlock,
  generateBlocksLayersBlock,
  generateBlocksAddBlock,
  generateBlocksConnectBlock,
  generateComposeBlock,
  generatePackagingBlock,
  generatePatternBlock,
} from './grade1-visual'

/** 生成贴近参考图的一年级样例卷（可复现 seed） */
export function buildReferenceSamplePaper(seed = 20261211): PaperDocument {
  const mental = createMentalBlock({
    title: '直接写出得数',
    score: 12,
    min: 0,
    max: 10,
    count: 12,
    columns: 4,
    ops: ['+', '-'],
    chainRatio: 0.4,
    requireCarry: null,
    requireBorrow: null,
    seed: seed + 1,
  })
  const train = createTrainBlock({
    title: '看谁算得又对又快',
    score: 8,
    count: 2,
    cars: 5,
    minStart: 3,
    maxStart: 9,
    maxStep: 6,
    allowZero: true,
    seed: seed + 2,
  })
  const connect = createConnectBlock({
    title: '连一连',
    score: 4,
    count: 4,
    max: 10,
    chain: true,
    seed: seed + 3,
  })
  // 把口算+火车+连一连包成“算一算”风格：作为独立大题块保留
  mental.title = '算一算 · 直接写出得数'
  mental.score = 12

  const solids = generateSolidsBlock({
    title: '圈一圈，画一画，填一填',
    pinyin: 'quān yī quān ， huà yī huà ， tián yī tián',
    score: 10,
    count: 8,
    seed: seed + 4,
  })
  const match1 = generateBlocksMatchBlock({
    title: '哪两块可以拼成？',
    mode: 'pieces',
    score: 8,
    seed: seed + 5,
  })
  const match2 = generateBlocksMatchBlock({
    title: '哪两堆可以拼成目标图形？',
    mode: 'piles',
    score: 8,
    seed: seed + 6,
  })
  const compose = generateComposeBlock({
    title: '下面组合图形分别是用哪些图形拼搭成的？',
    score: 8,
    seed: seed + 7,
  })
  const packaging = generatePackagingBlock({
    title: '为下列各物品选择最合适的包装盒',
    score: 6,
    seed: seed + 8,
  })
  const pattern = generatePatternBlock({
    title: '接下来应该摆什么？圈出正确答案',
    pinyin: 'jiē xià lái yīng gāi bǎi shén me',
    score: 6,
    count: 2,
    seed: seed + 9,
  })
  const layers = generateBlocksLayersBlock({
    title: '把左边积木的上下层分开，能得到右边哪两个物体？',
    score: 8,
    seed: seed + 10,
  })
  const bconnect = generateBlocksConnectBlock({
    title: '把下面的组合物体与它所用的积木连起来',
    score: 8,
    seed: seed + 11,
  })
  const countBlocks = createBlocksBlock({
    title: '上面的物体分别是由几个□组成的？',
    score: 8,
    count: 4,
    minCubes: 3,
    maxCubes: 10,
    seed: seed + 12,
  })
  const addBlocks = generateBlocksAddBlock({
    title: '要拼成左边的物体，右边分别需要添加几个□',
    score: 6,
    count: 3,
    seed: seed + 13,
  })

  return {
    version: 1,
    meta: {
      ...createDefaultMeta(),
      title: '一年级数学参考练习卷',
      totalScore: '100',
      fontFamily: '宋体',
      fontSize: 14,
    },
    blocks: [
      mental,
      train,
      connect,
      solids,
      match1,
      compose,
      packaging,
      pattern,
      match2,
      layers,
      bconnect,
      countBlocks,
      addBlocks,
    ],
  }
}
