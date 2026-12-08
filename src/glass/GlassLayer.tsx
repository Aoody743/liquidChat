import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTheme } from '../app/theme.js'
import {
  chooseDpr,
  isGlassModeForced,
  resolveInitialMode,
  type GlassMode,
} from './capabilities.js'
import { BackgroundControl } from './BackgroundControl.js'
import {
  useBackgroundImageUrl,
  useBackgroundMode,
} from './backgroundStore.js'
import { collectPanels } from './panels.js'
import { materialForTheme } from './params.js'
import { useGlassSettings } from './glassSettings.js'
import { GlassRenderer } from './renderer.js'

/**
 * Fullscreen liquid-glass layer. WebGL2 sits behind the chat UI; phones and
 * machines without WebGL2 (or that miss the frame budget) use CSS backdrop-filter.
 */
export const GlassLayer = () => {
  const theme = useTheme()
  const backgroundMode = useBackgroundMode()
  const imageUrl = useBackgroundImageUrl()
  const settings = useGlassSettings()
  const [mode, setMode] = useState<GlassMode>(resolveInitialMode)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const popupRef = useRef<HTMLCanvasElement>(null)
  const blockedRef = useRef(false)
  const themeRef = useRef(theme)
  const backgroundModeRef = useRef(backgroundMode)
  const imageRef = useRef<HTMLImageElement | null>(null)
  const settingsRef = useRef(settings)
  const pointerRef = useRef({
    x: 0,
    y: 0,
    sx: 0,
    sy: 0,
    vx: 0,
    vy: 0,
    active: false,
    seen: false,
  })
  themeRef.current = theme
  backgroundModeRef.current = backgroundMode
  settingsRef.current = settings

  useEffect(() => {
    const style = document.body.style
    style.setProperty('--glass-blur', `${4 + settings.blur * 0.2}px`)
    style.setProperty('--glass-opacity', `${0.16 + (100 - settings.transparency) * 0.004}`)
    style.setProperty('--glass-opacity-dark', `${0.22 + (100 - settings.transparency) * 0.004}`)
    return () => {
      style.removeProperty('--glass-blur')
      style.removeProperty('--glass-opacity')
      style.removeProperty('--glass-opacity-dark')
    }
  }, [settings])

  useLayoutEffect(() => {
    const body = document.body
    body.classList.add('liquid-glass')
    body.classList.toggle('liquid-glass-webgl', mode === 'webgl')
    body.classList.toggle('liquid-glass-css', mode === 'css')
    body.dataset.glassMode = mode
    return () => {
      body.classList.remove('liquid-glass', 'liquid-glass-webgl', 'liquid-glass-css')
      delete body.dataset.glassMode
    }
  }, [mode])

  useEffect(() => {
    if (!imageUrl) {
      imageRef.current = null
      return
    }
    let cancelled = false
    const image = new Image()
    image.onload = () => {
      if (!cancelled) {
        imageRef.current = image
      }
    }
    image.src = imageUrl
    return () => {
      cancelled = true
    }
  }, [imageUrl])

  useEffect(() => {
    if (isGlassModeForced()) {
      return
    }
    const query = window.matchMedia('(max-width: 768px)')
    const onChange = () => {
      if (query.matches) {
        setMode('css')
        return
      }
      if (!blockedRef.current) {
        setMode(resolveInitialMode())
      }
    }
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (mode !== 'webgl') {
      return
    }
    const canvas = canvasRef.current
    const popupCanvas = popupRef.current
    if (!canvas || !popupCanvas) {
      return
    }
    let renderer: GlassRenderer
    let popupRenderer: GlassRenderer | null = null
    try {
      renderer = new GlassRenderer(canvas)
      renderer.setLayer(0)
      popupRenderer = new GlassRenderer(popupCanvas, { transparent: true })
      popupRenderer.setLayer(1)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'WebGL2 failed'
      document.body.dataset.glassError = message.slice(0, 400)
      setMode('css')
      return
    }
    delete document.body.dataset.glassError

    let frame = 0
    let frames = 0
    let slow = 0
    let last = performance.now()
    let quality: 'high' | 'low' = 'high'
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const canvasEl = canvas

    const loop = (now: number) => {
      const dt = now - last
      last = now
      if (dt > 28 && frames > 5) {
        slow += 1
      }
      frames += 1
      // A short hitch should not disable the GPU path. Only a sustained miss,
      // after a resolution drop, falls back — and an explicit ?glass=webgl stays.
      if (frames >= 180) {
        const struggling = slow > frames * 0.55
        frames = 0
        slow = 0
        if (struggling && quality === 'high') {
          quality = 'low'
        } else if (struggling && quality === 'low' && !isGlassModeForced()) {
          blockedRef.current = true
          document.body.dataset.glassError = 'frame budget exceeded'
          renderer.dispose()
          popupRenderer?.dispose()
          setMode('css')
          return
        }
      }
      const cssWidth = canvasEl.clientWidth
      const cssHeight = canvasEl.clientHeight
      if (cssWidth >= 2 && cssHeight >= 2) {
        const pointer = pointerRef.current
        const step = Math.min(0.05, Math.max(0.001, dt / 1000))
        if (pointer.active) {
          pointer.vx += (pointer.x - pointer.sx) * 68 * step
          pointer.vy += (pointer.y - pointer.sy) * 68 * step
          const damp = Math.exp(-6.5 * step)
          pointer.vx *= damp
          pointer.vy *= damp
          pointer.sx += pointer.vx * step
          pointer.sy += pointer.vy * step
        }
        const dpr = chooseDpr(cssWidth, cssHeight, quality)
        renderer.setViewport(cssWidth, cssHeight, dpr)
        const scaleX = canvasEl.width / cssWidth
        const scaleY = canvasEl.height / cssHeight
        const stretchX = Math.max(-28, Math.min(28, pointer.vx * 0.018 * scaleX))
        const stretchY = Math.max(-28, Math.min(28, -pointer.vy * 0.018 * scaleY))
        const material = materialForTheme(themeRef.current, settingsRef.current)
        const wallpaper = imageRef.current
        const backgroundMode = backgroundModeRef.current
        const wallpaperMode =
          backgroundMode === 'image' && wallpaper ? 'image' : backgroundMode === 'gradient' ? 'gradient' : 'blank'
        renderer.setMaterial(material)
        renderer.setBackground(wallpaperMode, wallpaperMode === 'image' ? wallpaper : null)
        renderer.setFlow({
          x: pointer.sx * scaleX,
          y: (cssHeight - pointer.sy) * scaleY,
          radius: 0.0,
          stretchX,
          stretchY,
          merge: 0.0,
        })
        const panels = collectPanels({
          width: cssWidth,
          height: cssHeight,
          scaleX,
          scaleY,
          cursorX: pointer.sx,
          cursorY: pointer.sy,
        })
        const time = reduced.matches ? 0 : now / 1000
        renderer.render(time, panels)
        if (popupRenderer) {
          popupRenderer.setViewport(cssWidth, cssHeight, dpr)
          popupRenderer.setMaterial(material)
          popupRenderer.setBackground(wallpaperMode, wallpaperMode === 'image' ? wallpaper : null)
          let popupOpen = false
          for (let index = 0; index < panels.count; index += 1) {
            if ((panels.extras[index * 4 + 1] ?? 0) > 0.5) {
              popupOpen = true
              break
            }
          }
          if (!popupOpen) {
            popupRenderer.clearTransparent()
          } else {
            popupRenderer.setFlow({
              x: pointer.sx * scaleX,
              y: (cssHeight - pointer.sy) * scaleY,
              radius: 0.0,
              stretchX,
              stretchY,
              merge: 0.0,
            })
            popupRenderer.render(time, panels)
          }
        }
      }
      if (!document.hidden) {
        frame = requestAnimationFrame(loop)
      }
    }

    const onVisibility = () => {
      if (!document.hidden) {
        last = performance.now()
        frame = requestAnimationFrame(loop)
      }
    }
    const onPointerMove = (event: PointerEvent) => {
      const pointer = pointerRef.current
      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.active = true
      if (!pointer.seen) {
        pointer.sx = pointer.x
        pointer.sy = pointer.y
        pointer.seen = true
      }
    }
    const onPointerLeave = () => {
      pointerRef.current.active = false
    }
    canvas.addEventListener('webglcontextlost', onLost)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerleave', onPointerLeave)
    frame = requestAnimationFrame(loop)

    function onLost(event: Event) {
      event.preventDefault()
      blockedRef.current = true
      document.body.dataset.glassError = 'webgl context lost'
      setMode('css')
    }

    return () => {
      cancelAnimationFrame(frame)
      canvas.removeEventListener('webglcontextlost', onLost)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
      renderer.dispose()
      popupRenderer?.dispose()
    }
  }, [mode])

  const imageStyle =
    backgroundMode === 'image' && imageUrl
      ? { backgroundImage: `url("${imageUrl.replace(/"/g, '')}")` }
      : undefined
  const backdropClass =
    backgroundMode === 'image' && imageUrl
      ? 'glass-backdrop is-image'
      : backgroundMode === 'gradient'
        ? 'glass-backdrop is-gradient'
        : 'glass-backdrop'

  return (
    <>
      <div className={backdropClass} style={imageStyle} aria-hidden="true" />
      {mode === 'webgl' ? (
        <>
          <canvas ref={canvasRef} className="glass-canvas" aria-hidden="true" />
          <canvas ref={popupRef} className="glass-canvas glass-canvas-popup" aria-hidden="true" />
        </>
      ) : null}
      <BackgroundControl mode={mode} />
    </>
  )
}
