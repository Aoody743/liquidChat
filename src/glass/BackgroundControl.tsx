import { useEffect, useRef, useState } from 'react'
import type { TranslationKey } from '../i18n/index.js'
import {
  readBackgroundFile,
  setGlassBackground,
  useBackgroundMode,
} from './backgroundStore.js'
import { defaultGlassSettings, setGlassSettings, useGlassSettings } from './glassSettings.js'
import type { GlassSettings } from './params.js'
import { GlassSegments } from './GlassSegments.js'
import { ReferenceSurface } from './ReferenceSurface.js'

/** Wallpaper switcher. Gradient is animated in the glass pass; image is a local file. */
export const BackgroundControl = ({ t }: { t: (key: TranslationKey) => string }) => {
  const [glassRenderer, setGlassRenderer] = useState(document.body.dataset.glassRenderer)
  useEffect(() => {
    const updateRenderer = () => setGlassRenderer(document.body.dataset.glassRenderer)
    const observer = new MutationObserver(updateRenderer)
    observer.observe(document.body, { attributeFilter: ['data-glass-renderer'] })
    updateRenderer()
    return () => observer.disconnect()
  }, [])
  const mode = useBackgroundMode()
  const inputRef = useRef<HTMLInputElement>(null)
  const [failed, setFailed] = useState(false)
  const settings = useGlassSettings()
  const sliders: { key: keyof GlassSettings; label: string }[] = [
    { key: 'refraction', label: t('glassRefraction') },
    { key: 'blur', label: t('glassBlur') },
    { key: 'transparency', label: t('glassTransparency') },
  ]

  return (
    <div className="glass-appearance">
      <div className="glass-appearance-demo">
        <div className="glass-live-sample" data-glass="control" data-glass-radius="40" data-glass-host="" data-glass-kind="panel">
          <ReferenceSurface kind="panel" staticGlass />
          <span data-glass-text="">{t('glassLiveSample')}</span>
        </div>
        <small>{t('glassLiveHint')}</small>
      </div>
      <div className="glass-appearance-controls">
        <h3>{t('glassMaterialTitle')}</h3>
        <div className="glass-controls-label">{t('glassBackgroundLabel')}</div>
        <GlassSegments
          value={mode}
          label={t('glassBackgroundLabel')}
          className="glass-controls-group"
          options={[
            { value: 'blank', label: t('glassBlank') },
            { value: 'gradient', label: t('glassGradient') },
            { value: 'image', label: t('glassImage') },
          ]}
          onChange={(value) => {
            setFailed(false)
            if (value === 'image') {
              inputRef.current?.click()
            } else {
              setGlassBackground({ mode: value })
            }
          }}
        />
        <input
          ref={inputRef}
          className="glass-controls-file"
          type="file"
          accept="image/*"
          aria-label={t('glassImagePick')}
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (!file) {
              return
            }
            void readBackgroundFile(file)
              .then((imageUrl) => {
                setFailed(false)
                setGlassBackground({ mode: 'image', imageUrl })
              })
              .catch(() => {
                setFailed(true)
              })
          }}
        />
        {failed ? <span className="glass-controls-error">{t('glassImageFailed')}</span> : null}
        {sliders.map(({ key, label }) => (
          <label className="glass-controls-slider" key={key}>
            <span>{label}</span>
            <input
              type="range"
              min="0"
              max="100"
              value={settings[key]}
              disabled={glassRenderer === 'css' && key === 'refraction'}
              onChange={(event) => setGlassSettings({ ...settings, [key]: Number(event.target.value) })}
            />
            <output>{settings[key]}</output>
          </label>
        ))}
        {glassRenderer === 'css' ? <p className="glass-controls-hint">{t('glassCssHint')}</p> : null}
        <button className="glass-controls-reset" type="button" onClick={() => setGlassSettings(defaultGlassSettings)}>
          {t('glassReset')}
        </button>
      </div>
    </div>
  )
}
