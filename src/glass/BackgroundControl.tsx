import { useRef, useState } from 'react'
import { useTranslate } from '../i18n/index.js'
import {
  readBackgroundFile,
  setGlassBackground,
  useBackgroundMode,
} from './backgroundStore.js'
import { defaultGlassSettings, setGlassSettings, useGlassSettings } from './glassSettings.js'
import type { GlassMode } from './capabilities.js'
import type { GlassSettings } from './params.js'

/** Wallpaper switcher. Gradient is animated in the glass pass; image is a local file. */
export const BackgroundControl = ({ mode: glassMode }: { mode: GlassMode }) => {
  const t = useTranslate()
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
    <details className="glass-controls">
      <summary className="glass-controls-trigger">{t('glassSettings')}</summary>
      <div className="glass-controls-panel">
        <div className="glass-controls-label">{t('glassBackgroundLabel')}</div>
        <div className="glass-controls-group" role="group" aria-label={t('glassBackgroundLabel')}>
          <button
            type="button"
            className={mode === 'blank' ? 'is-active' : undefined}
            onClick={() => {
              setFailed(false)
              setGlassBackground({ mode: 'blank' })
            }}
          >
            {t('glassBlank')}
          </button>
          <button
            type="button"
            className={mode === 'gradient' ? 'is-active' : undefined}
            onClick={() => {
              setFailed(false)
              setGlassBackground({ mode: 'gradient' })
            }}
          >
            {t('glassGradient')}
          </button>
          <button
            type="button"
            className={mode === 'image' ? 'is-active' : undefined}
            onClick={() => inputRef.current?.click()}
          >
            {t('glassImage')}
          </button>
        </div>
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
              disabled={glassMode === 'css' && key === 'refraction'}
              onChange={(event) => setGlassSettings({ ...settings, [key]: Number(event.target.value) })}
            />
            <output>{settings[key]}</output>
          </label>
        ))}
        {glassMode === 'css' ? <p className="glass-controls-hint">{t('glassCssHint')}</p> : null}
        <button className="glass-controls-reset" type="button" onClick={() => setGlassSettings(defaultGlassSettings)}>
          {t('glassReset')}
        </button>
      </div>
    </details>
  )
}
