# 小学数学试卷生成器

Electron + Vue 3 + TypeScript 桌面应用，面向小学（尤其一年级）数学组卷：拖拽排版、自动生成、A4 预览、PDF / Word 导出。

## 功能（v1.2）

- **口算**：10/20 以内加减；连加连减；**求未知数**（`3+□=8`）；**比大小**；**竖式**；题目去重
- **火车算式 / 连一连 / 立体图形 / 积木题**（等距线稿拼合、分层、数一数、补积木等）
- **带声调逐字拼音**：`pinyin-pro` + HTML `<ruby>`（默认关闭，可开）；Word 用「上行拼音 / 下行汉字」模拟
- **真实高度分页**：渲染后测量题块高度再分页，`break-inside: avoid` 避免拆题
- **Word 插图**：主进程 `@resvg/resvg-js` 将 SVG 转 PNG（失败才回退 `[图]`）
- **系统字体列表**：`font-list` 读取本机字体，失败回退宋体/楷体/黑体/微软雅黑
- **教师卷 / 答案页**：行内答案 + 单独参考答案页
- **撤销 / 重做**：Pinia + VueUse `useRefHistory`，Ctrl+Z / Ctrl+Y
- **模板库**：内置一年级参考卷 / 口算专练 / 积木专练，可保存当前卷为自定义模板
- **视觉回归**：`pixelmatch` 对比 `tests/baselines/page-*.png`

## 开发

```bash
npm install
npm run electron:dev   # 开发
npm test               # 单元测试（含视觉回归）
npm run typecheck
npm run build          # 前端构建
npm run render:sample  # 无头 Chrome 出 PDF/PNG 样卷
npm run baseline:visual # 重新生成视觉基线
npm run dist           # Windows 安装包（需在 Windows 或 CI）
```

一键加载参考卷样例：应用顶栏「载入一年级参考卷」。左侧「模板库」可换模板。

样张预览图见 `docs/samples/`。

## 版本

- v1.0.0：最小可用（口算/积木/图形/导出）
- v1.1.1：对齐一年级参考卷题型与等距积木线稿
- v1.2.0：拼音 ruby、真实高度分页、resvg Word 图、系统字体、教师卷、撤销重做、口算扩展、视觉回归、模板库

## License

MIT
