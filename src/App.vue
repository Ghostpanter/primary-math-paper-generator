<template>
  <div class="app">
    <header class="topbar">
      <div class="brand">
        <strong>小学数学试卷生成器</strong>
        <span class="ver">v1.0.0</span>
      </div>
      <div class="actions">
        <button type="button" @click="newPaper">新建</button>
        <button type="button" @click="openPaper">打开</button>
        <button type="button" @click="savePaper">保存</button>
        <button type="button" class="primary" @click="exportPdf">导出 PDF</button>
        <button type="button" @click="exportWord">导出 Word</button>
      </div>
      <div v-if="status" class="status">{{ status }}</div>
    </header>

    <div class="layout">
      <aside class="left panel">
        <h3>题型生成</h3>

        <details open class="gen-card">
          <summary>口算题</summary>
          <div class="field">
            <label>运算</label>
            <div class="checks">
              <label v-for="op in allOps" :key="op"><input v-model="mentalForm.ops" type="checkbox" :value="op" /> {{ op }}</label>
            </div>
          </div>
          <div class="row2">
            <label>最小 <input v-model.number="mentalForm.min" type="number" min="0" /></label>
            <label>最大 <input v-model.number="mentalForm.max" type="number" min="1" /></label>
          </div>
          <div class="row2">
            <label>题量 <input v-model.number="mentalForm.count" type="number" min="1" max="100" /></label>
            <label>列数 <input v-model.number="mentalForm.columns" type="number" min="1" max="6" /></label>
          </div>
          <div class="field">
            <label>加法进位</label>
            <select v-model="mentalForm.carry">
              <option value="any">不限</option>
              <option value="yes">必须进位</option>
              <option value="no">不进位</option>
            </select>
          </div>
          <div class="field">
            <label>减法退位</label>
            <select v-model="mentalForm.borrow">
              <option value="any">不限</option>
              <option value="yes">必须退位</option>
              <option value="no">不退位</option>
            </select>
          </div>
          <div class="row2">
            <label>乘除上限 <input v-model.number="mentalForm.mulMax" type="number" min="1" max="99" /></label>
            <label class="check"><input v-model="mentalForm.divExact" type="checkbox" /> 整除</label>
          </div>
          <button type="button" class="add-btn" @click="addMental">生成并加入试卷</button>
        </details>

        <details class="gen-card">
          <summary>积木题</summary>
          <div class="row2">
            <label>题量 <input v-model.number="blocksForm.count" type="number" min="1" max="20" /></label>
            <label>块数下限 <input v-model.number="blocksForm.minCubes" type="number" min="1" /></label>
          </div>
          <div class="field">
            <label>块数上限 <input v-model.number="blocksForm.maxCubes" type="number" min="2" /></label>
          </div>
          <button type="button" class="add-btn" @click="addBlocks">生成并加入试卷</button>
        </details>

        <details class="gen-card">
          <summary>图形识别</summary>
          <div class="field">
            <label>模式</label>
            <select v-model="shapesForm.mode">
              <option value="name">说出形状名称</option>
              <option value="count">数一数某种图形</option>
            </select>
          </div>
          <div class="field">
            <label>题量 <input v-model.number="shapesForm.count" type="number" min="1" max="20" /></label>
          </div>
          <button type="button" class="add-btn" @click="addShapes">生成并加入试卷</button>
        </details>

        <details class="gen-card">
          <summary>矢量图形插入</summary>
          <div class="field">
            <label>类型</label>
            <select v-model="gfxKind">
              <option value="clock">钟表</option>
              <option value="grid">方格纸</option>
              <option value="number-line">数轴</option>
              <option value="blank-axes">坐标系</option>
            </select>
          </div>
          <template v-if="gfxKind === 'clock'">
            <div class="row2">
              <label>时 <input v-model.number="gfxHour" type="number" min="0" max="23" /></label>
              <label>分 <input v-model.number="gfxMinute" type="number" min="0" max="59" step="5" /></label>
            </div>
          </template>
          <template v-else-if="gfxKind === 'grid'">
            <div class="row2">
              <label>行 <input v-model.number="gfxRows" type="number" min="2" max="20" /></label>
              <label>列 <input v-model.number="gfxCols" type="number" min="2" max="20" /></label>
            </div>
          </template>
          <template v-else-if="gfxKind === 'number-line'">
            <div class="row2">
              <label>最小 <input v-model.number="gfxAxisMin" type="number" /></label>
              <label>最大 <input v-model.number="gfxAxisMax" type="number" /></label>
            </div>
          </template>
          <button type="button" class="add-btn" @click="addGraphic">插入图形</button>
        </details>

        <h3 class="mt">快捷加入</h3>
        <draggable
          :list="palette"
          :group="{ name: 'paper', pull: 'clone', put: false }"
          :clone="clonePalette"
          item-key="key"
          :sort="false"
          class="palette"
        >
          <template #item="{ element }">
            <div class="palette-item">{{ element.label }}</div>
          </template>
        </draggable>
      </aside>

      <main class="center">
        <PaperPreview
          :paper="paper"
          :editing-item-id="editingItemId"
          @select="selectedId = $event"
          @edit="openBlockEditor"
          @regen="regenBlock"
          @remove="removeBlock"
          @reorder="onReorder"
          @edit-item="editingItemId = $event"
          @stop-edit-item="editingItemId = null"
          @update-mental-text="updateMentalText"
        />
      </main>

      <aside class="right panel">
        <h3>试卷属性</h3>
        <label class="field">标题 <input v-model="paper.meta.title" type="text" /></label>
        <label class="field">学校 <input v-model="paper.meta.school" type="text" /></label>
        <label class="field">班级 <input v-model="paper.meta.className" type="text" /></label>
        <label class="field">姓名 <input v-model="paper.meta.studentName" type="text" /></label>
        <label class="field">日期 <input v-model="paper.meta.date" type="date" /></label>
        <label class="field">满分 <input v-model="paper.meta.totalScore" type="text" /></label>
        <label class="field">
          字体
          <select v-model="paper.meta.fontFamily">
            <option>宋体</option>
            <option>楷体</option>
            <option>黑体</option>
            <option>微软雅黑</option>
          </select>
        </label>
        <label class="field">
          字号
          <input v-model.number="paper.meta.fontSize" type="number" min="10" max="28" />
        </label>

        <template v-if="selectedBlock">
          <h3 class="mt">当前题块</h3>
          <label class="field">题块标题 <input v-model="selectedBlock.title" type="text" /></label>
          <label class="field">分值 <input v-model.number="selectedBlock.score" type="number" min="0" /></label>
          <p class="hint">类型：{{ typeLabel(selectedBlock.type) }} · 共 {{ blockItemCount(selectedBlock) }} 题</p>
          <button type="button" @click="regenBlock(selectedBlock.id)">重新生成本题块</button>
          <button type="button" class="danger" @click="removeBlock(selectedBlock.id)">从试卷删除</button>
        </template>
        <p v-else class="hint">点击预览中的题块可在此编辑</p>
      </aside>
    </div>

    <div v-if="editorOpen && selectedBlock" class="modal-mask" @click.self="editorOpen = false">
      <div class="modal">
        <h3>编辑题块 · {{ selectedBlock.title }}</h3>
        <label class="field">标题 <input v-model="selectedBlock.title" /></label>
        <label class="field">分值 <input v-model.number="selectedBlock.score" type="number" /></label>
        <div v-if="selectedBlock.type === 'mental'" class="item-list">
          <div v-for="(it, idx) in selectedBlock.items" :key="it.id" class="edit-row">
            <span>{{ idx + 1 }}.</span>
            <input v-model="it.text" />
            <input v-model="it.answer" class="ans" title="答案" />
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" @click="editorOpen = false">完成</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import draggable from 'vuedraggable'
import PaperPreview from './components/PaperPreview.vue'
import type { GraphicKind, Operator, PaperBlock, PaperDocument } from './types/paper'
import { createEmptyPaper } from './types/paper'
import { createMentalBlock, regenerateMentalBlock } from './generators/mental-math'
import { createBlocksBlock, regenerateBlocksBlock } from './generators/blocks'
import { createShapesBlock, regenerateShapesBlock } from './generators/shapes'
import { createGraphicsBlock } from './generators/graphics'
import { exportPaperToDocxBlob } from './utils/export-word'

