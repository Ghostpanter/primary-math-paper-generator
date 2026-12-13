/**
 * 将试卷流式元素提升为画布文本框，并在编辑时写回试卷模型。
 */
import type {
  PaperDocument,
  PaperBlock,
  CanvasTextBox,
  CanvasBoxKind,
  CustomBlock,
  MentalBlock,
} from '../types/paper'
import { uid, ensureChrome, majorSectionTitle, subQuestionTitle, sectionTitle } from '../types/paper'
import { blockFigureEntries, blockFigureWidth, resolveFigureSize, aspectFromSvg } from './figure-size'
import { blockLayout } from './layout'
import { ensureCanvas, createTextBox } from './canvas-templates'
import { prefersRasterDisplay } from './image-insert'
import { resolveChromeText } from './chrome'

export interface FlowMeasure {
  sourceRef: string
  pageIndex: number
  x: number
  y: number
  width: number
  height: number
  /** 元素自然绘出宽度（如 scrollWidth），可大于 getBoundingClientRect */
  naturalWidth?: number
  naturalHeight?: number
  /** canvas.measureText 实测文字宽；选项行重排时优先 */
  measuredTextWidth?: number
  content?: string
  kind?: CanvasBoxKind
  svg?: string
  imageDataUrl?: string
  fontSize?: number
  fontWeight?: string | number
  textAlign?: 'left' | 'center' | 'right'
}

export interface FlowDesc {
  sourceRef: string
  kind: CanvasBoxKind
  content: string
  svg?: string
  imageDataUrl?: string
  style?: CanvasTextBox['style']
  /** 粗略占位，无 DOM 测量时用 */
  approx?: { width: number; height: number }
}

function pushText(
  out: FlowDesc[],
  sourceRef: string,
  content: string,
  style?: FlowDesc['style'],
  approx?: FlowDesc['approx'],
) {
  if (content == null) return
  out.push({
    sourceRef,
    kind: 'text',
    content: String(content),
    style,
    approx: approx || { width: 400, height: 28 },
  })
}

