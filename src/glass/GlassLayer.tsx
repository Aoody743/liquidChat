import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { useBackgroundImageUrl, useBackgroundMode } from './backgroundStore.js'
import { useGlassSettings } from './glassSettings.js'
import { getGlassEngine } from './vendor/engine.js'
import { GLASS_CSS } from './vendor/glass-layer.js'

/** Shared page backdrop and stylesheet. Each glass surface owns its upstream lens. */
export const GlassLayer = () => {
  const mode = useBackgroundMode()
  const imageUrl = useBackgroundImageUrl()
  const { refraction, blur, transparency } = useGlassSettings()
  const backdropRevision = useRef(0)

  useLayoutEffect(() => {
    const renderer = getGlassEngine() ? 'webgl' : 'css'
    document.body.dataset.glassRenderer = renderer
    return () => {
      delete document.body.dataset.glassRenderer
    }
  }, [])

  useLayoutEffect(() => {
    // The engine already invalidates its views when the root style changes.
    const { style } = document.documentElement
    const cover = 1 - transparency / 100
    const properties = {
      '--workspace-glass-panel-opacity': 0.04 + 0.6 * cover,
      '--workspace-glass-control-opacity': 0.035 + 0.37 * cover,
      '--workspace-glass-overlay-opacity': 0.10 + 0.7 * cover,
      '--workspace-glass-blur': `${blur * 0.2}px`,
      '--workspace-glass-control-blur': `${blur * 0.09}px`,
      '--workspace-glass-overlay-blur': `${blur * 0.27}px`,
      '--workspace-glass-refraction': refraction / 50,
    }
    for (const [name, value] of Object.entries(properties)) {
      style.setProperty(name, String(value))
    }
    return () => {
      for (const name of Object.keys(properties)) {
        style.removeProperty(name)
      }
    }
  }, [refraction, blur, transparency])

  useLayoutEffect(() => {
    const { style } = document.documentElement
    backdropRevision.current += 1
    style.setProperty('--workspace-glass-backdrop', String(backdropRevision.current))
    return () => {
      style.removeProperty('--workspace-glass-backdrop')
    }
  }, [mode, imageUrl])

  const image = mode === 'image' ? imageUrl : null
  return (
    <>
      <style>{GLASS_CSS}</style>
      <div
        className={`glass-backdrop${image ? ' is-image' : mode === 'gradient' ? ' is-gradient' : ''}`}
        aria-hidden="true"
        style={image ? { '--workspace-wallpaper': `url("${image.replace(/"/g, '')}")` } as CSSProperties : undefined}
      />
    </>
  )
}
