# liquidChat

English | [简体中文](README.zh-CN.md)

A DeepSeek chat app with an Apple-style liquid glass UI. The conversation features come from [deepseek-ai/chat-demo](https://github.com/deepseek-ai/chat-demo). The refraction, chromatic dispersion, Fresnel rim, and blur come from [iyinchao/liquid-glass-studio](https://github.com/iyinchao/liquid-glass-studio). liquidChat does not claim authorship of either project. Both are MIT; see [LICENSE](LICENSE), [licenses/LICENSE-liquid-glass-studio](licenses/LICENSE-liquid-glass-studio), and [licenses/NOTICE.md](licenses/NOTICE.md).

Live site: https://aoody743.github.io/liquidChat/

No application server. The browser talks to the DeepSeek API directly. Enter an API key in Settings before the first chat.

## Run locally

Node.js 22+ and pnpm:

```sh
pnpm install
pnpm dev
```

Open http://localhost:8090.

```sh
pnpm build    # dist/, asset prefix /liquidChat/
pnpm type
pnpm lint
```

The production bundle is built for GitHub project Pages (`/liquidChat/`). For a local static preview at the server root, run `PUBLIC_PATH=/ pnpm build`. `?glass=css` forces the CSS fallback; `?glass=webgl` forces the GPU path.

## Chat features (unchanged from chat-demo)

- Multiple conversations, rename, delete, edit, regenerate, and message branches.
- Streaming replies, deep thinking, search, link reading, and citations. Stop or continue a reply.
- Attachments (upload, paste, drag), voice input, and read-aloud.
- Markdown, syntax highlighting, KaTeX, and Mermaid.
- Chinese and English, light and dark themes, mobile layout, location, history import and export.

API key and settings live in `localStorage`. Conversations and attachments live in IndexedDB. History import replaces local chats after confirmation. See [src/services/chat/history/README.md](src/services/chat/history/README.md).

## Liquid glass

A fullscreen WebGL2 canvas sits behind the UI (`GlassLayer`). It draws a moving gradient, or a picture you choose from the Wallpaper control, blurs that backdrop, and refracts it through superellipse panels: sidebar, input, message bubbles and cards, settings, search, and menus.

- **Refraction** uses the studio's thickness / Snell edge factor.
- **Dispersion** splits red, green, and blue along the normal.
- **Fresnel and glare** brighten the rim; a dark inner edge sits opposite the light.
- **Light and dark themes** load different tint, index, and rim strengths.
- **Phones, missing WebGL2, reduced transparency, or a sustained frame miss** use CSS `backdrop-filter` instead.

Details, including every added and edited file: [docs/MODIFICATIONS.md](docs/MODIFICATIONS.md). 中文步骤：[docs/MODIFICATIONS.zh-CN.md](docs/MODIFICATIONS.zh-CN.md).

## Deploy

Pushes to `main` run [.github/workflows/pages.yml](.github/workflows/pages.yml): install, typecheck, lint, build with `PUBLIC_PATH=/liquidChat/`, upload `dist/`, deploy with GitHub Pages.

The first deploy needs Pages switched on once (the Actions token cannot create the site): open [Settings → Pages](https://github.com/Aoody743/liquidChat/settings/pages) and set **Build and deployment → Source** to **GitHub Actions**. Then re-run the failed **Deploy GitHub Pages** workflow. After that, pushes to `main` publish https://aoody743.github.io/liquidChat/ .

## Layout

```text
src/
  app/            Shell, theme
  components/     Chat UI (data-glass markers only; logic unchanged)
  glass/          WebGL2 renderer, CSS fallback, wallpaper control
  i18n/           English and Chinese
  services/       API, chat, markdown, speech (unchanged)
```

## License

[MIT](LICENSE) for the chat-demo portion, Copyright (c) 2026 DeepSeek. The glass shading is adapted from liquid-glass-studio, Copyright (c) 2024 Charles Yin, also MIT. The build copies both licenses into `dist/`.
