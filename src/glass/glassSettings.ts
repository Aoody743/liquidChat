import { useSyncExternalStore } from 'react'
import type { GlassSettings } from './params.js'

const key = 'liquidchat:glass-settings'
export const defaultGlassSettings: GlassSettings = { refraction: 50, blur: 28, transparency: 70 }

const readSettings = (): GlassSettings => {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}') as Partial<GlassSettings>
    const value = (name: keyof GlassSettings) => {
      const stored = saved[name]
      return typeof stored === 'number' && Number.isFinite(stored)
        ? Math.max(0, Math.min(100, stored))
        : defaultGlassSettings[name]
    }
    return { refraction: value('refraction'), blur: value('blur'), transparency: value('transparency') }
  } catch {
    return defaultGlassSettings
  }
}

let settings = readSettings()
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useGlassSettings = () => useSyncExternalStore(subscribe, () => settings)

export const setGlassSettings = (next: GlassSettings) => {
  settings = next
  try {
    localStorage.setItem(key, JSON.stringify(settings))
  } catch {
    // Keep the settings for this session if storage is unavailable.
  }
  for (const listener of listeners) {
    listener()
  }
}
