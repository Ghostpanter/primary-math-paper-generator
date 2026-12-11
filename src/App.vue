<template>
  <div class="app">
    <header class="topbar">
      <div class="brand"><strong>小学数学试卷生成器</strong><span class="ver">v1.1.1</span></div>
      <div class="actions">
        <button type="button" @click="loadSample">载入一年级参考卷</button>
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
        <h3>参考卷题型</h3>
        <button class="add-btn" type="button" @click="add('mental')">口算·直接写出得数</button>
        <button class="add-btn" type="button" @click="add('train')">火车算式</button>
        <button class="add-btn" type="button" @click="add('connect')">算式连一连</button>
        <button class="add-btn" type="button" @click="add('solids')">立体·圈画填</button>
        <button class="add-btn" type="button" @click="add('match')">积木拼合连一连</button>
        <button class="add-btn" type="button" @click="add('compose')">组合图形拆分</button>
        <button class="add-btn" type="button" @click="add('pack')">包装盒匹配</button>
        <button class="add-btn" type="button" @click="add('pattern')">找规律</button>
        <button class="add-btn" type="button" @click="add('layers')">积木分层</button>
        <button class="add-btn" type="button" @click="add('bconnect')">物体与积木连线</button>
        <button class="add-btn" type="button" @click="add('blocks')">数小正方体</button>
        <button class="add-btn" type="button" @click="add('add')">补积木</button>
        <details class="gen-card" open>
          <summary>口算参数</summary>
          <div class="row2">
            <label>最大 <input v-model.number="mental.max" type="number" /></label>
            <label>题量 <input v-model.number="mental.count" type="number" /></label>
          </div>
          <div class="row2">
            <label>列数 <input v-model.number="mental.columns" type="number" /></label>
            <label>连加连减比 <input v-model.number="mental.chainRatio" type="number" min="0" max="1" step="0.1" /></label>
          </div>
        </details>
      </aside>
      <main class="center">
        <PaperPreview
          :paper="paper"
          @select="selectedId = $event"
          @edit="(id) => { selectedId = id; editorOpen = true }"
          @regen="regen"
          @remove="remove"
          @reorder="(b) => (paper.blocks = b)"
        />
      </main>
      <aside class="right panel">
        <h3>试卷属性</h3>
        <label class="field">标题 <input v-model="paper.meta.title" /></label>
        <label class="field">学校 <input v-model="paper.meta.school" /></label>
        <label class="field">班级 <input v-model="paper.meta.className" /></label>
        <label class="field">姓名 <input v-model="paper.meta.studentName" /></label>
        <label class="field">日期 <input v-model="paper.meta.date" type="date" /></label>
        <label class="field">满分 <input v-model="paper.meta.totalScore" /></label>
        <label class="field">字体
          <select v-model="paper.meta.fontFamily">
            <option>宋体</option><option>楷体</option><option>黑体</option><option>微软雅黑</option>
          </select>
        </label>
        <label class="field">字号 <input v-model.number="paper.meta.fontSize" type="number" min="10" max="28" /></label>
        <label class="field check"><input v-model="paper.meta.showPinyin" type="checkbox" /> 显示大题拼音（默认关闭）</label>
        <template v-if="selected">
          <h3 class="mt">当前题块</h3>
          <label class="field">标题 <input v-model="selected.title" /></label>
          <label class="field">拼音 <input v-model="selected.pinyin" :disabled="!paper.meta.showPinyin" /></label>
          <label class="field">分值 <input v-model.number="selected.score" type="number" /></label>
          <p class="hint">{{ selected.type }}</p>
          <button type="button" @click="regen(selected.id)">重新生成</button>
          <button type="button" class="danger" @click="remove(selected.id)">删除</button>
        </template>
      </aside>
    </div>
    <div v-if="editorOpen && selected" class="modal-mask" @click.self="editorOpen = false">
      <div class="modal">
        <h3>编辑</h3>
        <label class="field">标题 <input v-model="selected.title" /></label>
        <label class="field">分值 <input v-model.number="selected.score" type="number" /></label>
        <div v-if="selected.type === 'mental'" class="item-list">
          <div v-for="(it, idx) in selected.items" :key="it.id" class="edit-row">
            <span>{{ idx + 1 }}.</span>
            <input v-model="it.text" />
            <input v-model="it.answer" class="ans" />
          </div>
        </div>
        <div class="modal-actions"><button type="button" @click="editorOpen = false">完成</button></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import PaperPreview from './components/PaperPreview.vue'