const paper = ref<PaperDocument>(createEmptyPaper())
const selectedId = ref<string | null>(null)
const editingItemId = ref<string | null>(null)
const editorOpen = ref(false)
const status = ref('')

const allOps: Operator[] = ['+', '-', '×', '÷']

const mentalForm = reactive({
  ops: ['+', '-'] as Operator[],
  min: 0,
  max: 100,
  count: 20,
  columns: 4,
  carry: 'any' as 'any' | 'yes' | 'no',
  borrow: 'any' as 'any' | 'yes' | 'no',
  mulMax: 9,
  divExact: true,
})

const blocksForm = reactive({ count: 4, minCubes: 4, maxCubes: 12 })
const shapesForm = reactive({ count: 6, mode: 'name' as 'name' | 'count' })
const gfxKind = ref<GraphicKind>('clock')
const gfxHour = ref(3)
const gfxMinute = ref(15)
const gfxRows = ref(8)
const gfxCols = ref(8)
const gfxAxisMin = ref(0)
const gfxAxisMax = ref(10)

const palette = [
  { key: 'mental', label: '口算题（默认）', kind: 'mental' as const },
  { key: 'blocks', label: '积木题（默认）', kind: 'blocks' as const },
  { key: 'shapes', label: '图形识别（默认）', kind: 'shapes' as const },
  { key: 'clock', label: '钟表', kind: 'clock' as const },
]

