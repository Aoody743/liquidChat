import { MAX_GLASS_PANELS } from './constants.js'

export type PanelBuffers = {
  count: number
  rects: Float32Array
  extras: Float32Array
}

const rects = new Float32Array(MAX_GLASS_PANELS * 4)
const extras = new Float32Array(MAX_GLASS_PANELS * 4)

type Candidate = {
  kind: string
  dist: number
  cx: number
  cy: number
  halfW: number
  halfH: number
  radius: number
  modal: number
}

const pool: Candidate[] = Array.from({ length: 96 }, () => ({
  kind: '',
  dist: 0,
  cx: 0,
  cy: 0,
  halfW: 0,
  halfH: 0,
  radius: 12,
  modal: 0,
}))

const defaultRadius = (kind: string): number => {
  switch (kind) {
    case 'sidebar':
      return 36
    case 'input':
      return 24
    case 'bubble':
      return 22
    case 'card':
      return 22
    case 'modal':
      return 24
    case 'panel':
      return 28
    case 'menu':
      return 12
    case 'bar':
      return 0
    case 'pill':
      return 20
    default:
      return 16
  }
}

export type PanelView = {
  width: number
  height: number
  scaleX: number
  scaleY: number
  cursorX: number
  cursorY: number
}

/** Read `[data-glass]` elements and pack the visible ones into shader uniforms. */
export const collectPanels = (view: PanelView): PanelBuffers => {
  const nodes = document.querySelectorAll<HTMLElement>('[data-glass]')
  let used = 0
  const margin = 48
  for (const el of nodes) {
    if (used >= pool.length) {
      break
    }
    const rect = el.getBoundingClientRect()
    if (rect.width < 2 || rect.height < 2) {
      continue
    }
    if (
      rect.bottom < -margin ||
      rect.top > view.height + margin ||
      rect.right < -margin ||
      rect.left > view.width + margin
    ) {
      continue
    }
    const kind = el.dataset.glass || 'card'
    const radiusAttr = Number(el.dataset.glassRadius)
    const radius = Number.isFinite(radiusAttr) ? radiusAttr : defaultRadius(kind)
    const item = pool[used]
    if (!item) {
      break
    }
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2
    const dx = centerX - view.cursorX
    const dy = centerY - view.cursorY
    item.kind = kind
    item.dist = kind === 'modal' ? -1 : dx * dx + dy * dy
    item.cx = centerX * view.scaleX
    item.cy = (view.height - centerY) * view.scaleY
    item.halfW = Math.max(1, (rect.width / 2) * view.scaleX)
    item.halfH = Math.max(1, (rect.height / 2) * view.scaleY)
    item.radius = radius * ((view.scaleX + view.scaleY) * 0.5)
    item.modal = el.closest('[data-glass="modal"]') ? 1 : 0
    used += 1
  }

  const ranked = pool.slice(0, used).sort((a, b) => a.dist - b.dist)
  const count = Math.min(MAX_GLASS_PANELS, ranked.length)
  rects.fill(0)
  extras.fill(0)
  for (let i = 0; i < count; i += 1) {
    const item = ranked[i]
    if (!item) {
      break
    }
    const o = i * 4
    rects[o] = item.cx
    rects[o + 1] = item.cy
    rects[o + 2] = item.halfW
    rects[o + 3] = item.halfH
    extras[o] = item.radius
    extras[o + 1] = item.modal
  }
  return { count, rects, extras }
}
