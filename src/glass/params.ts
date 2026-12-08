import type { Theme } from '../app/theme.js'

/**
 * Glass material. Field ranges follow liquid-glass-studio's controls
 * (thickness, IOR, dispersion, Fresnel, glare, dark edge) so light and dark
 * themes stay in the same optical model with different tint and rim strength.
 */
export type GlassMaterial = {
  theme: 0 | 1
  refThickness: number
  refDistance: number
  refFactor: number
  refDispersion: number
  refFresnelRange: number
  refFresnelFactor: number
  refFresnelHardness: number
  glareAngle: number
  glareFactor: number
  glareRange: number
  glareHardness: number
  glareConvergence: number
  glareOppositeFactor: number
  darkEdgeWidth: number
  darkEdgeFactor: number
  tint: [number, number, number, number]
  shadow: number
  blurRadius: number
  scrim: number
}

const lightMaterial: GlassMaterial = {
  theme: 0,
  refThickness: 16,
  refDistance: 0.065,
  refFactor: 1.28,
  refDispersion: 3.5,
  refFresnelRange: 22,
  refFresnelFactor: 0.38,
  refFresnelHardness: 0.22,
  glareAngle: -0.7,
  glareFactor: 0.28,
  glareRange: 18,
  glareHardness: 0.2,
  glareConvergence: 0.45,
  glareOppositeFactor: 0.55,
  darkEdgeWidth: 5,
  darkEdgeFactor: 0.16,
  tint: [1, 1, 1, 0.08],
  shadow: 0.045,
  blurRadius: 4,
  scrim: 0.2,
}

const darkMaterial: GlassMaterial = {
  theme: 1,
  refThickness: 16,
  refDistance: 0.065,
  refFactor: 1.32,
  refDispersion: 3.5,
  refFresnelRange: 22,
  refFresnelFactor: 0.26,
  refFresnelHardness: 0.2,
  glareAngle: -0.6,
  glareFactor: 0.2,
  glareRange: 18,
  glareHardness: 0.2,
  glareConvergence: 0.45,
  glareOppositeFactor: 0.5,
  darkEdgeWidth: 5,
  darkEdgeFactor: 0.32,
  tint: [0.38, 0.42, 0.5, 0.1],
  shadow: 0.08,
  blurRadius: 4,
  scrim: 0.34,
}

export type GlassSettings = { refraction: number; blur: number; transparency: number }

export const materialForTheme = (theme: Theme, settings: GlassSettings): GlassMaterial => {
  const base = theme === 'dark' ? darkMaterial : lightMaterial
  return {
    ...base,
    refDistance: 0.015 + settings.refraction * 0.001,
    blurRadius: Math.max(1, Math.round(1 + settings.blur * 0.11)),
    tint: [base.tint[0], base.tint[1], base.tint[2], 0.28 * (1 - settings.transparency / 100)],
  }
}
