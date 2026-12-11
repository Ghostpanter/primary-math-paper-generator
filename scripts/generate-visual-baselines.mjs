/**
 * 渲染样卷并复制 page-*.png 到 tests/baselines/ 作为视觉回归基线。
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const outDir = '/workspace/reference-papers/output'
const baselineDir = path.join(root, 'tests/baselines')

fs.mkdirSync(baselineDir, { recursive: true })

const verify = path.join(__dirname, 'render-verify.mjs')
const r = spawnSync(process.execPath, [verify], { stdio: 'inherit', env: { ...process.env } })
if (r.status !== 0) process.exit(r.status || 1)

for (const f of fs.readdirSync(baselineDir)) {
  if (f.endsWith('.png')) fs.unlinkSync(path.join(baselineDir, f))
}

let copied = 0
for (const f of fs.readdirSync(outDir).sort()) {
  if (!/^page-\d+\.png$/.test(f)) continue
  fs.copyFileSync(path.join(outDir, f), path.join(baselineDir, f))
  copied++
}
console.log('baselines copied:', copied, '->', baselineDir)
