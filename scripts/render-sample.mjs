/**
 * 生成参考样例卷 HTML + Chrome 打印 PDF（无页眉页脚）+ pdftoppm 出图。
 * 用法: node scripts/render-sample.mjs
 */
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const verify = path.join(__dirname, 'render-verify.mjs')
const r = spawnSync(process.execPath, [verify], { stdio: 'inherit' })
process.exit(r.status || 0)
