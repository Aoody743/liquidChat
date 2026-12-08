import { useSyncExternalStore } from 'react'

export type BackgroundMode = 'blank' | 'gradient' | 'image'

type BackgroundState = {
  mode: BackgroundMode
  imageUrl: string | null
}

const STORAGE_KEY = 'liquidchat:background'

const fallback: BackgroundState = { mode: 'gradient', imageUrl: null }

const readState = (): BackgroundState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return fallback
    }
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') {
      return fallback
    }
    const record = parsed as { mode?: unknown; imageUrl?: unknown }
    const mode: BackgroundMode =
      record.mode === 'image' ? 'image' : record.mode === 'gradient' ? 'gradient' : 'blank'
    return {
      mode,
      imageUrl: typeof record.imageUrl === 'string' ? record.imageUrl : null,
    }
  } catch {
    return fallback
  }
}

let state: BackgroundState = readState()
const listeners = new Set<() => void>()

const emit = () => {
  for (const listener of listeners) {
    listener()
  }
}

const persist = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Quota or private mode: keep the image for this session only.
  }
}

export const getGlassBackground = (): BackgroundState => state

export const subscribeGlassBackground = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const setGlassBackground = (partial: Partial<BackgroundState>) => {
  state = { ...state, ...partial }
  persist()
  emit()
}

const subscribe = subscribeGlassBackground

export const useBackgroundMode = (): BackgroundMode =>
  useSyncExternalStore(subscribe, () => getGlassBackground().mode)

export const useBackgroundImageUrl = (): string | null =>
  useSyncExternalStore(subscribe, () => getGlassBackground().imageUrl)

/** Shrink a user wallpaper so it fits in localStorage and uploads quickly. */
export const readBackgroundFile = async (file: File): Promise<string> => {
  const bitmap = typeof createImageBitmap === 'function'
    ? await createImageBitmap(file).catch(() => null)
    : null
  const url = bitmap ? null : URL.createObjectURL(file)
  try {
    let image: HTMLImageElement | undefined
    if (url) {
      image = new Image()
      image.src = url
      await image.decode()
    }
    const source = bitmap ?? image
    const sourceWidth = bitmap?.width ?? image?.naturalWidth
    const sourceHeight = bitmap?.height ?? image?.naturalHeight
    if (!source || !sourceWidth || !sourceHeight) {
      throw new Error('Image could not be decoded')
    }
    const scale = Math.min(1, 1600 / Math.max(sourceWidth, sourceHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(sourceWidth * scale))
    canvas.height = Math.max(1, Math.round(sourceHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('2d context unavailable')
    }
    context.drawImage(source, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.82)
  } finally {
    bitmap?.close()
    if (url) {
      URL.revokeObjectURL(url)
    }
  }
}
