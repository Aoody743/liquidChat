import type { GlassCardProps } from './vendor/glass-card.js'

export const workspaceGlass = {
  tint: 0.22,
  blur: 5.6,
  optics: {
    bendMode: 'bezel',
    bendDepth: 0.2,
    bezelWidth: 12,
    refraction: 1.8,
    dispersion: 0.12,
    rimShine: 0.75,
    light: 0.28,
    rim: 0.7,
    rimWidth: 0.6,
    inner: 0.34,
    reflection: 0.18,
    caustic: 0,
    borderColor: '#ffffff',
    borderAlpha: 0.36,
    borderWidth: 0.65,
    outlineColor: '#17262e',
    outlineAlpha: 0.2,
    outlineWidth: 0.75,
    saturation: 1.08,
    dark: { tintColor: '#252c30', borderAlpha: 0.18, outlineColor: '#000000', outlineAlpha: 0.32, tint: 0.22 },
  },
} satisfies Pick<GlassCardProps, 'tint' | 'blur' | 'optics'>
