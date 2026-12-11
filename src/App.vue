<template>
  <div class="app">
    <header>小学数学试卷生成器 v0.1</header>
    <div class="layout">
      <aside class="left">
        <h3>生成器 / 题库</h3>
        <div class="item" draggable> 口算题</div>
        <div class="item" draggable> 积木题</div>
        <div class="item" draggable> 图形识别</div>
      </aside>
      <main class="center">
        <div class="paper">
          <h2>试卷预览</h2>
          <p>拖拽题目到这里排版...</p>
        </div>
      </main>
      <aside class="right">
        <h3>属性</h3>
        <label>字体：</label>
        <select>
          <option>宋体</option>
          <option>楷体</option>
        </select>
        <button>导出 PDF</button>
        <button>导出 Word</button>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
// 基础骨架
</script>

<style scoped>
.app { height: 100vh; display: flex; flex-direction: column; }
header { padding: 8px 16px; background: #f4f3ef; border-bottom: 1px solid #ddd; }
.layout { display: flex; flex: 1; }
.left, .right { width: 220px; padding: 12px; background: #fafafa; border-right: 1px solid #eee; }
.right { border-right: none; border-left: 1px solid #eee; }
.center { flex: 1; display: flex; justify-content: center; align-items: flex-start; padding: 20px; background: #e8e8e8; }
.paper { width: 210mm; min-height: 297mm; background: white; padding: 20mm; box-shadow: 0 0 10px rgba(0,0,0,0.1); }
.item { padding: 8px; margin: 4px 0; background: white; border: 1px solid #ddd; cursor: grab; }
button { margin: 4px; padding: 6px 12px; }
</style>
