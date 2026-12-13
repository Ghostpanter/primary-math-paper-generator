import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const outDir = resolve('/tmp/beta5-check')
mkdirSync(outDir, { recursive: true })
async function wait(ms: number) { await new Promise((r) => setTimeout(r, ms)) }

async function main() {
  spawnSync('npm', ['run', 'build'], { cwd: resolve('.'), encoding: 'utf8', shell: true, stdio: 'inherit' })
  const preview = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4175'], {
    cwd: resolve('.'), stdio: ['ignore', 'pipe', 'pipe'], shell: true,
  })
  let ready = false
  const onData = (d: any) => { if (String(d).includes('4175')) ready = true }
  preview.stdout?.on('data', onData)
  preview.stderr?.on('data', onData)
  for (let i = 0; i < 60 && !ready; i++) await wait(200)
  await wait(800)

  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] })
  const page = await browser.newPage({ viewport: { width: 1400, height: 1100 } })
  page.setDefaultTimeout(25000)
  await page.goto('http://127.0.0.1:4175/', { waitUntil: 'networkidle' })
  await wait(500)
  page.once('dialog', async (d) => { await d.accept() })
  await page.getByRole('button', { name: '载入一年级下册期末' }).click()
  await page.waitForSelector('.canvas-box', { timeout: 20000 })
  await wait(1800)

  const stats = await page.evaluate(`(() => {
    const pageEl = document.querySelector('.paper-page[data-page-index="0"]')
    const origin = pageEl ? pageEl.getBoundingClientRect() : null
    const boxes = Array.from(document.querySelectorAll('.paper-page[data-page-index="0"] .canvas-box'))
    const title = boxes.find((b) => (b.textContent || '').includes('一年级'))
    const choice = boxes.find((b) => (b.textContent || '').includes('得数最大'))
    const opt = boxes.find((b) => /28/.test(b.textContent || '') && (b.textContent || '').includes('□'))
    const tr = (el) => {
      if (!el || !origin) return null
      const r = el.getBoundingClientRect()
      return {
        text: (el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 80),
        left: +(r.left - origin.left).toFixed(1),
        top: +(r.top - origin.top).toFixed(1),
        w: +r.width.toFixed(1),
        h: +r.height.toFixed(1),
        styleLeft: el.style.left,
        styleTop: el.style.top,
      }
    }
    return {
      boxCount: document.querySelectorAll('.canvas-box').length,
      pages: document.querySelectorAll('.paper-page:not(.answer-page)').length,
      title: tr(title),
      choice: tr(choice),
      opt: tr(opt),
      sampleChoiceTexts: boxes
        .map((b) => (b.textContent || '').replace(/\\s+/g, ' ').trim())
        .filter((t) => t.includes('□') || t.includes('得数') || /^\\d+\\./.test(t))
        .slice(0, 12),
    }
  })()`)

    console.log('STATS', JSON.stringify(stats, null, 2))
  writeFileSync(resolve(outDir, 'preview-stats.json'), JSON.stringify(stats, null, 2))

  const pages = page.locator('.paper-page:not(.answer-page)')
  const pc = await pages.count()
  for (let i = 0; i < Math.min(pc, 3); i++) {
    await pages.nth(i).screenshot({ path: resolve(outDir, `preview-page-${i + 1}.png`) })
  }

  const jsonWait = page.waitForEvent('download', { timeout: 15000 })
  await page.getByRole('button', { name: '保存', exact: true }).click()
  const jsonDl = await jsonWait
  const jsonPath = resolve(outDir, 'grade1-live.json')
  await jsonDl.saveAs(jsonPath)

  const wordWait = page.waitForEvent('download', { timeout: 60000 })
  await page.getByRole('button', { name: '导出 Word' }).click()
  const wordDl = await wordWait
  const wordPath = resolve(outDir, 'grade1-live.docx')
  await wordDl.saveAs(wordPath)

  await browser.close()
  preview.kill('SIGTERM')

  const paper = JSON.parse(readFileSync(jsonPath, 'utf8'))
  const titleBox = (paper.canvasBoxes || []).find((b: any) => b.sourceRef === 'meta.title')
  const choiceBox = (paper.canvasBoxes || []).find((b: any) => String(b.content || '').includes('得数最大'))
  const optBox = (paper.canvasBoxes || []).find((b: any) => String(b.content || '').includes('□') && String(b.content || '').includes('28'))
  console.log('JSON title', titleBox && { x: titleBox.x, y: titleBox.y, w: titleBox.width, h: titleBox.height, c: titleBox.content })
  console.log('JSON choice', choiceBox && { x: choiceBox.x, y: choiceBox.y, c: choiceBox.content })
  console.log('JSON opt', optBox && { x: optBox.x, y: optBox.y, c: optBox.content })
  console.log('OK')
}

main().catch((e) => { console.error(e); process.exit(1) })
