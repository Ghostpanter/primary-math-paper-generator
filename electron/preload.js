const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  exportPdf: (defaultName) => ipcRenderer.invoke('export-pdf', defaultName),
  savePaper: (json, defaultName) => ipcRenderer.invoke('save-paper', json, defaultName),
  openPaper: () => ipcRenderer.invoke('open-paper'),
  saveBinary: (base64, defaultName, filters) =>
    ipcRenderer.invoke('save-binary', base64, defaultName, filters),
  svgToPng: (svg, scale) => ipcRenderer.invoke('svg-to-png', svg, scale),
  listFonts: () => ipcRenderer.invoke('list-fonts'),
})
