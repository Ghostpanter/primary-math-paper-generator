import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const outDir = resolve('/tmp/beta4-check')
mkdirSync(outDir, { recursive: true })
async function wait(ms: number) { await new Promise((r) => setTimeout(r, ms)) }

async function main() {
  spawnSync('npm', ['run', 'build'], { cwd: resolve('.'), encoding: 'utf8', shell: true, stdio: 'inherit' })
  const preview = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4174'], {
    cwd: resolve('.'), stdio: ['ignore', 'pipe', 'pipe'], shell: true,
  })
  let ready = false
  const onData = (d: any) => { if (String(d).includes('4174')) ready = true }
  preview.stdout?.on('data', onData)
  preview.stderr?.on('data', onData)
  for (let i = 0; i < 60 && !ready; i++) await wait(200)
  await wait(800)

  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] })
  const page = await browser.newPage({ viewport: { width: 1400, height: 1100 } })
  page.setDefaultTimeout(25000)
  await page.goto('http://127.0.0.1:4174/', { waitUntil: 'networkidle' })
  await wait(500)
  page.once('dialog', async (d) => { await d.accept() })
  await page.getByRole('button', { name: '载入一年级下册期末' }).click()
  await page.waitForSelector('.canvas-box', { timeout: 20000 })
  await wait(1500)

  const stats = await page.evaluate(() => {
    const boxes = Array.from(document.querySelectorAll('.canvas-box'))
    const pages = Array.from(document.querySelectorAll('.paper-page:not(.answer-page)'))
    return {
      boxes: boxes.length,
      pages: pages.length,
      footerTexts: boxes.map((b) => (b.textContent || '').trim()).filter((t) => t === '1' || t === '2' || t.includes('续')).slice(0, 8),
    }
  })
  console.log('stats', JSON.stringify(stats))

  // Save JSON
  const jsonWait = page.waitForEvent('download', { timeout: 15000 })
  await page.getByRole('button', { name: '保存', exact: true }).click()
  const jsonDl = await jsonWait
  const jsonPath = resolve(outDir, 'grade1-live.json')
  await jsonDl.saveAs(jsonPath)
  console.log('saved json', jsonPath)

  // Export Word
  const wordWait = page.waitForEvent('download', { timeout: 60000 })
  await page.getByRole('button', { name: '导出 Word' }).click()
  const wordDl = await wordWait
  const wordPath = resolve(outDir, 'grade1-live.docx')
  await wordDl.saveAs(wordPath)
  console.log('saved word', wordPath)

  await browser.close()
  preview.kill('SIGTERM')
  console.log('OK')
}

main().catch((e) => { console.error(e); process.exit(1) })
