import type { ComponentProps } from 'react'
import { useTheme } from '../app/theme.js'
import { GlassLayer, type GlassOptics } from './vendor/glass-layer.js'

// On light backgrounds the button's studio reflection needs less fill on a wide surface.
const lightOptics: GlassOptics = {
  reflection: 0.24,
  inner: 0.74,
  rim: 1.15,
  rimWidth: 0.9,
}

export const ClearGlassSurface = ({ children, ...props }: ComponentProps<'div'>) => {
  const theme = useTheme()

  return (
    <div {...props} data-glass-host="" data-workspace-glass="control">
      <GlassLayer
        material="clear"
        restHeight={40}
        swell={false}
        optics={theme === 'light' ? lightOptics : undefined}
      />
      {children}
    </div>
  )
}
