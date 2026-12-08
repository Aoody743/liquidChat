export type GlassMode = 'webgl' | 'css'

const webglAvailable = (): boolean => {
  try {
    const canvas = document.createElement('canvas')
    return canvas.getContext('webgl2') !== null
  } catch {
    return false
  }
}

/** Query override, then mobile / low-memory / missing WebGL2, else the GPU path. */
export const resolveInitialMode = (): GlassMode => {
  const forced = new URLSearchParams(window.location.search).get('glass')
  if (forced === 'css') {
    return 'css'
  }
  if (forced === 'webgl') {
    return webglAvailable() ? 'webgl' : 'css'
  }
  if (window.matchMedia('(prefers-reduced-transparency: reduce)').matches) {
    return 'css'
  }
  if (!webglAvailable()) {
    return 'css'
  }
  if (window.matchMedia('(max-width: 768px)').matches) {
    return 'css'
  }
  const nav = navigator as Navigator & { deviceMemory?: number }
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory > 0 && nav.deviceMemory <= 2) {
    return 'css'
  }
  return 'webgl'
}

export const isGlassModeForced = (): boolean => {
  const forced = new URLSearchParams(window.location.search).get('glass')
  return forced === 'css' || forced === 'webgl'
}

/** Cap the drawing buffer so a retina desktop still lands near 60fps. */
export const chooseDpr = (cssWidth: number, cssHeight: number, quality: 'high' | 'low'): number => {
  const device = window.devicePixelRatio || 1
  const cap = quality === 'low' ? 1 : Math.min(device, 1.5)
  let dpr = cap
  const maxEdge = quality === 'low' ? 1280 : 1920
  if (cssWidth * dpr > maxEdge) {
    dpr = maxEdge / cssWidth
  }
  if (cssHeight * dpr > maxEdge) {
    dpr = Math.min(dpr, maxEdge / cssHeight)
  }
  return Math.max(0.75, dpr)
}
