import { useLayoutEffect } from 'react'
import { useBackgroundImageUrl, useBackgroundMode } from './backgroundStore.js'
import { useGlassSettings } from './glassSettings.js'
import { getGlassEngine } from './vendor/engine.js'
import { GLASS_CSS } from './vendor/glass-layer.js'

/** Shared page backdrop and stylesheet. Each glass surface owns its upstream lens. */
export const GlassLayer = () => {
  const mode = useBackgroundMode()
  const imageUrl = useBackgroundImageUrl()
  const { blur, transparency } = useGlassSettings()

  useLayoutEffect(() => {
    const renderer = getGlassEngine() ? 'webgl' : 'css'
    document.body.classList.add('liquid-glass')
    document.body.classList.add(`liquid-glass-${renderer}`)
    document.body.dataset.glassRenderer = renderer
    return () => {
      document.body.classList.remove('liquid-glass')
      document.body.classList.remove(`liquid-glass-${renderer}`)
      delete document.body.dataset.glassRenderer
    }
  }, [])

  useLayoutEffect(() => {
    const { style } = document.body
    style.setProperty('--glass-fallback-blur', `${(blur * 10.25) / 28}px`)
    style.setProperty(
      '--glass-fallback-opacity',
      String(Math.max(0.26, Math.min(0.95, 0.76 + (70 - transparency) * 0.009)))
    )
    return () => {
      style.removeProperty('--glass-fallback-blur')
      style.removeProperty('--glass-fallback-opacity')
    }
  }, [blur, transparency])

  const image = mode === 'image' ? imageUrl : null
  return (
    <>
      <style>{GLASS_CSS}</style>
      <div
        className={`glass-backdrop${image ? ' is-image' : mode === 'gradient' ? ' is-gradient' : ''}`}
        aria-hidden="true"
        style={image ? { backgroundImage: `url("${image.replace(/"/g, '')}")` } : undefined}
      />
    </>
  )
}
