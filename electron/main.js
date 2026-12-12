const { app, BrowserWindow, ipcMain, dialog } = require('electron')
const path = require('path')
const fs = require('fs')

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
  })

  win.once('ready-to-show', () => win.show())

  if (isDev) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173')
    win.webContents.openDevTools({ mode: 'detach' })
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  return win
}

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

function getParent() {
  return BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0]
}

ipcMain.handle('export-pdf', async (_evt, defaultName = '试卷.pdf') => {
  const win = getParent()
  if (!win) return { ok: false, error: 'no window' }
  try {
    const { filePath, canceled } = await dialog.showSaveDialog(win, {
      title: '导出 PDF',
      defaultPath: defaultName,
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    })
    if (canceled || !filePath) return { ok: false, canceled: true }

    await win.webContents.executeJavaScript(`document.body.classList.add('printing')`)
    const pdf = await win.webContents.printToPDF({
      printBackground: true,
      landscape: false,
      pageSize: 'A4',
      margins: { marginType: 'none' },
      preferCSSPageSize: true,
      displayHeaderFooter: false,
    })
    await win.webContents.executeJavaScript(`document.body.classList.remove('printing')`)
    fs.writeFileSync(filePath, pdf)
    return { ok: true, path: filePath }
  } catch (e) {
    try {
      await getParent()?.webContents.executeJavaScript(`document.body.classList.remove('printing')`)
    } catch (_) {}
    return { ok: false, error: String(e) }
  }
})

ipcMain.handle('save-paper', async (_evt, json, defaultName = '试卷.json') => {
  const win = getParent()
  try {
    const { filePath, canceled } = await dialog.showSaveDialog(win, {
      title: '保存试卷',
      defaultPath: defaultName,
      filters: [{ name: '试卷 JSON', extensions: ['json'] }],
    })
    if (canceled || !filePath) return { ok: false, canceled: true }
    fs.writeFileSync(filePath, json, 'utf8')
    return { ok: true, path: filePath }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
})

ipcMain.handle('open-paper', async () => {
  const win = getParent()
  try {
    const { filePaths, canceled } = await dialog.showOpenDialog(win, {
      title: '打开试卷',
      filters: [{ name: '试卷 JSON', extensions: ['json'] }],
      properties: ['openFile'],
    })
    if (canceled || !filePaths?.length) return { ok: false, canceled: true }
    const content = fs.readFileSync(filePaths[0], 'utf8')
    return { ok: true, content, path: filePaths[0] }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
})

ipcMain.handle('save-binary', async (_evt, base64, defaultName, filters) => {
  const win = getParent()
  try {
    const { filePath, canceled } = await dialog.showSaveDialog(win, {
      title: '导出文件',
      defaultPath: defaultName,
      filters: filters || [{ name: 'All', extensions: ['*'] }],
    })
    if (canceled || !filePath) return { ok: false, canceled: true }
    fs.writeFileSync(filePath, Buffer.from(base64, 'base64'))
    return { ok: true, path: filePath }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
})

/** 主进程 SVG→PNG（@resvg/resvg-js），供 Word 导出嵌入 */
ipcMain.handle('capture-rect', async (evt, rect) => {
  try {
    const win = BrowserWindow.fromWebContents(evt.sender)
    if (!win) return { ok: false, error: 'no window' }
    const img = await win.capturePage({
      x: Math.max(0, Math.round(rect.x || 0)),
      y: Math.max(0, Math.round(rect.y || 0)),
      width: Math.max(1, Math.round(rect.width || 1)),
      height: Math.max(1, Math.round(rect.height || 1)),
    })
    return { ok: true, base64: img.toPNG().toString('base64') }
  } catch (e) {
    return { ok: false, error: String(e && e.message ? e.message : e) }
  }
})

ipcMain.handle('svg-to-png', async (_evt, svg, scale = 2) => {
  try {
    const { Resvg } = require('@resvg/resvg-js')
    const widthMatch = String(svg).match(/\bwidth\s*=\s*["']?(\d+(?:\.\d+)?)/i)
    const baseW = widthMatch ? Number(widthMatch[1]) : 120
    const targetW = Math.max(40, Math.round(baseW * (scale || 2)))
    const resvg = new Resvg(String(svg), {
      fitTo: { mode: 'width', value: targetW },
      background: 'white',
    })
    const pngData = resvg.render().asPng()
    return { ok: true, base64: Buffer.from(pngData).toString('base64') }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
})

/** 列出本机已安装字体 */
ipcMain.handle('list-fonts', async () => {
  try {
    const fontList = require('font-list')
    const fonts = await fontList.getFonts({ disableQuoting: true })
    const cleaned = (fonts || [])
      .map((f) => String(f).replace(/^"|"$/g, '').trim())
      .filter(Boolean)
    // 中文字体优先排前
    const cn = cleaned.filter((f) => /[\u4e00-\u9fff]|SimSun|SimHei|KaiTi|Microsoft YaHei|FangSong|Noto Sans CJK|Noto Serif CJK|PingFang|Source Han/i.test(f))
    const rest = cleaned.filter((f) => !cn.includes(f))
    return { ok: true, fonts: [...new Set([...cn, ...rest])] }
  } catch (e) {
    return {
      ok: false,
      error: String(e),
      fonts: ['宋体', '楷体', '黑体', '微软雅黑'],
    }
  }
})
