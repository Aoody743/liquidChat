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
  refThickness: 64,
  refDistance: 0.14,
  refFactor: 1.72,
  refDispersion: 22,
  refFresnelRange: 28,
  refFresnelFactor: 0.9,
  refFresnelHardness: 0.12,
  glareAngle: -0.7,
  glareFactor: 0.95,
  glareRange: 26,
  glareHardness: 0.16,
  glareConvergence: 0.38,
  glareOppositeFactor: 0.72,
  darkEdgeWidth: 10,
  darkEdgeFactor: 0.35,
  tint: [1, 1, 1, 0.05],
  shadow: 0.22,
  blurRadius: 3,
  scrim: 0.28,
}

const darkMaterial: GlassMaterial = {
  theme: 1,
  refThickness: 68,
  refDistance: 0.15,
  refFactor: 1.8,
  refDispersion: 24,
  refFresnelRange: 30,
  refFresnelFactor: 0.62,
  refFresnelHardness: 0.14,
  glareAngle: -0.6,
  glareFactor: 0.7,
  glareRange: 28,
  glareHardness: 0.18,
  glareConvergence: 0.4,
  glareOppositeFactor: 0.68,
  darkEdgeWidth: 12,
  darkEdgeFactor: 0.62,
  tint: [0.7, 0.78, 1, 0.1],
  shadow: 0.4,
  blurRadius: 3,
  scrim: 0.42,
}

export const materialForTheme = (theme: Theme): GlassMaterial =>
  theme === 'dark' ? darkMaterial : lightMaterial
