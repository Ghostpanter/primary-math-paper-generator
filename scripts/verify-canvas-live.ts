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
  page.setDefaultTimeout(15000)
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' })
  await wait(600)

  page.once('dialog', async (d) => { await d.accept() })
  const loadBtn = page.getByRole('button', { name: '载入一年级下册期末' })
  await loadBtn.click()
  await wait(2000)
  await page.screenshot({ path: resolve(outDir, '10-live-opened-grade1.png'), fullPage: true })

  await page.waitForSelector('.paper-page.canvas-mode', { timeout: 12000 }).catch(() => null)
  await page.waitForSelector('.canvas-box', { timeout: 12000 })
  await wait(800)
  const boxCount = await page.locator('.canvas-box').count()
  const titleText = await page.locator('.canvas-box').filter({ hasText: '一年级' }).first().innerText().catch(() => '')
  console.log('boxes', boxCount, 'title', titleText.replace(/\n/g, ' '))
  await page.screenshot({ path: resolve(outDir, '11-live-after-promote.png'), fullPage: true })

  const titleBox = page.locator('.canvas-box').filter({ hasText: '一年级' }).first()
  const bb = await titleBox.boundingBox()
  if (bb) {
    await page.mouse.move(bb.x + 20, bb.y + 10)
    await page.mouse.down()
    await page.mouse.move(bb.x + 60, bb.y + 40, { steps: 10 })
    await page.mouse.up()
    await wait(400)
  }
  await page.screenshot({ path: resolve(outDir, '12-live-dragged-title.png'), fullPage: true })

  // multi-select via JS API on component is hard; click two boxes with force at top-left handle area
  const boxes = page.locator('.canvas-box')
  const n = await boxes.count()
  if (n >= 2) {
    const b0 = await boxes.nth(0).boundingBox()
    const b1 = await boxes.nth(Math.min(3, n - 1)).boundingBox()
    if (b0) { await page.mouse.click(b0.x + 4, b0.y + 4) }
    if (b1) {
      await page.keyboard.down('Shift')
      await page.mouse.click(b1.x + 4, b1.y + 4)
      await page.keyboard.up('Shift')
    }
    await wait(200)
    await page.getByRole('button', { name: '组合' }).click().catch(() => {})
    await wait(200)
    page.once('dialog', async (d) => { await d.accept('直播核验组') })
    await page.getByRole('button', { name: '保存选中为模板' }).click().catch(() => {})
    await wait(400)
  }
  await page.screenshot({ path: resolve(outDir, '13-live-grouped-saved.png'), fullPage: true })

  const tpl = page.getByRole('button', { name: '直播核验组' })
  if (await tpl.count()) {
    await tpl.first().click()
    await wait(700)
  }
  await page.screenshot({ path: resolve(outDir, '14-live-insert-fragment.png'), fullPage: true })

  writeFileSync(resolve(outDir, 'live-verify-notes.txt'), 'boxes=' + boxCount + '\ntitle=' + titleText + '\n')
  await browser.close()
  preview.kill('SIGTERM')
  console.log('OK')
}

main().catch((e) => { console.error(e); process.exit(1) })
