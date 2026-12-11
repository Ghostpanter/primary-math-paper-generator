/**
 * 视觉回归：固定样卷页面 PNG 与 baselines 对比（pixelmatch）。
 * 基线由 scripts/generate-visual-baselines.mjs 生成，提交于 tests/baselines/。
 */
import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import pixelmatch from 'pixelmatch'

const root = path.resolve(__dirname, '..')
const baselineDir = path.join(root, 'tests/baselines')
const candidateDir = process.env.VISUAL_CANDIDATE_DIR || '/workspace/reference-papers/output'

function listBaselinePages(): string[] {
  if (!fs.existsSync(baselineDir)) return []
  return fs
    .readdirSync(baselineDir)
    .filter((f) => /^page-\d+\.png$/.test(f))
    .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))
}

describe('visual regression (sample paper pages)', () => {
  const baselines = listBaselinePages()

  it('baselines exist', () => {
    expect(baselines.length).toBeGreaterThanOrEqual(1)
  })

  it('candidate pages match baselines within threshold', () => {
    if (!baselines.length) return
    const missing: string[] = []
    const failures: string[] = []
    for (const name of baselines) {
      const basePath = path.join(baselineDir, name)
      const candPath = path.join(candidateDir, name)
      if (!fs.existsSync(candPath)) {
        missing.push(name)
        continue
      }
      const img1 = PNG.sync.read(fs.readFileSync(basePath))
      const img2 = PNG.sync.read(fs.readFileSync(candPath))
      if (img1.width !== img2.width || img1.height !== img2.height) {
        failures.push(`${name}: size ${img1.width}x${img1.height} vs ${img2.width}x${img2.height}`)
        continue
      }
      const diff = new PNG({ width: img1.width, height: img1.height })
      const mismatch = pixelmatch(img1.data, img2.data, diff.data, img1.width, img1.height, {
        threshold: 0.1,
        includeAA: false,
      })
      const ratio = mismatch / (img1.width * img1.height)
      // 允许少量抗锯齿/字体差异；超过 1.5% 判失败
      if (ratio > 0.015) {
        const diffPath = path.join(candidateDir, `diff-${name}`)
        fs.writeFileSync(diffPath, PNG.sync.write(diff))
        failures.push(`${name}: mismatch ${(ratio * 100).toFixed(2)}% (${mismatch}px)`)
      }
    }
    expect(missing, `missing candidate pages in ${candidateDir}`).toEqual([])
    expect(failures, failures.join('\n')).toEqual([])
  })
})