/** 列出应成为文本框的全部逻辑元素（不含坐标） */
export function listFlowTextElements(paper: PaperDocument): FlowDesc[] {
  const out: FlowDesc[] = []
  const fontSize = paper.meta.fontSize || 14

  pushText(out, 'meta.title', paper.meta.title || '试卷', {
    fontSize: Math.round(fontSize * 1.35),
    fontWeight: 700,
    textAlign: 'center',
  }, { width: 480, height: 40 })


  // 页眉/页脚：可编辑可移动的文本框（预览用 DOM 实测坐标）
  const chrome = ensureChrome(paper.meta)
  const ctxFirst = { page: 1, pages: 1, isFirst: true }
  const ctxCont = { page: 2, pages: 2, isFirst: false }
  const chromeFields: Array<{ ref: string; raw: string; align: 'left' | 'center' | 'right'; ctx: typeof ctxFirst }> = [
    { ref: 'chrome.firstHeader.left', raw: chrome.firstHeader.left, align: 'left', ctx: ctxFirst },
    { ref: 'chrome.firstHeader.center', raw: chrome.firstHeader.center, align: 'center', ctx: ctxFirst },
    { ref: 'chrome.firstHeader.right', raw: chrome.firstHeader.right, align: 'right', ctx: ctxFirst },
    { ref: 'chrome.continueHeader.left', raw: chrome.continueHeader.left, align: 'left', ctx: ctxCont },
    { ref: 'chrome.continueHeader.center', raw: chrome.continueHeader.center, align: 'center', ctx: ctxCont },
    { ref: 'chrome.continueHeader.right', raw: chrome.continueHeader.right, align: 'right', ctx: ctxCont },
    { ref: 'chrome.firstFooter.left', raw: chrome.firstFooter.left, align: 'left', ctx: ctxFirst },
    { ref: 'chrome.firstFooter.center', raw: chrome.firstFooter.center, align: 'center', ctx: ctxFirst },
    { ref: 'chrome.firstFooter.right', raw: chrome.firstFooter.right, align: 'right', ctx: ctxFirst },
    { ref: 'chrome.continueFooter.left', raw: chrome.continueFooter.left, align: 'left', ctx: ctxCont },
    { ref: 'chrome.continueFooter.center', raw: chrome.continueFooter.center, align: 'center', ctx: ctxCont },
    { ref: 'chrome.continueFooter.right', raw: chrome.continueFooter.right, align: 'right', ctx: ctxCont },
  ]
  for (const f of chromeFields) {
    if (!String(f.raw || '').trim()) continue
    const resolved = resolveChromeText(f.raw, paper.meta, f.ctx)
    pushText(out, f.ref, resolved || f.raw, { fontSize: Math.round(fontSize * 0.92), textAlign: f.align }, { width: f.align === 'center' ? 220 : 140, height: 22 })
  }


  if (ensureChrome(paper.meta).showMetaRow) {
    pushText(out, 'meta.school', `学校：${paper.meta.school || '________'}`, { fontSize }, { width: 160, height: 24 })
    pushText(out, 'meta.className', `班级：${paper.meta.className || '________'}`, { fontSize }, { width: 140, height: 24 })
    pushText(out, 'meta.studentName', `姓名：${paper.meta.studentName || '________'}`, { fontSize }, { width: 140, height: 24 })
    pushText(out, 'meta.date', `日期：${paper.meta.date || '________'}`, { fontSize }, { width: 140, height: 24 })
    pushText(out, 'meta.totalScore', `满分：${paper.meta.totalScore || ''}`, { fontSize }, { width: 100, height: 24 })
  }

  const sections = paper.sections || []
  const sectionOf = new Map<string, { si: number; pos: number; multi: boolean }>()
  sections.forEach((sec, si) => {
    sec.blockIds.forEach((id, pos) => sectionOf.set(id, { si, pos, multi: sec.blockIds.length > 1 }))
  })

  paper.blocks.forEach((block, index) => {
    const info = sectionOf.get(block.id)
    if (info && info.pos === 0) {
      const sec = sections[info.si]
      const major = majorSectionTitle(info.si, sec.title, sec.score)
      pushText(out, `section.${sec.id}.title`, major, { fontSize: Math.round(fontSize * 1.1), fontWeight: 700 }, { width: 520, height: 32 })
    }
    if (info) {
      if (block.title.trim()) {
        const sub = info.multi
          ? subQuestionTitle(info.pos + 1, block.title, block.score)
          : block.title
        pushText(out, `block.${block.id}.title`, sub, { fontSize, fontWeight: 600 }, { width: 500, height: 28 })
      }
    } else {
      const t = /^[一二三四五六七八九十]+、/.test(block.title)
        ? block.title
        : sectionTitle(index, block.title, block.score)
      pushText(out, `block.${block.id}.title`, t, { fontSize, fontWeight: 700 }, { width: 520, height: 30 })
    }

    if (block.stem) {
      pushText(out, `block.${block.id}.stem`, block.stem, { fontSize: fontSize * 0.95 }, { width: 520, height: 28 })
    }

    appendBlockBody(out, paper, block, fontSize)
  })

  return out
}

