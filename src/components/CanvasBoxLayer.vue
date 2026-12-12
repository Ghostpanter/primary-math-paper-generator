<template>
  <div
    class="canvas-layer"
    :class="{ selecting: marquee, interactive: interactiveBackdrop }"
    @mousedown.self="onLayerMouseDown"
  >
    <div
      v-for="box in boxes"
      :key="box.id"
      class="canvas-box"
      :class="{
        selected: selectedIds.includes(box.id),
        grouped: !!box.groupId,
        blank: box.kind === 'blank',
        editing: editingId === box.id,
      }"
      :style="boxStyle(box)"
      :data-box-id="box.id"
      @mousedown.stop="onBoxMouseDown($event, box)"
      @dblclick.stop="startEdit(box)"
    >
      <div
        v-if="box.kind === 'text' || box.kind === 'blank'"
        class="box-content"
        :class="{ 'single-line': isSingleLineBox(box) }"
        :contenteditable="editingId === box.id"
        spellcheck="false"
        @blur="onContentBlur(box, $event)"
        @keydown.stop="onContentKeydown($event, box)"
        v-text="box.content"
      ></div>
      <div v-else-if="box.kind === 'svg' && box.svg" class="box-media" v-html="box.svg"></div>
      <img
        v-else-if="box.kind === 'image' && box.imageDataUrl"
        class="box-media-img"
        :src="box.imageDataUrl"
        alt=""
        draggable="false"
      />
      <div v-else class="box-content" v-text="box.content || '[图]'"></div>

      <template v-if="selectedIds.includes(box.id) && editingId !== box.id">
        <span
          v-for="h in handles"
          :key="h"
          class="box-handle"
          :data-handle="h"
          @mousedown.stop="onResizeStart($event, box, h)"
        ></span>
      </template>
    </div>

    <div
      v-if="marquee"
      class="marquee"
      :style="{
        left: marquee.left + 'px',
        top: marquee.top + 'px',
        width: marquee.width + 'px',
        height: marquee.height + 'px',
      }"
    ></div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import type { CanvasTextBox } from '../types/paper'

const props = withDefaults(
  defineProps<{
    boxes: CanvasTextBox[]
    selectedIds: string[]
    pageIndex: number
    /** 空白画布/框选模式：层背景可接收鼠标以框选 */
    interactiveBackdrop?: boolean
  }>(),
  { interactiveBackdrop: false },
)

const emit = defineEmits<{
  select: [ids: string[], additive: boolean]
  update: [id: string, patch: Partial<CanvasTextBox>]
  move: [ids: string[], dx: number, dy: number]
  'clear-select': []
}>()

const handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const
type Handle = (typeof handles)[number]

const editingId = ref<string | null>(null)
const marquee = ref<{ left: number; top: number; width: number; height: number; x0: number; y0: number } | null>(null)

let drag: null | {
  mode: 'move' | 'resize'
  ids: string[]
  startX: number
  startY: number
  origin: Map<string, { x: number; y: number; width: number; height: number }>
  handle?: Handle
} = null

watch(
  () => props.selectedIds.slice(),
  (ids) => {
    if (editingId.value && !ids.includes(editingId.value)) editingId.value = null
  },
)

function isSingleLineBox(box: CanvasTextBox): boolean {
  const fs = box.style?.fontSize ?? 14
  // 高度只够一行，或短选项/题号行
  if ((box.height || 0) <= fs * 1.85) return true
  const t = String(box.content || '')
  if (t && !t.includes('\n') && t.length <= 24 && (box.width || 0) < 200) return true
  return false
}

function boxStyle(box: CanvasTextBox): Record<string, string> {
  const s = box.style || {}
  const showBorder = s.showBorder !== false
  return {
    left: box.x + 'px',
    top: box.y + 'px',
    width: box.width + 'px',
    height: box.height + 'px',
    zIndex: String(box.zIndex ?? 1),
    fontSize: (s.fontSize ?? 14) + 'px',
    fontFamily: s.fontFamily || 'inherit',
    fontWeight: String(s.fontWeight ?? 400),
    textAlign: s.textAlign || 'left',
    color: s.color || 'inherit',
    lineHeight: s.lineHeight != null ? String(s.lineHeight) : '1.35',
    background: s.background || 'transparent',
    '--tb-border-shadow': showBorder ? 'inset 0 0 0 1px #90caf9' : 'none',
  }
}

function startEdit(box: CanvasTextBox) {
  if (box.kind !== 'text' && box.kind !== 'blank') return
  editingId.value = box.id
  if (!props.selectedIds.includes(box.id)) {
    emit('select', [box.id], false)
  }
}

