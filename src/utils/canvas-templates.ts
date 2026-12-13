/**
 * 画布文本框 + 用户设计的片段模板（我的模板）
 * 片段模板插入时合并到当前试卷，不替换整卷。
 */
import type { CanvasTextBox, CanvasGroup, PaperDocument, CanvasBoxKind, CanvasBoxStyle } from '../types/paper'
import { uid, createEmptyPaper, createDefaultChrome } from '../types/paper'

const FRAGMENT_KEY = 'primary-math-fragment-templates-v1'

export interface FragmentTemplate {
  id: string
  name: string
  description: string
  /** 相对坐标：组内原点归一化到 (0,0) */
  boxes: Array<Omit<CanvasTextBox, 'id' | 'pageIndex' | 'groupId'> & { id?: string }>
  updatedAt: string
}

export function ensureCanvas(paper: PaperDocument): {
  boxes: CanvasTextBox[]
  groups: CanvasGroup[]
} {
  if (!paper.canvasBoxes) paper.canvasBoxes = []
  if (!paper.canvasGroups) paper.canvasGroups = []
  return { boxes: paper.canvasBoxes, groups: paper.canvasGroups }
}

export function createTextBox(
  partial: Partial<CanvasTextBox> & { content?: string } = {},
): CanvasTextBox {
  const kind: CanvasBoxKind = partial.kind || 'text'
  return {
    id: partial.id || uid('tb'),
    kind,
    content: partial.content ?? (kind === 'blank' ? '' : '新建文本框'),
    x: partial.x ?? 40,
    y: partial.y ?? 40,
    width: partial.width ?? (kind === 'blank' ? 120 : 220),
    height: partial.height ?? (kind === 'blank' ? 36 : 48),
    pageIndex: partial.pageIndex ?? 0,
    style: partial.style,
    svg: partial.svg,
    imageDataUrl: partial.imageDataUrl,
    groupId: partial.groupId ?? null,
    zIndex: partial.zIndex ?? 1,
    sourceRef: partial.sourceRef,
    fromFlow: partial.fromFlow,
    userPlaced: partial.userPlaced,
  }
}

export function boxesForPage(paper: PaperDocument, pageIndex: number): CanvasTextBox[] {
  return (paper.canvasBoxes || []).filter((b) => b.pageIndex === pageIndex)
}

/** 将选中框组合；返回 groupId */
export function groupBoxes(paper: PaperDocument, boxIds: string[], name?: string): string | null {
  const { boxes, groups } = ensureCanvas(paper)
  const ids = [...new Set(boxIds)].filter((id) => boxes.some((b) => b.id === id))
  if (ids.length < 2) return null
  const gid = uid('grp')
  for (const b of boxes) {
    if (ids.includes(b.id)) b.groupId = gid
  }
  groups.push({ id: gid, name: name || '组合', boxIds: ids })
  return gid
}

export function ungroupBoxes(paper: PaperDocument, groupId: string): void {
  const { boxes, groups } = ensureCanvas(paper)
  for (const b of boxes) {
    if (b.groupId === groupId) b.groupId = null
  }
  paper.canvasGroups = groups.filter((g) => g.id !== groupId)
}

/** 同组或单选的全部 id（点选一个组内框时扩展） */
export function expandSelectionWithGroups(paper: PaperDocument, selectedIds: string[]): string[] {
  const boxes = paper.canvasBoxes || []
  const groups = paper.canvasGroups || []
  const out = new Set(selectedIds)
  for (const id of selectedIds) {
    const box = boxes.find((b) => b.id === id)
    if (!box?.groupId) continue
    const g = groups.find((x) => x.id === box.groupId)
    if (g) g.boxIds.forEach((bid) => out.add(bid))
    else boxes.filter((b) => b.groupId === box.groupId).forEach((b) => out.add(b.id))
  }
  return [...out]
}

/** 归一化选中框为片段（原点 0,0） */
export function normalizeBoxesForFragment(boxes: CanvasTextBox[]): FragmentTemplate['boxes'] {
  if (!boxes.length) return []
  const minX = Math.min(...boxes.map((b) => b.x))
  const minY = Math.min(...boxes.map((b) => b.y))
  return boxes.map((b) => ({
    kind: b.kind,
    content: b.content,
    x: b.x - minX,
    y: b.y - minY,
    width: b.width,
    height: b.height,
    style: b.style ? { ...b.style } : undefined,
    svg: b.svg,
    imageDataUrl: b.imageDataUrl,
    zIndex: b.zIndex,
    sourceRef: b.sourceRef,
  }))
}