function appendBlockBody(out: FlowDesc[], paper: PaperDocument, block: PaperBlock, fontSize: number) {
  const lay = blockLayout(block)
  const scale = lay.figureScale ?? 1

  if (block.type === 'mental') {
    const showNo = lay.showItemNumbers !== false
    block.items.forEach((it, idx) => {
      const text = showNo ? `${idx + 1}. ${it.text}` : it.text
      pushText(out, `block.${block.id}.item.${it.id}.text`, text, { fontSize }, { width: 140, height: 26 })
    })
    return
  }

  if (block.type === 'custom') {
    const showNo = lay.showItemNumbers !== false
    const boxMark = lay.optionMark === 'box'
    block.items.forEach((it, idx) => {
      if (it.stem) {
        const stem = showNo ? `${idx + 1}. ${it.stem}` : it.stem
        pushText(out, `block.${block.id}.item.${it.id}.stem`, stem, { fontSize }, { width: 480, height: 28 })
      }
      ;(it.options || []).forEach((opt, oi) => {
        const labeled = boxMark
          ? `${opt}□`
          : `${String.fromCharCode(65 + oi)}. ${opt}`
        pushText(out, `block.${block.id}.item.${it.id}.option.${oi}`, labeled, { fontSize }, { width: 200, height: 24 })
      })
      if (it.parts?.length) {
        for (const part of it.parts) {
          if (part.kind === 'text' && part.text) {
            pushText(out, `block.${block.id}.item.${it.id}.part.${part.id}.text`, part.text, { fontSize }, { width: 200, height: 24 })
          } else if (part.kind === 'blank') {
            pushText(out, `block.${block.id}.item.${it.id}.part.${part.id}.blank`, part.text || '______', { fontSize }, { width: 80, height: 24 })
          } else if (part.kind === 'svg' && part.svg) {
            const size = resolveFigureSize({
              figureScale: scale,
              figureWidthPx: part.figureWidthPx,
              aspect: aspectFromSvg(part.svg),
              kind: 'svg',
            })
            out.push({
              sourceRef: `block.${block.id}.item.${it.id}.part.${part.id}.svg`,
              kind: 'svg',
              content: '',
              svg: part.svg,
              approx: size,
            })
          } else if (part.kind === 'image' && part.imageDataUrl) {
            const size = resolveFigureSize({
              figureScale: scale,
              figureWidthPx: part.figureWidthPx,
              kind: 'raster',
            })
            out.push({
              sourceRef: `block.${block.id}.item.${it.id}.part.${part.id}.image`,
              kind: 'image',
              content: '',
              imageDataUrl: part.imageDataUrl,
              approx: size,
            })
          }
        }
      }
      if (it.imageDataUrl && prefersRasterDisplay(it)) {
        const size = resolveFigureSize({
          figureScale: scale,
          figureWidthPx: it.figureWidthPx,
          kind: 'raster',
        })
        out.push({
          sourceRef: `block.${block.id}.item.${it.id}.image`,
          kind: 'image',
          content: '',
          imageDataUrl: it.imageDataUrl,
          approx: size,
        })
      } else if (it.svg) {
        const size = resolveFigureSize({
          figureScale: scale,
          figureWidthPx: it.figureWidthPx,
          aspect: aspectFromSvg(it.svg),
          kind: 'svg',
        })
        out.push({
          sourceRef: `block.${block.id}.item.${it.id}.svg`,
          kind: 'svg',
          content: '',
          svg: it.svg,
          approx: size,
        })
      }
    })
    return
  }

  // 图形类：每张图一个框；旁注文字另框
  for (const { key, svg } of blockFigureEntries(block)) {
    const w = blockFigureWidth(block, key)
    const size = resolveFigureSize({
      figureScale: scale,
      figureWidthPx: w,
      aspect: aspectFromSvg(svg),
      kind: 'svg',
    })
    out.push({
      sourceRef: `block.${block.id}.figure.${key}`,
      kind: 'svg',
      content: '',
      svg,
      approx: size,
    })
  }

  if (block.type === 'solids') {
    for (const q of block.questions) {
      pushText(out, `block.${block.id}.question.${q.id}.text`, q.text, { fontSize }, { width: 480, height: 26 })
    }
  }
  if (block.type === 'blocks') {
    for (const it of block.items) {
      pushText(out, `block.${block.id}.item.${it.id}.prompt`, it.prompt, { fontSize }, { width: 200, height: 24 })
    }
  }
  if (block.type === 'shapes') {
    for (const it of block.items) {
      pushText(out, `block.${block.id}.item.${it.id}.prompt`, it.prompt, { fontSize }, { width: 200, height: 24 })
    }
  }
  if (block.type === 'graphics' && block.prompt) {
    pushText(out, `block.${block.id}.prompt`, block.prompt, { fontSize }, { width: 480, height: 26 })
  }
  if (block.type === 'blocks-match') {
    block.labels.forEach((lab, i) => {
      pushText(out, `block.${block.id}.label.${i}`, lab, { fontSize }, { width: 80, height: 22 })
    })
  }
  if (block.type === 'compose') {
    block.optionLabels.forEach((lab, i) => {
      pushText(out, `block.${block.id}.optionLabel.${i}`, lab, { fontSize }, { width: 80, height: 22 })
    })
  }
  if (block.type === 'packaging') {
    block.itemLabels.forEach((lab, i) => {
      pushText(out, `block.${block.id}.itemLabel.${i}`, lab, { fontSize }, { width: 80, height: 22 })
    })
    block.boxLabels.forEach((lab, i) => {
      pushText(out, `block.${block.id}.boxLabel.${i}`, lab, { fontSize }, { width: 80, height: 22 })
    })
  }
}


