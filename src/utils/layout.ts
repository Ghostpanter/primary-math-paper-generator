import type { BlockLayout, PaperBlock } from '../types/paper'

export function blockLayout(block: PaperBlock): BlockLayout {
  const base: BlockLayout = {
    columns: 2,
    figureScale: 1,
    gapMm: 8,
    align: 'left',
    optionLayout: 'row',
  }
  if (block.type === 'mental') {
    base.columns = block.config.columns
  }
  if (block.type === 'custom') {
    return { ...base, ...block.layout }
  }
  return { ...base, ...(block.layout || {}) }
}

export function layoutStyle(layout: BlockLayout): Record<string, string> {
  const scale = layout.figureScale ?? 1
  const gap = layout.gapMm ?? 8
  const align = layout.align ?? 'left'
  return {
    '--fig-scale': String(scale),
    gap: `${gap}px`,
    textAlign: align,
    justifyContent: align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start',
  }
}
