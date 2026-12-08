# liquidChat

English | [简体中文](README.zh-CN.md)

A DeepSeek chat app with an Apple-style liquid glass UI. The conversation features come from [deepseek-ai/chat-demo](https://github.com/deepseek-ai/chat-demo). The glass renderer and interactive components come from [bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass), pinned in [`src/glass/vendor/UPSTREAM.md`](src/glass/vendor/UPSTREAM.md). liquidChat does not claim authorship of either project. Both are MIT; see [LICENSE](LICENSE), [licenses/LICENSE-liquid-glass-ui](licenses/LICENSE-liquid-glass-ui), and [licenses/NOTICE.md](licenses/NOTICE.md).

Live site: https://aoody743.github.io/liquidChat/

No application server. The browser talks to the DeepSeek API directly for live replies. You can try a local demo conversation without an API key; add one in Settings to use DeepSeek.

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

The production bundle is built for GitHub project Pages (`/liquidChat/`). For a local static preview at the server root, run `PUBLIC_PATH=/ pnpm build`. WebGL2 is selected automatically, with a CSS fallback when unavailable.

## Chat features

- Multiple conversations, rename, delete, edit, regenerate, and message branches.
- Streaming replies, deep thinking, search, link reading, and citations. Stop or continue a reply.
- Attachments (upload, paste, drag), voice input, and read-aloud.
- Markdown, syntax highlighting, KaTeX, and Mermaid.
- Chinese and English, light and dark themes, mobile layout, location, history import and export.
- A local demo conversation for trying the UI without an API key.

API key and settings live in `localStorage`. Conversations and attachments live in IndexedDB. History import replaces local chats after confirmation. See [src/services/chat/history/README.md](src/services/chat/history/README.md).

## Liquid glass

A pinned copy of the upstream WebGL2 engine draws separate glass surfaces for buttons, the composer, the floating sidebar, message bubbles, and dialogs. Its DOM snapshotter paints the page behind each surface—including text and inline SVG icons—so those details bend through the lens. Buttons swell and pull toward the pointer; segmented settings controls use the upstream sliding glass lens.

The Appearance panel exposes three controls: **refraction**, **blur**, and **transparency**. Choose a blank, gradient, or local image background to make the refraction easier to see. When WebGL2 is unavailable, the surfaces fall back to CSS `backdrop-filter`.

Details, including every added and edited file: [docs/MODIFICATIONS.md](docs/MODIFICATIONS.md). 中文步骤：[docs/MODIFICATIONS.zh-CN.md](docs/MODIFICATIONS.zh-CN.md).

## Deploy

Pushes to `main` run [.github/workflows/pages.yml](.github/workflows/pages.yml): install, typecheck, lint, build with `PUBLIC_PATH=/liquidChat/`, upload `dist/`, deploy with GitHub Pages.

The first deploy needs Pages switched on once (the Actions token cannot create the site): open [Settings → Pages](https://github.com/Aoody743/liquidChat/settings/pages) and set **Build and deployment → Source** to **GitHub Actions**. Then re-run the failed **Deploy GitHub Pages** workflow. After that, pushes to `main` publish https://aoody743.github.io/liquidChat/ .

## Layout

```text
src/
  app/            Shell, theme
  components/     Chat UI (data-glass markers only; logic unchanged)
  glass/          Upstream Liquid Glass UI, app surfaces, CSS fallback, wallpaper control
  i18n/           English and Chinese
  services/       API, chat, markdown, speech (unchanged)
```

## License

[MIT](LICENSE) for the chat-demo portion, Copyright (c) 2026 DeepSeek. The glass UI is from liquid-glass, Copyright (c) 2026 Bilal Abdullah Gürşen, also MIT. The build copies both licenses into `dist/`.
