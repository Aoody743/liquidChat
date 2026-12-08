import { useRef, useState } from 'react'
import { useTranslate } from '../i18n/index.js'
import {
  readBackgroundFile,
  setGlassBackground,
  useBackgroundMode,
} from './backgroundStore.js'

/** Wallpaper switcher. Gradient is animated in the glass pass; image is a local file. */
export const BackgroundControl = () => {
  const t = useTranslate()
  const mode = useBackgroundMode()
  const inputRef = useRef<HTMLInputElement>(null)
  const [failed, setFailed] = useState(false)

  return (
    <div className="glass-controls" data-glass="pill" data-glass-radius="20">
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
    </div>
  )
}
