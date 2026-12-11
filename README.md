# 小学数学试卷生成器

Electron + Vue 3 桌面端工具，面向老师自己出题、组卷、导出。

**当前版本：v1.0.0（可用正式版）**

## 功能

- **口算题生成**：加减乘除、数值范围、进位/退位约束、题量与列数；可重生成、可改单题
- **积木题**：随机堆叠小正方体，看图计数
- **图形识别**：说出形状名称（含选项）或数一数某种图形
- **矢量图形**：钟表、方格纸、数轴、坐标系，可插入试卷
- **三栏编辑**：左侧生成器 + 中部 A4 预览 + 右侧属性；题块拖拽排序（vuedraggable）
- **试卷头**：标题、学校、班级、姓名、日期、满分；字体（宋体/楷体/黑体/微软雅黑）与字号
- **A4 预览与分页**：按内容高度拆页；打印 / PDF 使用 A4
- **导出**：PDF（Electron `printToPDF`）、Word（`docx`）、试卷 JSON 保存/打开

## 环境要求

- Node.js 20+
- Windows 上可打包 NSIS 安装包（CI 已配置）

## 开发

```bash
npm install
npm run electron:dev
```

仅前端预览：

```bash
npm run dev
```

## 测试与构建

```bash
npm test
npm run build:vite
npm run dist          # Windows：生成 dist/ 下安装包
```

## 安装（正式版）

到 [Releases](https://github.com/Ghostpanter/primary-math-paper-generator/releases) 下载 `PrimaryMathPaperGenerator-Setup-x.y.z.exe` 安装即可（v1.0.0：约 156 MB）。

## 已知限制

- Word 导出中的 SVG 图形依赖画布转 PNG；个别环境可能降级为文字占位
- 预览分页为估算分页，极端长题块可能与打印分页略有差异
- 字体依赖本机已安装的中文字体（Windows 一般自带宋体/楷体/黑体）
- 积木等距视图为简化模型，适合低年级数块练习

## 许可证

MIT
