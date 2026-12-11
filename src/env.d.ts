/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<object, object, unknown>
  export default component
}

interface ElectronAPI {
  exportPdf: (defaultName?: string) => Promise<{ ok: boolean; path?: string; canceled?: boolean; error?: string }>
  savePaper: (json: string, defaultName?: string) => Promise<{ ok: boolean; path?: string; canceled?: boolean; error?: string }>
  openPaper: () => Promise<{ ok: boolean; content?: string; path?: string; canceled?: boolean; error?: string }>
  saveBinary: (
    base64: string,
    defaultName: string,
    filters?: { name: string; extensions: string[] }[],
  ) => Promise<{ ok: boolean; path?: string; canceled?: boolean; error?: string }>
  getPathForFile?: (file: File) => string
}

interface Window {
  electronAPI?: ElectronAPI
}
