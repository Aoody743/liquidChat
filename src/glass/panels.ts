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
  priority: number
  area: number
  cx: number
  cy: number
  halfW: number
  halfH: number
  exponent: number
  modal: number
}

const pool: Candidate[] = Array.from({ length: 64 }, () => ({
  kind: '',
  priority: 0,
  area: 0,
  cx: 0,
  cy: 0,
  halfW: 0,
  halfH: 0,
  exponent: 4,
  modal: 0,
}))

const priorityFor = (kind: string): number => {
  switch (kind) {
    case 'modal':
      return 0
    case 'menu':
      return 1
    case 'input':
      return 2
    case 'sidebar':
      return 3
    case 'panel':
      return 4
    case 'bar':
      return 5
    case 'pill':
      return 6
    case 'bubble':
      return 7
    case 'card':
      return 8
    default:
      return 9
  }
}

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

const exponentFor = (radius: number, width: number, height: number): number => {
  const maxRadius = Math.min(width, height) / 2
  const roundness = maxRadius > 0.5 ? Math.min(1, Math.max(0, radius / maxRadius)) : 0
  // n = 2 is an ellipse, ~4 a squircle, 8 a softly squared superellipse.
  return 3.6 + (1 - roundness) * 4.4
}

export type PanelView = {
  width: number
  height: number
  scaleX: number
  scaleY: number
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
    item.kind = kind
    item.priority = priorityFor(kind)
    item.area = rect.width * rect.height
    item.cx = (rect.left + rect.width / 2) * view.scaleX
    item.cy = (view.height - (rect.top + rect.height / 2)) * view.scaleY
    item.halfW = Math.max(1, (rect.width / 2) * view.scaleX)
    item.halfH = Math.max(1, (rect.height / 2) * view.scaleY)
    item.exponent = exponentFor(radius, rect.width, rect.height)
    item.modal = kind === 'modal' ? 1 : 0
    used += 1
  }

  const ranked = pool.slice(0, used).sort((a, b) => a.priority - b.priority || b.area - a.area)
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
    extras[o] = item.exponent
    extras[o + 1] = item.modal
  }
  return { count, rects, extras }
}
