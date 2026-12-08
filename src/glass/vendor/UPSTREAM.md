Source: [bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass), copied from the official [registry](https://liquidglass.onemorethink.dev/r/liquid-glass.json).

The MIT-licensed renderer and selected components come from the registry. Tailwind utilities are isolated from the application's existing CSS by omitting Preflight.

`glass-layer.tsx` and `glass-popup.tsx` read the app's optional `--workspace-glass-*` variables for tint, blur, refraction, and wallpaper invalidation. Components keep the registry defaults when those variables are absent. The `data-workspace-glass` role lets the CSS fallback share the same material.

`GlassCard` exposes a CSS shadow override and identifies its host so the shared panel material can use the upstream bezel mode. An optional `bezelWidth` caps the bezel in CSS pixels on large surfaces.

`GlassPopover` can opt into the existing stretch animation. `RangeSlider` passes the value formatter and disabled state to UI SDK, can draw discrete ticks and size its resting and pressed thumb, and exposes a render-ready attribute on the canvas for the CSS fallback. The shader and spring physics are unchanged.

`glass-sweep.ts`, `glass-wave-model.ts` and `glass-wave-renderer.ts` come from the [Sweep registry item](https://liquidglass.onemorethink.dev/r/sweep.json). In liquidChat, omitting `change` plays the existing wave over the live page without a view transition. The wave files retain the MIT notices for Jakub Antalik's Distortion Waves.

The vendored files keep their upstream style and disable the app's formatting lint rules; application wrappers remain covered by the normal lint checks.