const selectedBlock = computed(() => paper.value.blocks.find((b) => b.id === selectedId.value) || null)

function triState(v: 'any' | 'yes' | 'no'): boolean | null {
  if (v === 'yes') return true
  if (v === 'no') return false
  return null
}

function flash(msg: string) {
  status.value = msg
  setTimeout(() => {
    if (status.value === msg) status.value = ''
  }, 3200)
}

function addMental() {
  if (!mentalForm.ops.length) {
    flash('请至少选择一种运算')
    return
  }
  const block = createMentalBlock({
    ops: [...mentalForm.ops],
    min: mentalForm.min,
    max: mentalForm.max,
    count: mentalForm.count,
    columns: mentalForm.columns,
    requireCarry: triState(mentalForm.carry),
    requireBorrow: triState(mentalForm.borrow),
    mulMax: mentalForm.mulMax,
    divExact: mentalForm.divExact,
  })
  paper.value.blocks.push(block)
  selectedId.value = block.id
  flash(`已加入口算题 ${block.items.length} 道`)
}

function addBlocks() {
  const block = createBlocksBlock({ ...blocksForm })
  paper.value.blocks.push(block)
  selectedId.value = block.id
  flash(`已加入积木题 ${block.items.length} 道`)
}

function addShapes() {
  const block = createShapesBlock({ count: shapesForm.count, mode: shapesForm.mode })
  paper.value.blocks.push(block)
  selectedId.value = block.id
  flash(`已加入图形题 ${block.items.length} 道`)
}

function addGraphic() {
  const block = createGraphicsBlock(gfxKind.value, {
    hour: gfxHour.value,
    minute: gfxMinute.value,
    rows: gfxRows.value,
    cols: gfxCols.value,
    axisMin: gfxAxisMin.value,
    axisMax: gfxAxisMax.value,
  })
  paper.value.blocks.push(block)
  selectedId.value = block.id
  flash('已插入矢量图形')
}

