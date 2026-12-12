import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync, copyFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const outDir = resolve('/tmp/mat7-check')
mkdirSync(outDir, { recursive: true })
mkdirSync(resolve(outDir, 'crops'), { recursive: true })
async function wait(ms: number) { await new Promise((r) => setTimeout(r, ms)) }

async function main() {
  console.log('building...')
  const b = spawnSync('npm', ['run', 'build'], { cwd: resolve('.'), encoding: 'utf8', shell: true })
  if (b.status !== 0) { console.error(b.stdout, b.stderr); process.exit(1) }

  const preview = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4177'], {
    cwd: resolve('.'), stdio: ['ignore', 'pipe', 'pipe'], shell: true,
  })
  let ready = false
  const onData = (d: any) => { if (String(d).includes('4177')) ready = true }
  preview.stdout?.on('data', onData)
  preview.stderr?.on('data', onData)
  for (let i = 0; i < 80 && !ready; i++) await wait(200)
  await wait(800)

  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] })
  const page = await browser.newPage({ viewport: { width: 1400, height: 1200 } })
  page.setDefaultTimeout(30000)
  await page.goto('http://127.0.0.1:4177/', { waitUntil: 'networkidle' })
  await wait(500)
  page.once('dialog', async (d) => { await d.accept() })
  await page.getByRole('button', { name: '载入一年级下册期末' }).click()
  await page.waitForSelector('.canvas-box', { timeout: 30000 })
  await wait(3000)

  const stats = await page.evaluate(() => {
    const opts = Array.from(document.querySelectorAll('.canvas-box'))
      .map((el) => {
        const t = (el.textContent || '').replace(/\s+/g, '')
        const r = el.getBoundingClientRect()
        const page = el.closest('.paper-page')
        const o = page?.getBoundingClientRect()
        return { t, w: +r.width.toFixed(1), x: o ? +(r.left - o.left).toFixed(1) : 0, y: o ? +(r.top - o.top).toFixed(1) : 0, overflow: getComputedStyle(el).overflow }
      })
      .filter((x) => /□/.test(x.t) && x.t.length < 16)
    return { boxCount: document.querySelectorAll('.canvas-box').length, opts: opts.slice(0, 20) }
  })
  console.log('STATS', JSON.stringify(stats, null, 2))
  writeFileSync(resolve(outDir, 'preview-stats.json'), JSON.stringify(stats, null, 2))

  // Remove edit chrome without toggling classes that confuse visibility
  await page.addStyleTag({ content: '.canvas-box{box-shadow:none!important;background:transparent!important}.box-handle,.marquee,.block-toolbar,.section-tools{display:none!important}.paper-page{box-shadow:none!important}' })
  await wait(200)

  const pageCount = await page.locator('.paper-page:not(.answer-page)').count()
  console.log('pageCount', pageCount)
  for (let i = 0; i < Math.min(pageCount, 3); i++) {
    const loc = page.locator('.paper-page:not(.answer-page)').nth(i)
    await loc.evaluate((node: HTMLElement) => node.scrollIntoView({ block: 'nearest' }))
    await wait(400)
    // Use CDP clip screenshot to avoid Playwright visibility checks
    const box = await loc.boundingBox()
    console.log('box', i, box)
    if (!box) {
      // fallback: JS screenshot via canvas draw not available; dump outerHTML size
      const info = await loc.evaluate((node: HTMLElement) => ({ w: node.offsetWidth, h: node.offsetHeight, vis: getComputedStyle(node).visibility, disp: getComputedStyle(node).display }))
      console.log('info', info)
      throw new Error('no box for page ' + i)
    }
    await page.screenshot({ path: resolve(outDir, 'preview-page-' + (i + 1) + '.png'), clip: { x: box.x, y: box.y, width: box.width, height: Math.min(box.height, 2000) } })
    console.log('shot', i + 1)
  }

  const jsonPath = resolve(outDir, 'grade1-live.json')
  const wordPath = resolve(outDir, 'grade1-live.docx')
  try {
    const jsonWait = page.waitForEvent('download', { timeout: 20000 })
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await (await jsonWait).saveAs(jsonPath)
  } catch (e) { console.log('JSON failed', e) }

  await browser.close()
  preview.kill('SIGTERM')

  if (!existsSync(jsonPath)) { console.error('no json'); process.exit(1) }
  if (!existsSync(resolve(outDir, 'preview-page-1.png'))) { console.error('no preview png'); process.exit(1) }

  const { exportPaperToDocxBuffer } = await import('../src/utils/export-word')
  const paper = JSON.parse(readFileSync(jsonPath, 'utf8'))
  paper.meta.canvasLayout = true
  if (!paper.canvasBoxes?.length) paper.canvasBoxes = [{ id: 'x', kind: 'text', content: ' ', x: 0, y: 0, width: 10, height: 10, pageIndex: 0 }]
  const imgs = [] as Array<{ png: Uint8Array; widthPx: number; heightPx: number }>
  for (const i of [1, 2]) {
    const p = resolve(outDir, 'preview-page-' + i + '.png')
    if (!existsSync(p)) continue
    const png = new Uint8Array(readFileSync(p))
    // 用 pngjs 读真实像素尺寸
    const { PNG } = await import('pngjs')
    const parsed = PNG.sync.read(Buffer.from(png))
    imgs.push({ png, widthPx: parsed.width, heightPx: parsed.height })
  }
  const buf = await exportPaperToDocxBuffer(paper, { pageImages: imgs })
  writeFileSync(wordPath, buf)
  console.log('word', buf.length, 'pages', imgs.length)

  const loOut = resolve(outDir, 'lo-render')
  mkdirSync(loOut, { recursive: true })
  spawnSync('soffice', ['--headless', '--convert-to', 'pdf', '--outdir', loOut, wordPath], { encoding: 'utf8', timeout: 120000 })
  const pdf = resolve(loOut, 'grade1-live.pdf')
  if (!existsSync(pdf)) { console.error('pdf missing'); process.exit(1) }
  copyFileSync(pdf, resolve(outDir, 'grade1-live.pdf'))
  spawnSync('pdftoppm', ['-png', '-r', '110', pdf, resolve(outDir, 'word-page')], { encoding: 'utf8' })
  for (const i of [1, 2]) {
    const wp = resolve(outDir, 'word-page-' + i + '.png')
    const pp = resolve(outDir, 'preview-page-' + i + '.png')
    if (existsSync(wp)) copyFileSync(wp, resolve(outDir, 'final-word-page-' + i + '.png'))
    if (existsSync(pp)) copyFileSync(pp, resolve(outDir, 'final-preview-page-' + i + '.png'))
  }
  spawnSync('python3', [resolve(outDir, 'make-crops.py')], { encoding: 'utf8', stdio: 'inherit' })
  console.log('OK')
}

main().catch((e) => { console.error(e); process.exit(1) })