/** CJK/全角友好的文字宽度估算（无 DOM 时兜底） */
export function estimateTextWidthPx(text: string, fontSize = 14): number {
  let w = 0
  for (const ch of text) {
    const cp = ch.codePointAt(0) || 0
    if (
      ch === '□' ||
      ch === '○' ||
      ch === '＋' ||
      ch === '－' ||
      ch === '×' ||
      ch === '÷' ||
      ch === '＝' ||
      (cp >= 0x2e80 && cp <= 0x9fff) ||
      (cp >= 0xf900 && cp <= 0xfaff) ||
      (cp >= 0xff00 && cp <= 0xffef)
    ) {
      w += fontSize
    } else if (cp <= 0x7f) {
      w += fontSize * 0.56
    } else {
      w += fontSize * 0.85
    }
  }
  return Math.ceil(w + 6)
}

/**
 * 选择题同行选项按文字宽重排，保证选项之间有间隙且文字不画进邻居。
 * 仅处理 sourceRef 以 .option.N 结尾的测量。
 */
export function relayoutOptionRowMeasures(measures: FlowMeasure[], gapPx = 14): FlowMeasure[] {
  const isOpt = (m: FlowMeasure) => /\.option\.\d+$/.test(m.sourceRef)
  const opts = measures.filter(isOpt)
  const rest = measures.filter((m) => !isOpt(m))
  if (opts.length < 2) return measures

  const byPage = new Map<number, FlowMeasure[]>()
  for (const m of opts) {
    const pi = m.pageIndex || 0
    if (!byPage.has(pi)) byPage.set(pi, [])
    byPage.get(pi)!.push({ ...m })
  }

  const outOpts: FlowMeasure[] = []
  for (const list of byPage.values()) {
    const sorted = list.slice().sort((a, b) => a.y - b.y || a.x - b.x)
    const used = new Set<FlowMeasure>()
    for (const seed of sorted) {
      if (used.has(seed)) continue
      const row = sorted.filter(
        (o) =>
          !used.has(o) &&
          Math.abs(o.y - seed.y) <= Math.max(6, Math.min(seed.height, o.height) * 0.75),
      )
      row.sort((a, b) => a.x - b.x)
      // 同一大题连续选项簇：相邻不太远
      const cluster: FlowMeasure[] = [row[0]]
      for (let i = 1; i < row.length; i++) {
        const prev = cluster[cluster.length - 1]
        const gap = row[i].x - (prev.x + prev.width)
        if (gap <= 40) cluster.push(row[i])
        else break
      }
      for (const c of cluster) used.add(c)
      if (cluster.length === 1) {
        const only = cluster[0]
        const fs = only.fontSize || 14
        const need = Math.max(
          only.width,
          only.naturalWidth || 0,
          only.measuredTextWidth || 0,
          estimateTextWidthPx(String(only.content || ''), fs),
        )
        only.width = need
        outOpts.push(only)
        continue
      }
      let x = cluster[0].x
      const y = Math.min(...cluster.map((c) => c.y))
      const h = Math.max(...cluster.map((c) => c.height))
      for (const c of cluster) {
        const fs = c.fontSize || 14
        const need = Math.max(
          c.width,
          c.naturalWidth || 0,
          c.measuredTextWidth || 0,
          estimateTextWidthPx(String(c.content || ''), fs),
        )
        c.x = x
        c.y = y
        c.width = need
        c.height = Math.max(c.height, h, Math.ceil(fs * 1.45))
        x += need + gapPx
        outOpts.push(c)
      }
    }
    for (const o of sorted) if (!used.has(o)) outOpts.push(o)
  }
  return [...rest, ...outOpts]
}

/**
 * 将 DOM 实测尺寸扩到自然绘出尺寸（scrollWidth/Height）。
 * 不改 left/top；宽度不超过同行右侧邻居左缘（保留 2px 间隙）。
 * 画布装饰边框改用 inset box-shadow，不再从内容区扣边框。
 */