function onContentBlur(box: CanvasTextBox, ev: FocusEvent) {
  const el = ev.target as HTMLElement
  const text = el.innerText.replace(/ /g, ' ')
  if (text !== box.content) emit('update', box.id, { content: text })
  editingId.value = null
}

function onContentKeydown(ev: KeyboardEvent, _box: CanvasTextBox) {
  if (ev.key === 'Escape') {
    ;(ev.target as HTMLElement).blur()
  }
  // 编辑时不把 Delete 冒泡到删除框
  ev.stopPropagation()
}

function onBoxMouseDown(ev: MouseEvent, box: CanvasTextBox) {
  if (editingId.value === box.id) return
  if (ev.button !== 0) return
  const additive = ev.shiftKey || ev.ctrlKey || ev.metaKey
  let ids = props.selectedIds.includes(box.id) && !additive
    ? [...props.selectedIds]
    : additive
      ? props.selectedIds.includes(box.id)
        ? props.selectedIds.filter((id) => id !== box.id)
        : [...props.selectedIds, box.id]
      : [box.id]
  // 若点的是已选中之一，保持多选以便整组拖动
  if (!additive && props.selectedIds.includes(box.id) && props.selectedIds.length > 1) {
    ids = [...props.selectedIds]
  }
  emit('select', ids, additive)

  const origin = new Map<string, { x: number; y: number; width: number; height: number }>()
  for (const b of props.boxes) {
    if (ids.includes(b.id)) origin.set(b.id, { x: b.x, y: b.y, width: b.width, height: b.height })
  }
  drag = {
    mode: 'move',
    ids,
    startX: ev.clientX,
    startY: ev.clientY,
    origin,
  }
  window.addEventListener('mousemove', onWindowMove)
  window.addEventListener('mouseup', onWindowUp)
}

function onResizeStart(ev: MouseEvent, box: CanvasTextBox, handle: Handle) {
  if (ev.button !== 0) return
  const ids = [box.id]
  if (!props.selectedIds.includes(box.id)) emit('select', ids, false)
  drag = {
    mode: 'resize',
    ids,
    startX: ev.clientX,
    startY: ev.clientY,
    origin: new Map([[box.id, { x: box.x, y: box.y, width: box.width, height: box.height }]]),
    handle,
  }
  window.addEventListener('mousemove', onWindowMove)
  window.addEventListener('mouseup', onWindowUp)
}

function onWindowMove(ev: MouseEvent) {
  if (!drag) return
  const dx = ev.clientX - drag.startX
  const dy = ev.clientY - drag.startY
  if (drag.mode === 'move') {
    for (const id of drag.ids) {
      const o = drag.origin.get(id)
      if (!o) continue
      emit('update', id, { x: Math.round(o.x + dx), y: Math.round(o.y + dy) })
    }
    return
  }
  const id = drag.ids[0]
  const o = drag.origin.get(id)
  if (!o || !drag.handle) return
  let { x, y, width, height } = o
  const h = drag.handle
  const minW = 24
  const minH = 18
  if (h.includes('e')) width = Math.max(minW, o.width + dx)
  if (h.includes('s')) height = Math.max(minH, o.height + dy)
  if (h.includes('w')) {
    width = Math.max(minW, o.width - dx)
    x = o.x + (o.width - width)
  }
  if (h.includes('n')) {
    height = Math.max(minH, o.height - dy)
    y = o.y + (o.height - height)
  }
  emit('update', id, { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) })
}

function onWindowUp() {
  drag = null
  window.removeEventListener('mousemove', onWindowMove)
  window.removeEventListener('mouseup', onWindowUp)
}

function onLayerMouseDown(ev: MouseEvent) {
  if (ev.button !== 0) return
  if (!props.interactiveBackdrop && !(ev.altKey || ev.metaKey)) {
    // 非框选模式：点空白交给下层试卷流
    emit('clear-select')
    return
  }
  editingId.value = null
  if (!ev.shiftKey && !ev.ctrlKey && !ev.metaKey) emit('clear-select')
  const layer = ev.currentTarget as HTMLElement
  const rect = layer.getBoundingClientRect()
  const x0 = ev.clientX - rect.left
  const y0 = ev.clientY - rect.top
  marquee.value = { left: x0, top: y0, width: 0, height: 0, x0, y0 }

  const onMove = (e: MouseEvent) => {
    if (!marquee.value) return
    const x1 = e.clientX - rect.left
    const y1 = e.clientY - rect.top
    marquee.value = {
      x0,
      y0,
      left: Math.min(x0, x1),
      top: Math.min(y0, y1),
      width: Math.abs(x1 - x0),
      height: Math.abs(y1 - y0),
    }
  }
  const onUp = (e: MouseEvent) => {
    window.removeEventListener('mousemove', onMove)
    window.removeEventListener('mouseup', onUp)
    const m = marquee.value
    marquee.value = null
    if (!m || (m.width < 4 && m.height < 4)) return
    const hit = props.boxes
      .filter((b) => {
        const bx2 = b.x + b.width
        const by2 = b.y + b.height
        return b.x < m.left + m.width && bx2 > m.left && b.y < m.top + m.height && by2 > m.top
      })
      .map((b) => b.id)
    emit('select', hit, e.shiftKey || e.ctrlKey || e.metaKey)
  }
  window.addEventListener('mousemove', onMove)
  window.addEventListener('mouseup', onUp)
}

