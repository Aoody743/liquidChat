import { useMemo } from 'react'
import { useTheme } from '../app/theme.js'
import { useGlassSettings } from './glassSettings.js'
import { GlassLayer as UpstreamGlassLayer, type GlassOptics } from './vendor/glass-layer.js'
export { GlassLens } from './vendor/glass-lens.js'

type Surface = 'button' | 'input' | 'panel' | 'dialog'

const card: GlassOptics = {
  bendMode: 'radial',
  bendDepth: 0.7,
  bendCurve: 12,
  borderColor: '#000',
  borderAlpha: 0,
  borderWidth: 0.95,
  outlineAlpha: 0,
  outlineWidth: 0.1,
  saturation: 1.5,
  dispersion: 0,
  light: 0,
  cursorLight: false,
  shadow: 0,
  dark: { tintColor: '#282828', borderColor: '#fff', borderAlpha: 0.45, outlineAlpha: 0.17 },
}

const dialog: GlassOptics = {
  ...card,
  borderAlpha: 0.08,
  borderWidth: 0.3,
  frostMix: 0.89,
  frostEdge: 1.15,
  dark: { ...card.dark, tintColor: '#000', borderAlpha: 0.79 },
}

const input: GlassOptics = {
  bendMode: 'bezel',
  bendDepth: 0.36,
  refraction: 2,
  dispersion: 0.48,
  rimShine: 0.65,
}

const opticsByKind: Record<Surface, GlassOptics> = {
  button: {},
  input,
  panel: card,
  dialog,
}

const blurByKind: Record<Surface, number> = { button: 0, input: 2, panel: 3, dialog: 10.25 }
const tintByKind: Record<Surface, number> = { button: 0.6, input: 0.44, panel: 0.75, dialog: 0.6 }

/** Reference-kit glass optics bound to the app's three user-adjustable values. */
export const ReferenceSurface = ({
  kind = 'button',
  material = 'clear',
  staticGlass = false,
  pulse,
}: {
  kind?: Surface
  material?: 'clear' | 'tinted'
  staticGlass?: boolean
  pulse?: number
}) => {
  const settings = useGlassSettings()
  const theme = useTheme()
  const tint = Math.max(
    0.08,
    Math.min(0.96, tintByKind[kind] + (70 - settings.transparency) * 0.008)
  )
  const optics = useMemo<GlassOptics>(() => {
    const base = opticsByKind[kind]
    return { ...base, refraction: ((base.refraction ?? 1) * settings.refraction) / 50 }
  }, [kind, settings.refraction])

  return (
    <UpstreamGlassLayer
      material={material}
      tint={tint}
      blur={(blurByKind[kind] * settings.blur) / 28}
      optics={{ ...optics, dark: { ...optics.dark, tintColor: theme === 'dark' ? '#141826' : undefined } }}
      swell={kind === 'button' && !staticGlass}
      pull={kind === 'button' && !staticGlass}
      pulse={pulse}
    />
  )
}