export function expandFlowMeasures(measures: FlowMeasure[]): FlowMeasure[] {
  if (!measures.length) return measures
  const byPage = new Map<number, FlowMeasure[]>()
  for (const m of measures) {
    const pi = m.pageIndex || 0
    if (!byPage.has(pi)) byPage.set(pi, [])
    byPage.get(pi)!.push({ ...m })
  }
  const out: FlowMeasure[] = []
  for (const list of byPage.values()) {
    const sorted = list.slice().sort((a, b) => a.y - b.y || a.x - b.x)
    for (let i = 0; i < sorted.length; i++) {
      const m = sorted[i]
      const naturalW = Math.max(m.width, m.naturalWidth ?? 0)
      const naturalH = Math.max(m.height, m.naturalHeight ?? 0)
      const next = sorted
        .filter(
          (o, j) =>
            j !== i &&
            Math.abs(o.y - m.y) <= Math.max(6, Math.min(m.height, o.height) * 0.75) &&
            o.x > m.x + 1,
        )
        .sort((a, b) => a.x - b.x)[0]
      let width = naturalW
      if (next) {
        const cap = Math.max(m.width, next.x - m.x - 2)
        width = Math.min(naturalW, cap)
      }
      width = Math.max(m.width, width)
      let height = Math.max(m.height, naturalH)
      const fs = m.fontSize || 14
      const text = String(m.content || '')
      if (text && !text.includes('\n')) {
        height = Math.max(height, Math.ceil(fs * 1.45), fs + 8)
      }
      m.width = width
      m.height = height
      out.push(m)
    }
  }
  return out
}

/**
 * 用 DOM 测量结果写入/更新 canvasBoxes，并开启 canvasLayout。
 * 已 userPlaced 的框只更新内容与媒体，不改位置尺寸。
 */
export function applyFlowMeasures(paper: PaperDocument, measures: FlowMeasure[]): CanvasTextBox[] {
  const { boxes } = ensureCanvas(paper)
  const descs = new Map(listFlowTextElements(paper).map((d) => [d.sourceRef, d]))
  const seen = new Set<string>()
  const expanded = relayoutOptionRowMeasures(expandFlowMeasures(measures))

  for (const m of expanded) {
    seen.add(m.sourceRef)
    const desc = descs.get(m.sourceRef)
    const existing = boxes.find((b) => b.sourceRef === m.sourceRef)
    // 预览 DOM 文案优先（含题号、□、选项字母）；模型内容作回退
    const content =
      (m.content && String(m.content).trim()
        ? m.content
        : desc?.content ?? existing?.content) ??
      ''
    const kind = m.kind || desc?.kind || existing?.kind || 'text'
    if (existing) {
      if (!existing.userPlaced) {
        existing.x = Math.round(m.x)
        existing.y = Math.round(m.y)
        let w = Math.max(16, Math.round(m.width))
        let h = Math.max(14, Math.round(m.height))
        // 大题/标题略加宽，避免尾部被裁切
        if (m.sourceRef === 'meta.title' || m.sourceRef.includes('.title')) {
          w = Math.max(w, Math.min(560, w + 12))
          h = Math.max(h, 28)
        }
        existing.width = w
        existing.height = h
        existing.pageIndex = m.pageIndex
      }
      existing.content = content
      existing.kind = kind
      if (m.svg || desc?.svg) existing.svg = m.svg || desc?.svg
      if (m.imageDataUrl || desc?.imageDataUrl) existing.imageDataUrl = m.imageDataUrl || desc?.imageDataUrl
      existing.fromFlow = true
      if (!existing.style) existing.style = {}
      if (m.fontSize) existing.style.fontSize = m.fontSize
      if (m.fontWeight != null) existing.style.fontWeight = m.fontWeight
      if (m.textAlign) existing.style.textAlign = m.textAlign
      continue
    }
    let bw = Math.max(16, Math.round(m.width))
    let bh = Math.max(14, Math.round(m.height))
    if (m.sourceRef === 'meta.title' || m.sourceRef.includes('.title')) {
      bw = Math.max(bw, Math.min(560, bw + 12))
      bh = Math.max(bh, 28)
    }
    boxes.push(
      createTextBox({
        kind,
        content,
        x: Math.round(m.x),
        y: Math.round(m.y),
        width: bw,
        height: bh,
        pageIndex: m.pageIndex,
        svg: m.svg || desc?.svg,
        imageDataUrl: m.imageDataUrl || desc?.imageDataUrl,
        sourceRef: m.sourceRef,
        fromFlow: true,
        style: {
          fontSize: m.fontSize || desc?.style?.fontSize || paper.meta.fontSize || 14,
          fontWeight: m.fontWeight ?? desc?.style?.fontWeight,
          textAlign: m.textAlign || desc?.style?.textAlign || 'left',
          showBorder: true,
        },
      }),
    )
  }

  // 保留用户自由框；fromFlow 仅保留仍存在于试卷描述中的
  paper.canvasBoxes = (paper.canvasBoxes || []).filter((b) => {
    if (!b.fromFlow || !b.sourceRef) return true
    return descs.has(b.sourceRef)
  })

  paper.meta.canvasLayout = true
  return paper.canvasBoxes
}

