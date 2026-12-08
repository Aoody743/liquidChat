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
  refThickness: 22,
  refDistance: 0.05,
  refFactor: 1.46,
  refDispersion: 7,
  refFresnelRange: 32,
  refFresnelFactor: 0.72,
  refFresnelHardness: 0.16,
  glareAngle: -0.7,
  glareFactor: 0.85,
  glareRange: 30,
  glareHardness: 0.18,
  glareConvergence: 0.42,
  glareOppositeFactor: 0.75,
  darkEdgeWidth: 8,
  darkEdgeFactor: 0.28,
  tint: [1, 1, 1, 0.24],
  shadow: 0.28,
  blurRadius: 8,
  scrim: 0.22,
}

const darkMaterial: GlassMaterial = {
  theme: 1,
  refThickness: 24,
  refDistance: 0.055,
  refFactor: 1.55,
  refDispersion: 8,
  refFresnelRange: 34,
  refFresnelFactor: 0.5,
  refFresnelHardness: 0.18,
  glareAngle: -0.6,
  glareFactor: 0.55,
  glareRange: 32,
  glareHardness: 0.2,
  glareConvergence: 0.45,
  glareOppositeFactor: 0.7,
  darkEdgeWidth: 10,
  darkEdgeFactor: 0.72,
  tint: [0.62, 0.72, 0.95, 0.34],
  shadow: 0.5,
  blurRadius: 9,
  scrim: 0.38,
}

export const materialForTheme = (theme: Theme): GlassMaterial =>
  theme === 'dark' ? darkMaterial : lightMaterial
