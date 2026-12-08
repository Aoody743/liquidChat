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
import { GlassRenderer } from './renderer.js'

/**
 * Fullscreen liquid-glass layer. WebGL2 sits behind the chat UI; phones and
 * machines without WebGL2 (or that miss the frame budget) use CSS backdrop-filter.
 */
export const GlassLayer = () => {
  const theme = useTheme()
  const backgroundMode = useBackgroundMode()
  const imageUrl = useBackgroundImageUrl()
  const [mode, setMode] = useState<GlassMode>(resolveInitialMode)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const blockedRef = useRef(false)
  const themeRef = useRef(theme)
  const backgroundModeRef = useRef(backgroundMode)
  const imageRef = useRef<HTMLImageElement | null>(null)
  themeRef.current = theme
  backgroundModeRef.current = backgroundMode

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
    if (!canvas) {
      return
    }
    let renderer: GlassRenderer
    try {
      renderer = new GlassRenderer(canvas)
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
          setMode('css')
          return
        }
      }
      const cssWidth = canvasEl.clientWidth
      const cssHeight = canvasEl.clientHeight
      if (cssWidth >= 2 && cssHeight >= 2) {
        const dpr = chooseDpr(cssWidth, cssHeight, quality)
        renderer.setViewport(cssWidth, cssHeight, dpr)
        renderer.setMaterial(materialForTheme(themeRef.current))
        const wallpaper = imageRef.current
        const useImage = backgroundModeRef.current === 'image' && wallpaper !== null
        renderer.setBackground(useImage ? 'image' : 'gradient', useImage ? wallpaper : null)
        const panels = collectPanels({
          width: cssWidth,
          height: cssHeight,
          scaleX: canvasEl.width / cssWidth,
          scaleY: canvasEl.height / cssHeight,
        })
        const time = reduced.matches ? 0 : now / 1000
        renderer.render(time, panels)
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
    canvas.addEventListener('webglcontextlost', onLost)
    document.addEventListener('visibilitychange', onVisibility)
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
      renderer.dispose()
    }
  }, [mode])

  const imageStyle = imageUrl ? { backgroundImage: `url("${imageUrl.replace(/"/g, '')}")` } : undefined

  return (
    <>
      <div
        className={imageUrl && backgroundMode === 'image' ? 'glass-backdrop is-image' : 'glass-backdrop'}
        style={imageStyle}
        aria-hidden="true"
      />
      {mode === 'webgl' ? <canvas ref={canvasRef} className="glass-canvas" aria-hidden="true" /> : null}
      <BackgroundControl />
    </>
  )
}
