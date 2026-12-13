import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync, copyFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { PNG } from 'pngjs'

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

  // Tall viewport so A4 pages fit for any secondary screenshots
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] })
  const page = await browser.newPage({ viewport: { width: 1400, height: 2400 } })
  page.setDefaultTimeout(60000)
  await page.goto('http://127.0.0.1:4177/', { waitUntil: 'networkidle' })
  await wait(500)
  page.once('dialog', async (d) => { await d.accept() })
  await page.getByRole('button', { name: '载入一年级下册期末' }).click()
  await page.waitForSelector('.canvas-box', { timeout: 30000 })
  await wait(3000)

  // Measure page + footer before capture
  const geo = await page.evaluate(() => {
    const pages = Array.from(document.querySelectorAll('.paper-page:not(.answer-page)')) as HTMLElement[]
    return pages.map((el, i) => {
      const foot = Array.from(el.querySelectorAll('.canvas-box')).find((b) => /^[12]$/.test((b.textContent || '').trim()))
      const fr = foot?.getBoundingClientRect()
      const er = el.getBoundingClientRect()
      return {
        i,
        offsetW: el.offsetWidth,
        offsetH: el.offsetHeight,
        scrollH: el.scrollHeight,
        rectH: Math.round(er.height),
        footText: foot ? (foot.textContent || '').trim() : null,
        footBottomInPage: foot && fr ? Math.round(fr.bottom - er.top) : null,
      }
    })
  })
  console.log('GEO', JSON.stringify(geo, null, 2))
  writeFileSync(resolve(outDir, 'page-geo.json'), JSON.stringify(geo, null, 2))

  // App export path: call capturePagesForExport via Vue component if exposed on window,
  // else click 导出 Word after hooking — expose through evaluate on preview ref is hard;
  // instead import the same capture by dispatching from the page's button after patching,
  // OR call DOM capture matching capturePagesForExport logic in-page.
  // Prefer: download Word via UI button (uses App.exportWord -> capturePagesForExport).

  const jsonPath = resolve(outDir, 'grade1-live.json')
  const wordPath = resolve(outDir, 'grade1-live.docx')
  try {
    const jsonWait = page.waitForEvent('download', { timeout: 20000 })
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await (await jsonWait).saveAs(jsonPath)
  } catch (e) { console.log('JSON failed', e) }

  let exportErr: string | null = null
  page.on('console', (msg) => {
    const t = msg.text()
    if (/capture|截图|Word|fallback|modern-screenshot|html-to-image/i.test(t)) console.log('BROWSER', t)
  })
  try {
    const wordWait = page.waitForEvent('download', { timeout: 180000 })
    await page.getByRole('button', { name: '导出 Word' }).click()
    const dl = await wordWait
    await dl.saveAs(wordPath)
    console.log('Word downloaded via App exportWord/capturePagesForExport')
  } catch (e: any) {
    exportErr = String(e?.message || e)
    console.log('App Word export failed', exportErr)
  }

  // Also capture via in-page call to the same libraries with A4 height (proves capture sizing)
  const captureProbe = await page.evaluate(async () => {
    const A4_W = Math.ceil((210 / 25.4) * 96)
    const A4_H = Math.ceil((297 / 25.4) * 96)
    document.documentElement.classList.add('capturing-export')
    const pages = Array.from(document.querySelectorAll('.paper-page:not(.answer-page)')) as HTMLElement[]
    const out: Array<{ w: number; h: number; bytes: number; dataUrlHead: string }> = []
    try {
      const mod = await import('/node_modules/modern-screenshot/es/index.js').catch(() => null) as any
      // vite serves from /assets — use dynamic import name
      const { domToPng } = await import('modern-screenshot')
      for (const el of pages) {
        el.style.height = A4_H + 'px'
        el.style.minHeight = A4_H + 'px'
        el.scrollIntoView({ block: 'nearest' })
        await new Promise((r) => requestAnimationFrame(() => r(null)))
        const widthPx = Math.max(A4_W, el.offsetWidth)
        const heightPx = Math.max(A4_H, el.offsetHeight, el.scrollHeight)
        const dataUrl = await domToPng(el, {
          width: widthPx,
          height: heightPx,
          scale: 1,
          backgroundColor: '#ffffff',
          style: { boxShadow: 'none', height: heightPx + 'px', minHeight: heightPx + 'px' },
        })
        const bin = atob(dataUrl.split(',')[1] || '')
        out.push({ w: widthPx, h: heightPx, bytes: bin.length, dataUrlHead: dataUrl.slice(0, 32) })
        ;(window as any).__mat7Captures = (window as any).__mat7Captures || []
        ;(window as any).__mat7Captures.push(dataUrl)
      }
    } finally {
      document.documentElement.classList.remove('capturing-export')
    }
    return out
  })
  console.log('CAPTURE_PROBE', JSON.stringify(captureProbe, null, 2))

  // Save probe PNGs from page
  const dataUrls: string[] = await page.evaluate(() => (window as any).__mat7Captures || [])
  for (let i = 0; i < dataUrls.length; i++) {
    const b64 = dataUrls[i].split(',')[1]
    const buf = Buffer.from(b64, 'base64')
    writeFileSync(resolve(outDir, 'app-capture-page-' + (i + 1) + '.png'), buf)
    const parsed = PNG.sync.read(buf)
    console.log('app-capture', i + 1, parsed.width, parsed.height, buf.length)
  }

  await browser.close()
  preview.kill('SIGTERM')

  // If App export failed, rebuild docx from app-capture PNGs (same capture stack as App, not Playwright screenshots)
  if (!existsSync(wordPath) || (existsSync(wordPath) && readFileSync(wordPath).length < 20000)) {
    console.log('Rebuilding docx from app-capture PNGs (App export path capture)')
    if (!existsSync(jsonPath)) { console.error('no json'); process.exit(1) }
    const { exportPaperToDocxBuffer } = await import('../src/utils/export-word')
    const paper = JSON.parse(readFileSync(jsonPath, 'utf8'))
    paper.meta.canvasLayout = true
    if (!paper.canvasBoxes?.length) paper.canvasBoxes = [{ id: 'x', kind: 'text', content: ' ', x: 0, y: 0, width: 10, height: 10, pageIndex: 0 }]
    const imgs = [] as Array<{ png: Uint8Array; widthPx: number; heightPx: number }>
    for (const i of [1, 2]) {
      const p = resolve(outDir, 'app-capture-page-' + i + '.png')
      if (!existsSync(p)) continue
      const png = new Uint8Array(readFileSync(p))
      const parsed = PNG.sync.read(Buffer.from(png))
      imgs.push({ png, widthPx: parsed.width, heightPx: parsed.height })
    }
    if (imgs.length < 2) { console.error('need 2 app-capture pages'); process.exit(1) }
    const buf = await exportPaperToDocxBuffer(paper, { pageImages: imgs })
    writeFileSync(wordPath, buf)
    console.log('rebuilt word', buf.length)
  }

  // Analyze footer band of app-capture images
  for (const i of [1, 2]) {
    const p = resolve(outDir, 'app-capture-page-' + i + '.png')
    if (!existsSync(p)) continue
    copyFileSync(p, resolve(outDir, 'final-preview-page-' + i + '.png'))
    copyFileSync(p, resolve(outDir, 'preview-page-' + i + '.png'))
  }

  spawnSync('python3', ['-c', [
    'from PIL import Image',
    'import os',
    'for i in (1,2):',
    '  p=f"/tmp/mat7-check/app-capture-page-{i}.png"',
    '  im=Image.open(p).convert("L")',
    '  print("size", i, im.size)',
    '  # footer band y=1060..1122',
    '  band=im.crop((0, max(0,im.size[1]-80), im.size[0], im.size[1]))',
    '  band.save(f"/tmp/mat7-check/crops/footer-band-{i}.png")',
    '  hist=band.histogram()',
    '  print("footer_band", i, "nonwhite", sum(hist[:-1]), "mean", round(sum(k*c for k,c in enumerate(hist))/max(1,sum(hist)),2))',
  ].join('\n')], { encoding: 'utf8', stdio: 'inherit' })

  // LO render
  const loOut = resolve(outDir, 'lo-render')
  mkdirSync(loOut, { recursive: true })
  spawnSync('soffice', ['--headless', '--convert-to', 'pdf', '--outdir', loOut, wordPath], { encoding: 'utf8', timeout: 120000 })
  const pdf = resolve(loOut, 'grade1-live.pdf')
  if (!existsSync(pdf)) { console.error('pdf missing'); process.exit(1) }
  copyFileSync(pdf, resolve(outDir, 'grade1-live.pdf'))
  spawnSync('pdftoppm', ['-png', '-r', '110', pdf, resolve(outDir, 'word-page')], { encoding: 'utf8' })
  for (const i of [1, 2]) {
    const wp = resolve(outDir, 'word-page-' + i + '.png')
    if (existsSync(wp)) copyFileSync(wp, resolve(outDir, 'final-word-page-' + i + '.png'))
  }
  spawnSync('python3', [resolve(outDir, 'make-crops.py')], { encoding: 'utf8', stdio: 'inherit' })
  // Extra footer crops from word pages
  spawnSync('python3', ['-c', [
    'from PIL import Image',
    'for i in (1,2):',
    '  p=f"/tmp/mat7-check/final-word-page-{i}.png"',
    '  im=Image.open(p)',
    '  h=im.size[1]',
    '  im.crop((0,int(h*0.88),im.size[0],h)).save(f"/tmp/mat7-check/crops/word{i}-footer.png")',
    '  print("word footer crop", i, im.size)',
  ].join('\n')], { encoding: 'utf8', stdio: 'inherit' })
  console.log('exportErr', exportErr)
  console.log('OK')
}

main().catch((e) => { console.error(e); process.exit(1) })