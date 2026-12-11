/**
 * 页眉页脚占位符渲染
 */
import type { PaperChrome, PaperMeta, ChromeLine } from '../types/paper'
import { ensureChrome } from '../types/paper'

export interface ChromeContext {
  page: number
  pages: number
  isFirst: boolean
}

export function resolveChromeText(template: string, meta: PaperMeta, ctx: ChromeContext): string {
  const chrome = ensureChrome(meta)
  const map: Record<string, string> = {
    title: meta.title || '',
    page: String(ctx.page),
    pages: String(ctx.pages),
    school: meta.school || '',
    class: meta.className || '',
    name: meta.studentName || '',
    date: meta.date || '',
    score: meta.totalScore || '',
    continue: chrome.continuePrefix || '',
  }
  return String(template || '').replace(/\{\{\s*(title|page|pages|school|class|name|date|score|continue)\s*\}\}/g, (_, key: string) => map[key] ?? '')
}

export function resolveChromeLine(line: ChromeLine, meta: PaperMeta, ctx: ChromeContext): ChromeLine {
  return {
    left: resolveChromeText(line.left, meta, ctx),
    center: resolveChromeText(line.center, meta, ctx),
    right: resolveChromeText(line.right, meta, ctx),
  }
}

export function headerForPage(meta: PaperMeta, ctx: ChromeContext): ChromeLine {
  const chrome = ensureChrome(meta)
  return resolveChromeLine(ctx.isFirst ? chrome.firstHeader : chrome.continueHeader, meta, ctx)
}

export function footerForPage(meta: PaperMeta, ctx: ChromeContext): ChromeLine {
  const chrome = ensureChrome(meta)
  return resolveChromeLine(ctx.isFirst ? chrome.firstFooter : chrome.continueFooter, meta, ctx)
}

export function chromeLineEmpty(line: ChromeLine): boolean {
  return !line.left && !line.center && !line.right
}