/** 无 DOM 时按估算生成初始框（测试/导出兜底） */
export function seedCanvasFromFlowApprox(paper: PaperDocument, pageWidth = 182 * 3.78): void {
  if (paper.canvasBoxes?.some((b) => b.fromFlow || b.userPlaced)) {
    paper.meta.canvasLayout = true
    return
  }
  const descs = listFlowTextElements(paper)
  ensureCanvas(paper)
  let y = 8
  let pageIndex = 0
  const pageH = 268 * 3.78
  for (const d of descs) {
    const w = Math.min(pageWidth - 16, d.approx?.width || 400)
    const h = d.approx?.height || 28
    if (y + h > pageH) {
      pageIndex += 1
      y = 8
    }
    paper.canvasBoxes!.push(
      createTextBox({
        kind: d.kind,
        content: d.content,
        x: d.style?.textAlign === 'center' ? Math.max(0, (pageWidth - w) / 2) : 8,
        y,
        width: w,
        height: h,
        pageIndex,
        svg: d.svg,
        imageDataUrl: d.imageDataUrl,
        sourceRef: d.sourceRef,
        fromFlow: true,
        style: { ...(d.style || {}), showBorder: true },
      }),
    )
    y += h + 8
  }
  paper.meta.canvasLayout = true
}

/** canvasLayout 已开启后：同步内容、补新框、删旧框（不再用 DOM 测位置） */
export function refreshFlowBoxContents(paper: PaperDocument): void {
  const descs = listFlowTextElements(paper)
  const { boxes } = ensureCanvas(paper)
  const byRef = new Map(boxes.filter((b) => b.sourceRef).map((b) => [b.sourceRef!, b]))
  const descMap = new Map(descs.map((d) => [d.sourceRef, d]))

  for (const d of descs) {
    const existing = byRef.get(d.sourceRef)
    if (existing) {
      if (d.kind === 'text' || d.kind === 'blank') existing.content = d.content
      if (d.svg) existing.svg = d.svg
      if (d.imageDataUrl) existing.imageDataUrl = d.imageDataUrl
      existing.kind = d.kind
      continue
    }
    const last = boxes[boxes.length - 1]
    const y = last ? last.y + last.height + 10 : 40
    const pageIndex = last?.pageIndex ?? 0
    boxes.push(
      createTextBox({
        kind: d.kind,
        content: d.content,
        x: 24,
        y: Math.min(y, 900),
        width: d.approx?.width || 220,
        height: d.approx?.height || 36,
        pageIndex,
        svg: d.svg,
        imageDataUrl: d.imageDataUrl,
        sourceRef: d.sourceRef,
        fromFlow: true,
        style: { ...(d.style || {}), showBorder: true },
      }),
    )
  }

  paper.canvasBoxes = boxes.filter((b) => {
    if (!b.fromFlow || !b.sourceRef) return true
    return descMap.has(b.sourceRef)
  })
  paper.meta.canvasLayout = true
}

