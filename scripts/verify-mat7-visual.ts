import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync, copyFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const outDir = resolve('/tmp/mat7-check')
mkdirSync(outDir, { recursive: true })
async function wait(ms: number) { await new Promise((r) => setTimeout(r, ms)) }

async function main() {
  spawnSync('npm', ['run', 'build'], { cwd: resolve('.'), encoding: 'utf8', shell: true, stdio: 'inherit' })
  const preview = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4177'], {
    cwd: resolve('.'), stdio: ['ignore', 'pipe', 'pipe'], shell: true,
  })
  let ready = false
  const onData = (d: any) => { if (String(d).includes('4177')) ready = true }
  preview.stdout?.on('data', onData)
  preview.stderr?.on('data', onData)
  for (let i = 0; i < 80 && !ready; i++) await wait(200)
  await wait(1000)

  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] })
  const page = await browser.newPage({ viewport: { width: 1400, height: 1200 } })
  page.setDefaultTimeout(30000)
  await page.goto('http://127.0.0.1:4177/', { waitUntil: 'networkidle' })
  await wait(600)
  page.once('dialog', async (d) => { await d.accept() })
  await page.getByRole('button', { name: '载入一年级下册期末' }).click()
  await page.waitForSelector('.canvas-box', { timeout: 25000 })
  await wait(2500)

  const stats = await page.evaluate(() => {
    const pages = Array.from(document.querySelectorAll('.paper-page:not(.answer-page)'))
    const allBoxes = Array.from(document.querySelectorAll('.canvas-box')) as HTMLElement[]
    const opt = allBoxes.find((b) => /28/.test(b.textContent || '') && (b.textContent || '').includes('□'))
    const cont = allBoxes.find((b) => (b.textContent || '').includes('续'))
    const optInfo = opt ? {
      text: (opt.textContent || '').replace(/\s+/g, ''),
      w: opt.getBoundingClientRect().width,
      h: opt.getBoundingClientRect().height,
      sw: opt.scrollWidth,
      overflow: getComputedStyle(opt.querySelector('.box-content') || opt).overflow,
      styleW: opt.style.width,
      styleH: opt.style.height,
    } : null
    const contInfo = cont ? {
      text: (cont.textContent || '').trim(),
      page: cont.closest('.paper-page')?.getAttribute('data-page-index'),
      y: cont.style.top,
      h: cont.style.height,
      visible: !!(cont.offsetWidth && cont.offsetHeight),
    } : null
    // sample option widths from JSON-ish boxes on page 2
    const page2 = document.querySelector('.paper-page[data-page-index="1"]')
    const origin = page2?.getBoundingClientRect()
    const page2Opts = page2
      ? Array.from(page2.querySelectorAll('.canvas-box'))
          .map((el) => {
            const t = (el.textContent || '').replace(/\s+/g, '')
            const r = el.getBoundingClientRect()
            return { t, w: +r.width.toFixed(1), h: +r.height.toFixed(1), x: origin ? +(r.left - origin.left).toFixed(1) : 0, y: origin ? +(r.top - origin.top).toFixed(1) : 0 }
          })
          .filter((x) => x.t.includes('□') || /得数最大|估一估|退位/.test(x.t))
      : []
    return {
      boxCount: allBoxes.length,
      pages: pages.length,
      optInfo,
      contInfo,
      page2Opts: page2Opts.slice(0, 20),
    }
  })
  console.log('STATS', JSON.stringify(stats, null, 2))
  writeFileSync(resolve(outDir, 'preview-stats.json'), JSON.stringify(stats, null, 2))

  const pages = page.locator('.paper-page:not(.answer-page)')
  const pc = await pages.count()
  for (let i = 0; i < Math.min(pc, 3); i++) {
    await pages.nth(i).screenshot({ path: resolve(outDir, `preview-page-${i + 1}.png`) })
  }
  // tight crops via evaluate clip approx: screenshot full then we'll crop in python

  // export word via in-page API if download fails: try download first
  let wordPath = resolve(outDir, 'grade1-live.docx')
  let jsonPath = resolve(outDir, 'grade1-live.json')
  try {
    const jsonWait = page.waitForEvent('download', { timeout: 20000 })
    await page.getByRole('button', { name: '保存', exact: true }).click()
    const jsonDl = await jsonWait
    await jsonDl.saveAs(jsonPath)
  } catch (e) {
    console.log('JSON download failed', e)
  }

  try {
    const wordWait = page.waitForEvent('download', { timeout: 90000 })
    await page.getByRole('button', { name: '导出 Word' }).click()
    const wordDl = await wordWait
    await wordDl.saveAs(wordPath)
  } catch (e) {
    console.log('Word download failed, will export from JSON if present', e)
  }

  await browser.close()
  preview.kill('SIGTERM')

  if (existsSync(jsonPath)) {
    const paper = JSON.parse(readFileSync(jsonPath, 'utf8'))
    const opts = (paper.canvasBoxes || []).filter((b: any) => String(b.sourceRef || '').includes('.option.'))
    console.log('JSON options sample', opts.slice(0, 8).map((b: any) => ({ c: b.content, w: b.width, h: b.height, x: b.x, y: b.y })))
    const cont = (paper.canvasBoxes || []).find((b: any) => b.sourceRef === 'chrome.continueHeader.center')
    console.log('JSON continue', cont && { c: cont.content, x: cont.x, y: cont.y, w: cont.width, h: cont.height })
  }
  console.log('OK files', { word: existsSync(wordPath), json: existsSync(jsonPath) })
}

main().catch((e) => { console.error(e); process.exit(1) })