import type { PaperBlock, PaperDocument } from './types/paper'
import { createEmptyPaper } from './types/paper'
import { createMentalBlock, regenerateMentalBlock } from './generators/mental-math'
import { createTrainBlock, regenerateTrainBlock } from './generators/train'
import { createConnectBlock, regenerateConnectBlock } from './generators/connect'
import { createBlocksBlock, regenerateBlocksBlock } from './generators/blocks'
import {
  generateSolidsBlock,
  generateBlocksMatchBlock,
  generateBlocksLayersBlock,
  generateBlocksAddBlock,
  generateBlocksConnectBlock,
  generateComposeBlock,
  generatePackagingBlock,
  generatePatternBlock,
} from './generators/grade1-visual'
import { buildReferenceSamplePaper } from './generators/sample-paper'
import { exportPaperToDocxBlob } from './utils/export-word'

const paper = ref<PaperDocument>(createEmptyPaper())
const selectedId = ref<string | null>(null)
const editorOpen = ref(false)
const status = ref('')
const mental = reactive({ max: 10, count: 12, columns: 4, chainRatio: 0.4 })
const selected = computed(() => paper.value.blocks.find((b) => b.id === selectedId.value) || null)

function flash(m: string) {
  status.value = m
  setTimeout(() => { if (status.value === m) status.value = '' }, 3200)
}
function push(b: PaperBlock) {
  paper.value.blocks.push(b)
  selectedId.value = b.id
}

function add(kind: string) {
  const seed = Date.now()
  switch (kind) {
    case 'mental':
      push(createMentalBlock({ max: mental.max, count: mental.count, columns: mental.columns, chainRatio: mental.chainRatio, ops: ['+', '-'], min: 0, seed }))
      break
    case 'train':
      push(createTrainBlock({ seed }))
      break
    case 'connect':
      push(createConnectBlock({ seed }))
      break
    case 'solids':
      push(generateSolidsBlock({ seed }))
      break
    case 'match':
      push(generateBlocksMatchBlock({ seed }))
      break
    case 'compose':
      push(generateComposeBlock({ seed }))
      break
    case 'pack':
      push(generatePackagingBlock({ seed }))
      break
    case 'pattern':
      push(generatePatternBlock({ seed }))
      break
    case 'layers':
      push(generateBlocksLayersBlock({ seed }))
      break
    case 'bconnect':
      push(generateBlocksConnectBlock({ seed }))
      break
    case 'blocks':
      push(createBlocksBlock({ seed, count: 5, minCubes: 4, maxCubes: 10 }))
      break
    case 'add':
      push(generateBlocksAddBlock({ seed }))
      break
  }
  flash('已加入题块')
}

function remove(id: string) {
  paper.value.blocks = paper.value.blocks.filter((b) => b.id !== id)
  if (selectedId.value === id) selectedId.value = null
}

function regen(id: string) {
  const idx = paper.value.blocks.findIndex((b) => b.id === id)
  if (idx < 0) return
  const b = paper.value.blocks[idx]
  const seed = Date.now()
  let next: PaperBlock | null = null
  switch (b.type) {
    case 'mental': next = regenerateMentalBlock(b, seed); break
    case 'train': next = regenerateTrainBlock(b, seed); break
    case 'connect': next = regenerateConnectBlock(b, seed); break
    case 'solids': next = { ...generateSolidsBlock({ seed, title: b.title, score: b.score, pinyin: b.pinyin }), id: b.id }; break
    case 'blocks-match': next = { ...generateBlocksMatchBlock({ seed, title: b.title, score: b.score, mode: b.config.mode }), id: b.id }; break
    case 'compose': next = { ...generateComposeBlock({ seed, title: b.title, score: b.score }), id: b.id }; break
    case 'packaging': next = { ...generatePackagingBlock({ seed, title: b.title, score: b.score }), id: b.id }; break
    case 'pattern': next = { ...generatePatternBlock({ seed, title: b.title, score: b.score }), id: b.id }; break
    case 'blocks-layers': next = { ...generateBlocksLayersBlock({ seed, title: b.title, score: b.score }), id: b.id }; break
    case 'blocks-connect': next = { ...generateBlocksConnectBlock({ seed, title: b.title, score: b.score }), id: b.id }; break
    case 'blocks': next = regenerateBlocksBlock(b, seed); break
    case 'blocks-add': next = { ...generateBlocksAddBlock({ seed, title: b.title, score: b.score }), id: b.id }; break
  }
  if (next) {
    paper.value.blocks[idx] = next
    flash('已重新生成')
  }
}