/** 文本框内容写回试卷模型 */
export function syncCanvasBoxToPaper(paper: PaperDocument, box: CanvasTextBox): void {
  const ref = box.sourceRef
  if (!ref) return

  if (ref === 'meta.title') {
    paper.meta.title = box.content
    return
  }
  if (ref === 'meta.school') {
    paper.meta.school = stripLabel(box.content, '学校')
    return
  }
  if (ref === 'meta.className') {
    paper.meta.className = stripLabel(box.content, '班级')
    return
  }
  if (ref === 'meta.studentName') {
    paper.meta.studentName = stripLabel(box.content, '姓名')
    return
  }
  if (ref === 'meta.date') {
    paper.meta.date = stripLabel(box.content, '日期')
    return
  }
  if (ref === 'meta.totalScore') {
    paper.meta.totalScore = stripLabel(box.content, '满分')
    return
  }


  const chromeRef = ref.match(/^chrome\.(firstHeader|continueHeader|firstFooter|continueFooter)\.(left|center|right)$/)
  if (chromeRef) {
    const chrome = ensureChrome(paper.meta)
    paper.meta.chrome = chrome
    const line = chrome[chromeRef[1] as 'firstHeader' | 'continueHeader' | 'firstFooter' | 'continueFooter']
    line[chromeRef[2] as 'left' | 'center' | 'right'] = box.content
    return
  }


  const secTitle = ref.match(/^section\.([^.]+)\.title$/)
  if (secTitle) {
    const sec = paper.sections?.find((s) => s.id === secTitle[1])
    if (sec) sec.title = stripSectionNumber(box.content)
    return
  }

  const blockTitle = ref.match(/^block\.([^.]+)\.title$/)
  if (blockTitle) {
    const block = paper.blocks.find((b) => b.id === blockTitle[1])
    if (block) block.title = stripSectionNumber(box.content)
    return
  }

  const stem = ref.match(/^block\.([^.]+)\.stem$/)
  if (stem) {
    const block = paper.blocks.find((b) => b.id === stem[1])
    if (block) block.stem = box.content
    return
  }

  const mental = ref.match(/^block\.([^.]+)\.item\.([^.]+)\.text$/)
  if (mental) {
    const block = paper.blocks.find((b) => b.id === mental[1]) as MentalBlock | undefined
    const it = block?.type === 'mental' ? block.items.find((x) => x.id === mental[2]) : undefined
    if (it) it.text = stripItemNumber(box.content)
    return
  }

  const customStem = ref.match(/^block\.([^.]+)\.item\.([^.]+)\.stem$/)
  if (customStem) {
    const block = paper.blocks.find((b) => b.id === customStem[1]) as CustomBlock | undefined
    const it = block?.type === 'custom' ? block.items.find((x) => x.id === customStem[2]) : undefined
    if (it) it.stem = stripItemNumber(box.content)
    return
  }

  const opt = ref.match(/^block\.([^.]+)\.item\.([^.]+)\.option\.(\d+)$/)
  if (opt) {
    const block = paper.blocks.find((b) => b.id === opt[1]) as CustomBlock | undefined
    const it = block?.type === 'custom' ? block.items.find((x) => x.id === opt[2]) : undefined
    if (it) {
      if (!it.options) it.options = []
      it.options[Number(opt[3])] = stripOptionMark(box.content)
    }
    return
  }

  const qtext = ref.match(/^block\.([^.]+)\.question\.([^.]+)\.text$/)
  if (qtext) {
    const block = paper.blocks.find((b) => b.id === qtext[1])
    if (block && block.type === 'solids') {
      const q = block.questions.find((x) => x.id === qtext[2])
      if (q) q.text = box.content
    }
    return
  }

  const prompt = ref.match(/^block\.([^.]+)\.item\.([^.]+)\.prompt$/)
  if (prompt) {
    const block = paper.blocks.find((b) => b.id === prompt[1])
    if (block && (block.type === 'blocks' || block.type === 'shapes')) {
      const it = block.items.find((x) => x.id === prompt[2]) as { prompt?: string } | undefined
      if (it && 'prompt' in it) it.prompt = box.content
    }
    return
  }

  const gprompt = ref.match(/^block\.([^.]+)\.prompt$/)
  if (gprompt) {
    const block = paper.blocks.find((b) => b.id === gprompt[1])
    if (block && block.type === 'graphics') block.prompt = box.content
  }
}

function stripLabel(text: string, label: string): string {
  return text.replace(new RegExp(`^${label}[:：]?\s*`), '').replace(/_/g, '').trim()
}

function stripItemNumber(text: string): string {
  return String(text || '').replace(/^\d+\.\s*/, '').trim()
}

function stripOptionMark(text: string): string {
  return String(text || '')
    .replace(/□\s*$/u, '')
    .replace(/^[A-Z]\.\s*/, '')
    .trim()
}

function stripSectionNumber(text: string): string {
  return text
    .replace(/^[一二三四五六七八九十]+[、.．]\s*/, '')
    .replace(/^\d+[、.．]\s*/, '')
    .replace(/（\d+分）\.?/g, '')
    .replace(/[。．.]+$/g, '')
    .trim()
}

/** 实测覆盖率：用于决定是否切换 canvasLayout（避免半套框毁掉原排版） */
export function measureCoverage(paper: PaperDocument, measures: FlowMeasure[]): number {
  const descs = listFlowTextElements(paper)
  if (!descs.length) return 1
  const got = new Set(measures.map((m) => m.sourceRef))
  return descs.filter((d) => got.has(d.sourceRef)).length / descs.length
}

export function markUserPlaced(paper: PaperDocument, ids: string[]): void {
  const set = new Set(ids)
  for (const b of paper.canvasBoxes || []) {
    if (set.has(b.id)) b.userPlaced = true
  }
}