function clonePalette(item: (typeof palette)[number]): PaperBlock {
  if (item.kind === 'mental') return createMentalBlock()
  if (item.kind === 'blocks') return createBlocksBlock()
  if (item.kind === 'shapes') return createShapesBlock()
  return createGraphicsBlock('clock', { hour: 4, minute: 30 })
}

function onReorder(blocks: PaperBlock[]) {
  paper.value.blocks = blocks
}

function removeBlock(id: string) {
  paper.value.blocks = paper.value.blocks.filter((b) => b.id !== id)
  if (selectedId.value === id) selectedId.value = null
}

function regenBlock(id: string) {
  const idx = paper.value.blocks.findIndex((b) => b.id === id)
  if (idx < 0) return
  const b = paper.value.blocks[idx]
  if (b.type === 'mental') paper.value.blocks[idx] = regenerateMentalBlock(b)
  else if (b.type === 'blocks') paper.value.blocks[idx] = regenerateBlocksBlock(b)
  else if (b.type === 'shapes') paper.value.blocks[idx] = regenerateShapesBlock(b)
  else flash('矢量图形请在左侧重新插入或改参数后插入')
  flash('已重新生成')
}

function openBlockEditor(id: string) {
  selectedId.value = id
  editorOpen.value = true
}

function updateMentalText(blockId: string, itemId: string, text: string) {
  const b = paper.value.blocks.find((x) => x.id === blockId)
  if (!b || b.type !== 'mental') return
  const it = b.items.find((i) => i.id === itemId)
  if (it) it.text = text
}

function typeLabel(t: string) {
  return ({ mental: '口算', blocks: '积木', shapes: '图形识别', graphics: '矢量图形' } as Record<string, string>)[t] || t
}

function blockItemCount(b: PaperBlock) {
  if (b.type === 'graphics') return 1
  return b.items.length
}

function newPaper() {
  if (paper.value.blocks.length && !confirm('新建将清空当前试卷，是否继续？')) return
  paper.value = createEmptyPaper()
  selectedId.value = null
  flash('已新建空白试卷')
}