function loadSample() {
  if (paper.value.blocks.length && !confirm('将替换当前试卷，继续？')) return
  paper.value = buildReferenceSamplePaper()
  selectedId.value = null
  flash('已载入一年级参考卷')
}
function newPaper() {
  if (paper.value.blocks.length && !confirm('清空当前试卷？')) return
  paper.value = createEmptyPaper()
  selectedId.value = null
}
async function savePaper() {
  const json = JSON.stringify(paper.value, null, 2)
  if (window.electronAPI?.savePaper) {
    const res = await window.electronAPI.savePaper(json, `${paper.value.meta.title || '试卷'}.json`)
    if (!res.canceled) flash(res.ok ? `已保存：${res.path}` : `失败：${res.error}`)
    return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  a.download = `${paper.value.meta.title || '试卷'}.json`
  a.click()
}
async function openPaper() {
  if (window.electronAPI?.openPaper) {
    const res = await window.electronAPI.openPaper()
    if (res.canceled || !res.content) return
    paper.value = JSON.parse(res.content)
    flash(`已打开：${res.path}`)
    return
  }
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json'
  input.onchange = async () => {
    const f = input.files?.[0]
    if (f) paper.value = JSON.parse(await f.text())
  }
  input.click()
}
async function exportPdf() {
  if (window.electronAPI?.exportPdf) {
    const res = await window.electronAPI.exportPdf(`${paper.value.meta.title || '试卷'}.pdf`)
    if (!res.canceled) flash(res.ok ? `PDF：${res.path}` : `失败：${res.error}`)
    return
  }
  window.print()
}
async function exportWord() {
  try {
    const blob = await exportPaperToDocxBlob(paper.value)
    const name = `${paper.value.meta.title || '试卷'}.docx`
    if (window.electronAPI?.saveBinary) {
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let s = ''
      for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i])
      const res = await window.electronAPI.saveBinary(btoa(s), name, [{ name: 'Word', extensions: ['docx'] }])
      if (!res.canceled) flash(res.ok ? `Word：${res.path}` : `失败：${res.error}`)
      return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    a.click()
  } catch (e) {
    flash(`Word 失败：${e}`)
  }
}
</script>

<style scoped>
.app{height:100vh;display:flex;flex-direction:column;background:#eceff1}
.topbar{display:flex;align-items:center;gap:12px;padding:8px 14px;background:#f4f3ef;border-bottom:1px solid #d7d3c8;flex-wrap:wrap}
.brand{display:flex;gap:8px;align-items:baseline}.ver{color:#888;font-size:12px}
.actions{display:flex;gap:6px;flex-wrap:wrap}
.actions button,.panel button,.modal button{padding:6px 10px;border:1px solid #c5c5c5;background:#fff;border-radius:6px;cursor:pointer;font-size:13px}
.actions button.primary{background:#2e7d32;color:#fff;border-color:#2e7d32}
.status{margin-left:auto;font-size:13px;color:#1565c0}
.layout{flex:1;display:flex;min-height:0}
.panel{width:250px;padding:10px;background:#fafafa;overflow:auto;border-right:1px solid #e0e0e0}
.right{border-right:none;border-left:1px solid #e0e0e0}
.center{flex:1;overflow:auto;background:#cfd8dc}
.panel h3{margin:8px 0;font-size:14px}.mt{margin-top:16px!important}
.add-btn{width:100%;margin:3px 0;background:#e8f5e9!important;border-color:#a5d6a7!important;text-align:left}
.gen-card{background:#fff;border:1px solid #e0e0e0;border-radius:8px;padding:8px;margin:8px 0}
.field{display:flex;flex-direction:column;gap:4px;margin:6px 0;font-size:13px}
.field.check{flex-direction:row;align-items:center;gap:8px}
.field input,.field select,.edit-row input{padding:4px 6px;border:1px solid #ccc;border-radius:4px}
.row2{display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:13px}
.row2 input{width:100%;box-sizing:border-box;padding:4px;border:1px solid #ccc;border-radius:4px}
.hint{font-size:12px;color:#777}.danger{color:#c62828!important}
.modal-mask{position:fixed;inset:0;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;z-index:50}
.modal{background:#fff;width:min(560px,92vw);max-height:80vh;overflow:auto;border-radius:10px;padding:16px}
.edit-row{display:flex;gap:6px;margin:4px 0;align-items:center}.edit-row input{flex:1}.edit-row .ans{width:72px;flex:none}
.modal-actions{text-align:right;margin-top:12px}
</style>
