import type { CustomBlock, CustomItem, BlockLayout } from '../types/paper'
import { uid } from '../types/paper'

export function defaultCustomLayout(): BlockLayout {
  return {
    columns: 1,
    figureScale: 1,
    gapMm: 8,
    align: 'left',
    optionLayout: 'row',
  }
}

export function createCustomItem(partial?: Partial<CustomItem>): CustomItem {
  return {
    id: uid('ci'),
    stem: partial?.stem ?? '请写出答案：',
    options: partial?.options ? [...partial.options] : [],
    answer: partial?.answer ?? '',
    parts: partial?.parts ? [...partial.parts] : [],
    svg: partial?.svg,
    imageDataUrl: partial?.imageDataUrl,
    preferVector: partial?.preferVector,
    figureWidthPx: partial?.figureWidthPx,
  }
}

export function createCustomBlock(opts?: {
  title?: string
  stem?: string
  score?: number
  items?: CustomItem[]
  layout?: BlockLayout
  answer?: string
}): CustomBlock {
  return {
    id: uid('custom'),
    type: 'custom',
    title: opts?.title ?? '自定义题目',
    stem: opts?.stem ?? '',
    score: opts?.score ?? 10,
    items: opts?.items?.length ? opts.items : [createCustomItem()],
    layout: { ...defaultCustomLayout(), ...(opts?.layout || {}) },
    answer: opts?.answer,
  }
}
