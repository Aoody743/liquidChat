import { useEffect, useRef, useState } from 'react'
import type { TranslationKey } from '../i18n/index.js'
import {
  readBackgroundFile,
  setGlassBackground,
  useBackgroundMode,
} from './backgroundStore.js'
import { defaultGlassSettings, setGlassSettings, useGlassSettings } from './glassSettings.js'
import type { GlassSettings } from './params.js'
import { GlassTabs } from './vendor/glass-tabs.js'
import { GlassButton } from './vendor/glass-button.js'
import { RangeSlider } from './vendor/controls/RangeSlider.js'
import { useTheme } from '../app/theme.js'

export const BackgroundControl = ({ t }: { t: (key: TranslationKey) => string }) => {
  const theme = useTheme()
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
      <div className="glass-controls-background">
        <div className="glass-controls-label">{t('glassBackgroundLabel')}</div>
        <GlassTabs
          size="sm"
          value={mode}
          aria-label={t('glassBackgroundLabel')}
          options={[
            { value: 'blank', label: t('glassBlank') },
            { value: 'gradient', label: t('glassGradient') },
            { value: 'image', label: t('glassImage') },
          ]}
          onValueChange={(value) => {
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
          type="file"
          accept="image/*"
          aria-label={t('glassImagePick')}
          hidden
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
      </div>
      {failed ? <span role="alert" className="glass-controls-error">{t('glassImageFailed')}</span> : null}
      <div className="glass-appearance-sliders">
        {sliders.map(({ key, label }) => (
          <RangeSlider
            key={key}
            label={label}
            theme={theme}
            size="sm"
            restFrost={0.65}
            color={theme === 'dark' ? '#7397f8' : '#4b65d8'}
            value={settings[key]}
            min={0}
            max={100}
            disabled={glassRenderer === 'css' && key === 'refraction'}
            onChange={(value) => setGlassSettings({ ...settings, [key]: value })}
          />
        ))}
      </div>
      <div className="glass-appearance-actions">
        {glassRenderer === 'css' ? <p className="glass-controls-hint">{t('glassCssHint')}</p> : null}
        <GlassButton size="sm" onClick={() => setGlassSettings(defaultGlassSettings)}>
          {t('glassReset')}
        </GlassButton>
      </div>
    </div>
  )
}