onBeforeUnmount(() => {
  window.removeEventListener('mousemove', onWindowMove)
  window.removeEventListener('mouseup', onWindowUp)
})
</script>

<style scoped>
.canvas-layer {
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: none;
}
.canvas-layer.interactive,
.canvas-layer.selecting {
  pointer-events: auto;
}
.canvas-box {
  pointer-events: auto;
  position: absolute;
  box-sizing: border-box;
  /* inset shadow 不占用宽高，避免 1px 边框挤爆选项/页眉单行 */
  border: none;
  box-shadow: var(--tb-border-shadow, inset 0 0 0 1px #90caf9);
  border-radius: 2px;
  /* 防止窄框文字画进相邻选项；编辑时仍用 visible */
  overflow: hidden;
  background: rgba(255, 255, 255, 0.01);
  cursor: move;
  user-select: none;
}
.canvas-box.blank {
  box-shadow: inset 0 0 0 1px #bdbdbd;
}
.canvas-box.selected {
  box-shadow: inset 0 0 0 1.5px #1976d2, 0 0 0 1px rgba(25, 118, 210, 0.25);
  z-index: 20 !important;
}
.canvas-box.grouped:not(.selected) {
  box-shadow: inset 0 0 0 1px #7e57c2;
}
.box-content {
  width: 100%;
  height: 100%;
  padding: 0;
  box-sizing: border-box;
  outline: none;
  overflow: visible;
  white-space: pre-wrap;
  word-break: keep-all; /* 避免 CJK 在＋/□ 处拆成两行 */
  overflow-wrap: normal;
  line-height: 1.25;
  cursor: text;
}
.box-content.single-line {
  white-space: nowrap;
  word-break: keep-all;
}
.canvas-box.editing {
  overflow: visible;
}
.box-content[contenteditable='true'] {
  user-select: text;
  cursor: text;
  background: #fffde7;
}
.box-media :deep(svg) {
  width: 100%;
  height: 100%;
  display: block;
}
.box-media-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  pointer-events: none;
}
.box-handle {
  position: absolute;
  width: 8px;
  height: 8px;
  background: #1976d2;
  border: 1px solid #fff;
  border-radius: 1px;
  box-shadow: 0 0 1px rgba(0, 0, 0, 0.4);
  z-index: 3;
}
.box-handle[data-handle='nw'] { left: -5px; top: -5px; cursor: nwse-resize; }
.box-handle[data-handle='n'] { left: calc(50% - 4px); top: -5px; cursor: ns-resize; }
.box-handle[data-handle='ne'] { right: -5px; top: -5px; cursor: nesw-resize; }
.box-handle[data-handle='e'] { right: -5px; top: calc(50% - 4px); cursor: ew-resize; }
.box-handle[data-handle='se'] { right: -5px; bottom: -5px; cursor: nwse-resize; }
.box-handle[data-handle='s'] { left: calc(50% - 4px); bottom: -5px; cursor: ns-resize; }
.box-handle[data-handle='sw'] { left: -5px; bottom: -5px; cursor: nesw-resize; }
.box-handle[data-handle='w'] { left: -5px; top: calc(50% - 4px); cursor: ew-resize; }
.marquee {
  position: absolute;
  border: 1px solid #1976d2;
  background: rgba(25, 118, 210, 0.12);
  pointer-events: none;
  z-index: 50;
}
:global(.capturing-export) .canvas-box {
  box-shadow: none !important;
  background: transparent !important;
  overflow: hidden;
}
:global(.capturing-export) .box-handle,
:global(.capturing-export) .marquee {
  display: none !important;
}
@media print {
  .canvas-layer { pointer-events: none; }
  .canvas-box {
    border-color: transparent !important;
    box-shadow: none !important;
    background: transparent !important;
  }
  .box-handle, .marquee { display: none !important; }
}
</style>
