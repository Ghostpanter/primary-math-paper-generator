import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const outDir = resolve('workdir-canvas-ui-verify')
mkdirSync(outDir, { recursive: true })
async function wait(ms: number) { await new Promise((r) => setTimeout(r, ms)) }

async function main() {
  spawnSync('npm', ['run', 'build'], { cwd: resolve('.'), encoding: 'utf8', shell: true, stdio: 'inherit' })
  const preview = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4173'], {
    cwd: resolve('.'), stdio: ['ignore', 'pipe', 'pipe'], shell: true,
  })
  let ready = false
  const onData = (d: any) => { if (String(d).includes('4173')) ready = true }
  preview.stdout?.on('data', onData)
  preview.stderr?.on('data', onData)
  for (let i = 0; i < 50 && !ready; i++) await wait(200)
  await wait(800)

  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] })
  const page = await browser.newPage({ viewport: { width: 1400, height: 1100 } })
  page.setDefaultTimeout(20000)
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' })
  await wait(600)

  page.once('dialog', async (d) => { await d.accept() })
  await page.getByRole('button', { name: '载入一年级下册期末' }).click()
  await wait(2500)
  await page.screenshot({ path: resolve(outDir, '20-live-opened-grade1.png'), fullPage: true })

  await page.waitForSelector('.paper-page.canvas-mode', { timeout: 15000 }).catch(() => null)
  await page.waitForSelector('.canvas-box', { timeout: 15000 })
  await wait(1000)
  const boxCount = await page.locator('.canvas-box').count()
  const chromeBoxes = await page.evaluate(() => {
    const paper = (window as any).__PAPER__ || null
    // fall back: read from visible canvas box texts near top
    const texts = Array.from(document.querySelectorAll('.canvas-box')).map((el) => (el.textContent || '').trim()).filter(Boolean)
    return { textsTop: texts.slice(0, 8), hasPageNum: texts.some((t) => /^\d+$/.test(t) || t.includes('续')) }
  })
  const titleText = await page.locator('.canvas-box').filter({ hasText: '一年级' }).first().innerText().catch(() => '')
  console.log('boxes', boxCount, 'title', titleText.replace(/\n/g, ' '), 'chromeHint', JSON.stringify(chromeBoxes))

  const pages = page.locator('.paper-page:not(.answer-page)')
  const pc = await pages.count()
  for (let i = 0; i < Math.min(pc, 3); i++) {
    await pages.nth(i).screenshot({ path: resolve(outDir, `21-live-page-${i + 1}.png`) })
  }

  // Drag title slightly
  const titleBox = page.locator('.canvas-box').filter({ hasText: '一年级' }).first()
  const bb = await titleBox.boundingBox()
  if (bb) {
    await page.mouse.move(bb.x + 20, bb.y + 10)
    await page.mouse.down()
    await page.mouse.move(bb.x + 50, bb.y + 30, { steps: 8 })
    await page.mouse.up()
    await wait(300)
  }
  await pages.nth(0).screenshot({ path: resolve(outDir, '22-live-page1-dragged.png') })

  writeFileSync(resolve(outDir, 'live-verify-notes.txt'), `boxes=${boxCount}\ntitle=${titleText}\nchrome=${JSON.stringify(chromeBoxes)}\npages=${pc}\n`)
  await browser.close()
  preview.kill('SIGTERM')
  console.log('OK')
}

main().catch((e) => { console.error(e); process.exit(1) })
