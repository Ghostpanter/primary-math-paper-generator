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

    // 仅打印试卷区域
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
