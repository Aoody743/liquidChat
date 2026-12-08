# liquidChat

[English](README.md) | 简体中文

带 Apple 风格液态玻璃界面的 DeepSeek 聊天应用。对话功能来自 [deepseek-ai/chat-demo](https://github.com/deepseek-ai/chat-demo)，玻璃渲染器和交互组件来自 [bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass)，固定版本见 [`src/glass/vendor/UPSTREAM.md`](src/glass/vendor/UPSTREAM.md)。本仓库不主张对这两个项目的原创署名。两者都是 MIT，见 [LICENSE](LICENSE)、[licenses/LICENSE-liquid-glass-ui](licenses/LICENSE-liquid-glass-ui) 和 [licenses/NOTICE.md](licenses/NOTICE.md)。

在线地址：https://aoody743.github.io/liquidChat/

不需要自建后端。正式回复由浏览器直接请求 DeepSeek API。无需 API Key 就能先试本地演示对话；要使用 DeepSeek 时，再到设置里添加 Key。

## 本地运行

需要 Node.js 22+ 和 pnpm：

```sh
pnpm install
pnpm dev
```

打开 http://localhost:8090 。

```sh
pnpm build    # 输出 dist/，资源前缀 /liquidChat/
pnpm type
pnpm lint
```

生产包按 GitHub 项目 Pages 的路径 `/liquidChat/` 构建。若要在网站根路径本地预览，使用 `PUBLIC_PATH=/ pnpm build`。程序会自动选择 WebGL2；环境不支持时使用 CSS 回退。

## 聊天能力

与 chat-demo 一致，业务代码在 `src/services/`，这次没有改写：

- 多会话、重命名、删除、编辑问题、重新生成、消息分支。
- 流式回复、深度思考、智能搜索、链接阅读、引用来源；可停止或继续。
- 上传、粘贴、拖拽附件；语音输入和朗读。
- Markdown、代码高亮、KaTeX、Mermaid。
- 中英文、浅色 / 深色、移动端布局、位置、历史导入导出。
- 无需 API Key 即可体验的本地演示对话。

API Key 和设置在 `localStorage`。会话和附件在 IndexedDB。导入历史会在确认后替换本地会话。格式见 [src/services/chat/history/README.md](src/services/chat/history/README.md)。

## 液态玻璃

页面接入固定版本的上游 WebGL2 引擎，为按钮、输入框、悬浮侧栏、消息气泡和弹窗分别绘制玻璃。DOM 快照会读取玻璃后面的页面内容，包括文字和行内 SVG 图标，所以它们也会透过镜片折射。按钮会随鼠标鼓起、拉伸，设置里的分段选项使用上游滑动玻璃镜片。

“外观”面板只保留三个参数：**折射、模糊、通透度**。背景可以选空白、渐变或本地图片；渐变和图片更容易看出折射。设备不支持 WebGL2 时，玻璃表面会回退到 CSS `backdrop-filter`。

## 当前接入说明

逐步说明和历史文件表见 [docs/MODIFICATIONS.zh-CN.md](docs/MODIFICATIONS.zh-CN.md)。目前的接入分为几层：

1. `src/glass/vendor/` 保存固定版本的上游引擎、DOM 快照和镜片组件。
2. `GlassLayer` 在应用根部挂载上游样式和动态背景；`ReferenceSurface` 将镜片绑定到各个按钮、输入框、侧栏、消息气泡和弹窗。
3. 设置中的背景切换、三个玻璃参数和分段滑动镜片都使用独立控件。
4. 无 API Key 时发送演示消息会返回本地预设内容；填写 Key 后则使用 DeepSeek 实时回复。

## 部署

推送到 `main` 会跑 [.github/workflows/pages.yml](.github/workflows/pages.yml)：安装依赖、类型检查、lint、以 `PUBLIC_PATH=/liquidChat/` 构建、上传 `dist/` 并发布到 GitHub Pages。

第一次发布需要仓库所有者点一次 Pages（Actions 令牌不能替你创建站点）：打开 [Settings → Pages](https://github.com/Aoody743/liquidChat/settings/pages)，把 **Build and deployment → Source** 设为 **GitHub Actions**，然后重新运行失败的 **Deploy GitHub Pages** 工作流。之后每次推送到 `main` 都会更新 https://aoody743.github.io/liquidChat/ 。

## 许可证

聊天部分 [MIT](LICENSE)，Copyright (c) 2026 DeepSeek。玻璃 UI 来自 liquid-glass，Copyright (c) 2026 Bilal Abdullah Gürşen，同样是 MIT。构建会把两份许可证复制到 `dist/`。
