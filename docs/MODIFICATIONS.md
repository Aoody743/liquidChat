# liquidChat modification notes

## Current glass implementation (2026-12-08)

The initial custom shader renderer described below has been replaced. The current UI vendors the MIT-licensed renderer and interaction components from [bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass), pinned at the revision listed in [`src/glass/vendor/UPSTREAM.md`](../src/glass/vendor/UPSTREAM.md). App-specific wrappers bind the upstream glass to buttons, inputs, the sidebar, user-message bubbles, and dialogs. The DOM snapshotter captures text and inline SVG icons behind each surface; the upstream button motion and segmented-control lens are retained. The Appearance panel keeps only refraction, blur, and transparency controls. A local demo chat works without an API key.

The sections after this note are the historical record of the earlier renderer. They no longer describe the current runtime pipeline.

This document is the full change log for turning [deepseek-ai/chat-demo](https://github.com/deepseek-ai/chat-demo) into **liquidChat**, with a liquid-glass layer adapted from [iyinchao/liquid-glass-studio](https://github.com/iyinchao/liquid-glass-studio).

中文说明见 [MODIFICATIONS.zh-CN.md](./MODIFICATIONS.zh-CN.md).

## What stayed the same

Chat behavior is the original demo. These areas were not rewritten:

- `src/services/api/` — HTTP, SSE, speech endpoints
- `src/services/chat/` — sessions, branches, IndexedDB, import/export
- `src/services/markdown/`, `src/services/speech/`, `src/services/settings.ts`
- Message send / regenerate / stop, voice input, read-aloud, search citations, Markdown, KaTeX, Mermaid

UI components only gained `data-glass*` attributes and, in one welcome stylesheet, padding so the greeting sits on a glass pill. No chat state machine changed.

## Steps

1. **Copy chat-demo** as the application shell (Rspack, React 18, the existing Pages workflow).
2. **Read liquid-glass-studio** (`src/shaders/fragment-main.glsl`, blur passes, `sdf.glsl`) and keep its optical model: thickness-based Snell factor, per-channel dispersion (`N_R` / `N_G` / `N_B`), Fresnel rim, angle glare, dark edge, and a two-pass gaussian blur of the backdrop.
3. **Add `src/glass/`** as a standalone renderer. The chat tree mounts one `<GlassLayer />` behind the frame. Panels are discovered from the DOM (`[data-glass]`) instead of being hardcoded into each component's logic.
4. **Clear the opaque page fills** in glass mode (`data-glass-clear`, transparent `[data-glass]` backgrounds) so the canvas shows through. Sticky session labels keep a small veil (`data-glass-sticky`) so names do not scroll through the header.
5. **Modals and menus** also get a CSS `backdrop-filter` veil. They are portaled above other HTML, and a canvas behind the page cannot frost that HTML by itself.
6. **Theme.** `materialForTheme()` swaps tint, IOR, dispersion, Fresnel, glare, and shadow when `body` is light or dark. The animated wallpaper uses the same switch.
7. **Wallpaper control.** Gradient (default) or a local image, stored in `localStorage` under `liquidchat:background`.
8. **Mobile / no WebGL2 / reduced transparency / sustained slow frames** use CSS `backdrop-filter` instead of the canvas. `?glass=webgl` and `?glass=css` override the choice.
9. **GitHub Pages.** Production `publicPath` is `/liquidChat/`. `.github/workflows/pages.yml` builds on push to `main` and deploys with `actions/deploy-pages`. The first run needs Pages set to **GitHub Actions** in the repo settings; `GITHUB_TOKEN` cannot create the site.

## Renderer pipeline

`GlassRenderer` (WebGL2):

1. Half-resolution pass draws the animated gradient or the cover-fitted user image.
2. Separable gaussian blur (vertical, then horizontal) produces the frosted sample.
3. The fullscreen pass evaluates up to 20 superellipse panels. Inside a panel it refracts the sharp and blurred backdrops with chromatic offsets, then adds Fresnel, glare, tint, and a dark inner rim. Outside, it draws the sharp wallpaper plus a contact shadow.

Coordinates come from `getBoundingClientRect()` every frame, so scrolling messages stay aligned. The superellipse exponent is derived from the element's corner radius: pills stay squircles, large panels stay softly squared.

## Key files

### Added

| Path | Role |
| --- | --- |
| `src/glass/GlassLayer.tsx` | React owner: mode switch, rAF loop, CSS fallback |
| `src/glass/BackgroundControl.tsx` | Gradient / image switch |
| `src/glass/backgroundStore.ts` | Wallpaper preference |
| `src/glass/renderer.ts` | WebGL2 passes |
| `src/glass/shaders.ts` | Vertex, backdrop, blur, glass fragment |
| `src/glass/panels.ts` | DOM measurement and uniform packing |
| `src/glass/params.ts` | Light / dark material |
| `src/glass/capabilities.ts` | WebGL2, mobile, DPR cap |
| `src/glass/constants.ts` | Panel and blur limits |
| `src/glass/glass.css` | Stacking, transparent shells, CSS fallback |
| `licenses/LICENSE-liquid-glass-studio` | Upstream MIT license |
| `licenses/NOTICE.md` | Attribution |

### Edited

| Path | Change |
| --- | --- |
| `package.json` | name `liquidChat`, version `1.0.0` |
| `src/index.html` | title `liquidChat`, icon |
| `src/main.tsx` | import `glass.css` |
| `src/app/App.tsx` | mount `GlassLayer`, mark the frame |
| `src/i18n/en.ts`, `src/i18n/zh.ts` | app name and wallpaper strings |
| `rspack.config.ts` | `publicPath` `/liquidChat/` in production; copy `licenses/` |
| `.github/workflows/pages.yml` | `PUBLIC_PATH=/liquidChat/` |
| `src/components/sider/Sider.tsx` | `data-glass="sidebar"` |
| `src/components/sider/CollapsedSider.tsx` | `data-glass="pill"` |
| `src/components/chatInput/ChatInput.tsx` | `data-glass="input"` |
| `src/components/messages/UserMessage.tsx` | bubble + editor |
| `src/components/messages/AssistantMessage.tsx` | `data-glass="card"` |
| `src/components/base/Modal.tsx` | modal glass + overlay hook |
| `src/components/base/Menu.tsx`, `Select.tsx` | menu glass |
| `src/components/search/SearchPanel.tsx` | `data-glass="panel"` |
| `src/components/session/SessionView.tsx` | header bar, clear the input well |
| `src/components/session/Welcome.tsx`, `Welcome.module.css` | greeting pill |
| `src/components/session/MobileHeader.tsx` | top bar |

## Run locally

```sh
pnpm install
pnpm dev
```

Open http://localhost:8090. The production bundle expects to be hosted at `/liquidChat/`:

```sh
pnpm build
```

To preview that bundle on a local static server, either set `PUBLIC_PATH=/` for the build or serve `dist/` as the `/liquidChat/` path.