export function loadFragmentTemplates(): FragmentTemplate[] {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(FRAGMENT_KEY)
    if (!raw) return []
    const list = JSON.parse(raw) as FragmentTemplate[]
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function saveFragmentTemplates(list: FragmentTemplate[]): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(FRAGMENT_KEY, JSON.stringify(list))
}

export function saveSelectionAsFragment(
  name: string,
  description: string,
  boxes: CanvasTextBox[],
): FragmentTemplate | null {
  if (!boxes.length) return null
  const tpl: FragmentTemplate = {
    id: `frag_${Date.now().toString(36)}`,
    name,
    description,
    boxes: normalizeBoxesForFragment(boxes),
    updatedAt: new Date().toISOString(),
  }
  const list = loadFragmentTemplates()
  list.unshift(tpl)
  saveFragmentTemplates(list)
  return tpl
}

export function deleteFragmentTemplate(id: string): void {
  saveFragmentTemplates(loadFragmentTemplates().filter((t) => t.id !== id))
}

/**
 * 将片段模板插入当前试卷（不替换整卷）。
 * 新框放在指定页，整体偏移到 (offsetX, offsetY)。
 */
export function insertFragmentIntoPaper(
  paper: PaperDocument,
  tpl: FragmentTemplate,
  opts: { pageIndex?: number; offsetX?: number; offsetY?: number } = {},
): string[] {
  const { boxes, groups } = ensureCanvas(paper)
  const pageIndex = opts.pageIndex ?? 0
  // below existing: 默认插到当前页已有框下方，避免盖住题目
  const pageBoxes = boxes.filter((b) => b.pageIndex === pageIndex)
  const belowY = pageBoxes.length
    ? Math.max(...pageBoxes.map((b) => b.y + b.height)) + 24
    : 24
  const offsetX = opts.offsetX ?? 24
  const offsetY = opts.offsetY ?? belowY
  const newIds: string[] = []
  const gid = tpl.boxes.length > 1 ? uid('grp') : null
  for (const src of tpl.boxes) {
    const box = createTextBox({
      ...src,
      id: uid('tb'),
      pageIndex,
      x: (src.x ?? 0) + offsetX,
      y: (src.y ?? 0) + offsetY,
      groupId: gid,
    })
    boxes.push(box)
    newIds.push(box.id)
  }
  if (gid && newIds.length > 1) {
    groups.push({ id: gid, name: tpl.name, boxIds: [...newIds] })
  }
  return newIds
}

/** 空白画布：清空题块，保留/重置为可设计状态 */
export function createBlankCanvasPaper(title = '空白画布'): PaperDocument {
  const doc = createEmptyPaper()
  doc.meta.title = title
  doc.meta.chrome = {
    ...createDefaultChrome(),
    showMetaRow: false,
    firstHeader: { left: '', center: '', right: '' },
    continueHeader: { left: '', center: '', right: '' },
  }
  doc.blocks = []
  doc.sections = []
  doc.canvasBoxes = [
    createTextBox({
      content: title,
      x: 120,
      y: 36,
      width: 360,
      height: 44,
      style: { fontSize: 22, fontWeight: 700, textAlign: 'center' },
    }),
  ]
  doc.canvasGroups = []
  return doc
}

export function updateCanvasBox(
  paper: PaperDocument,
  id: string,
  patch: Partial<CanvasTextBox>,
): void {
  const boxes = paper.canvasBoxes || []
  const i = boxes.findIndex((b) => b.id === id)
  if (i < 0) return
  boxes[i] = { ...boxes[i], ...patch, id: boxes[i].id }
}

export function removeCanvasBoxes(paper: PaperDocument, ids: string[]): void {
  const idSet = new Set(ids)
  paper.canvasBoxes = (paper.canvasBoxes || []).filter((b) => !idSet.has(b.id))
  if (paper.canvasGroups) {
    for (const g of paper.canvasGroups) {
      g.boxIds = g.boxIds.filter((id) => !idSet.has(id))
    }
    paper.canvasGroups = paper.canvasGroups.filter((g) => g.boxIds.length > 0)
  }
}

export function moveBoxesBy(paper: PaperDocument, ids: string[], dx: number, dy: number): void {
  const idSet = new Set(ids)
  for (const b of paper.canvasBoxes || []) {
    if (!idSet.has(b.id)) continue
    b.x = Math.round(b.x + dx)
    b.y = Math.round(b.y + dy)
  }
}

export function defaultBoxStyle(fontSize?: number): CanvasBoxStyle {
  return {
    fontSize: fontSize ?? 14,
    textAlign: 'left',
    showBorder: true,
  }
}