async function savePaper() {
  const json = JSON.stringify(paper.value, null, 2)
  if (window.electronAPI?.savePaper) {
    const res = await window.electronAPI.savePaper(json, `${paper.value.meta.title || '试卷'}.json`)
    if (res.canceled) return
    if (res.ok) flash(`已保存：${res.path}`)
    else flash(`保存失败：${res.error}`)
    return
  }
  // 浏览器回退
  const blob = new Blob([json], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${paper.value.meta.title || '试卷'}.json`
  a.click()
  URL.revokeObjectURL(a.href)
  flash('已下载试卷 JSON')
}

async function openPaper() {
  if (window.electronAPI?.openPaper) {
    const res = await window.electronAPI.openPaper()
    if (res.canceled) return
    if (!res.ok || !res.content) {
      flash(`打开失败：${res.error}`)
      return
    }
    try {
      const doc = JSON.parse(res.content) as PaperDocument
      if (!doc.meta || !Array.isArray(doc.blocks)) throw new Error('格式无效')
      paper.value = doc
      selectedId.value = null
      flash(`已打开：${res.path}`)
    } catch (e) {
      flash(`解析失败：${e}`)
    }
    return
  }
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'application/json,.json'
  input.onchange = async () => {
    const file = input.files?.[0]
    if (!file) return
    try {
      const doc = JSON.parse(await file.text()) as PaperDocument
      paper.value = doc
      flash(`已打开：${file.name}`)
    } catch (e) {
      flash(`解析失败：${e}`)
    }
  }
  input.click()
}

async function exportPdf() {
  if (window.electronAPI?.exportPdf) {
    const res = await window.electronAPI.exportPdf(`${paper.value.meta.title || '试卷'}.pdf`)
    if (res.canceled) return
    if (res.ok) flash(`PDF 已导出：${res.path}`)
    else flash(`导出失败：${res.error}`)
    return
  }
  flash('浏览器模式：请使用系统打印（Ctrl+P）并选择另存为 PDF')
  window.print()
}

async function exportWord() {
  try {
    flash('正在生成 Word…')
    const blob = await exportPaperToDocxBlob(paper.value)
    const name = `${paper.value.meta.title || '试卷'}.docx`
    if (window.electronAPI?.saveBinary) {
      const buf = await blob.arrayBuffer()
      const bytes = new Uint8Array(buf)
      let binary = ''
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
      const base64 = btoa(binary)
      const res = await window.electronAPI.saveBinary(base64, name, [
        { name: 'Word', extensions: ['docx'] },
      ])
      if (res.canceled) {
        flash('')
        return
      }
      if (res.ok) flash(`Word 已导出：${res.path}`)
      else flash(`导出失败：${res.error}`)
      return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    a.click()
    URL.revokeObjectURL(a.href)
    flash('Word 已下载')
  } catch (e) {
    flash(`Word 导出失败：${e}`)
  }
}
</script>

<style scoped>
.app {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: #eceff1;
}
.topbar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 8px 14px;
  background: #f4f3ef;
  border-bottom: 1px solid #d7d3c8;
}
.brand {
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.ver {
  color: #888;
  font-size: 12px;
}
.actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.actions button,
.panel button,
.modal button {
  padding: 6px 12px;
  border: 1px solid #c5c5c5;
  background: #fff;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
}
.actions button.primary {
  background: #2e7d32;
  color: #fff;
  border-color: #2e7d32;
}
.status {
  margin-left: auto;
  font-size: 13px;
  color: #1565c0;
}
.layout {
  flex: 1;
  display: flex;
  min-height: 0;
}
.panel {
  width: 260px;
  padding: 10px 12px;
  background: #fafafa;
  overflow: auto;
  border-right: 1px solid #e0e0e0;
}
.right {
  border-right: none;
  border-left: 1px solid #e0e0e0;
}
.center {
  flex: 1;
  overflow: auto;
  background: #cfd8dc;
}
.panel h3 {
  margin: 8px 0;
  font-size: 14px;
}
.mt {
  margin-top: 18px !important;
}
.gen-card {
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 8px 10px;
  margin-bottom: 8px;
}
.gen-card summary {
  cursor: pointer;
  font-weight: 600;
  margin-bottom: 6px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 6px 0;
  font-size: 13px;
}
.field input,
.field select,
.edit-row input {
  padding: 4px 6px;
  border: 1px solid #ccc;
  border-radius: 4px;
  font-size: 13px;
}
.row2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  font-size: 13px;
}
.row2 input {
  width: 100%;
  box-sizing: border-box;
  padding: 4px 6px;
  border: 1px solid #ccc;
  border-radius: 4px;
}
.checks {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 10px;
}
.add-btn {
  width: 100%;
  margin-top: 6px;
  background: #e8f5e9 !important;
  border-color: #a5d6a7 !important;
}
.palette-item {
  padding: 8px;
  margin: 4px 0;
  background: #fff;
  border: 1px solid #ddd;
  border-radius: 6px;
  cursor: grab;
  font-size: 13px;
}
.hint {
  font-size: 12px;
  color: #777;
}
.danger {
  color: #c62828 !important;
}
.modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
}
.modal {
  background: #fff;
  width: min(560px, 92vw);
  max-height: 80vh;
  overflow: auto;
  border-radius: 10px;
  padding: 16px;
}
.item-list {
  max-height: 50vh;
  overflow: auto;
}
.edit-row {
  display: flex;
  gap: 6px;
  align-items: center;
  margin: 4px 0;
}
.edit-row input {
  flex: 1;
}
.edit-row .ans {
  width: 72px;
  flex: none;
}
.modal-actions {
  margin-top: 12px;
  text-align: right;
}
</style>
