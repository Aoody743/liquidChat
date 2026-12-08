# liquidChat

[English](README.md) | 简体中文

带 Apple 风格液态玻璃界面的 DeepSeek 聊天应用。对话功能来自 [deepseek-ai/chat-demo](https://github.com/deepseek-ai/chat-demo)，折射、色散、菲涅尔和模糊来自 [iyinchao/liquid-glass-studio](https://github.com/iyinchao/liquid-glass-studio)。本仓库不主张对这两个项目的原创署名。两者都是 MIT，见 [LICENSE](LICENSE)、[licenses/LICENSE-liquid-glass-studio](licenses/LICENSE-liquid-glass-studio) 和 [licenses/NOTICE.md](licenses/NOTICE.md)。

在线地址：https://aoody743.github.io/liquidChat/

不需要自建后端。浏览器直接请求 DeepSeek API。第一次聊天前请在设置里填写 API Key。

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

生产包按 GitHub 项目 Pages 的路径 `/liquidChat/` 构建。若要在网站根路径本地预览，使用 `PUBLIC_PATH=/ pnpm build`。地址栏加 `?glass=css` 强制 CSS 回退，`?glass=webgl` 强制 WebGL。

## 保留的聊天能力

与 chat-demo 一致，业务代码在 `src/services/`，这次没有改写：

- 多会话、重命名、删除、编辑问题、重新生成、消息分支。
- 流式回复、深度思考、智能搜索、链接阅读、引用来源；可停止或继续。
- 上传、粘贴、拖拽附件；语音输入和朗读。
- Markdown、代码高亮、KaTeX、Mermaid。
- 中英文、浅色 / 深色、移动端布局、位置、历史导入导出。

API Key 和设置在 `localStorage`。会话和附件在 IndexedDB。导入历史会在确认后替换本地会话。格式见 [src/services/chat/history/README.md](src/services/chat/history/README.md)。

## 液态玻璃

`GlassLayer` 在聊天界面下绘制 WebGL 玻璃，并使用独立图层绘制弹窗。侧栏、输入框、气泡和弹窗具有玻璃材质，正文和按钮保留清晰的层次。右上角“玻璃外观”可调节折射、模糊和通透度，并选择空白、渐变或本地图片背景。折射依赖背景的细节，渐变或图片通常比空白背景更容易看出效果。

- **折射**：沿用 studio 的厚度 / Snell 边缘系数。
- **色散**：沿法线错开红、绿、蓝采样。
- **菲涅尔和高光**打在边缘，背光一侧有暗边。
- **浅色 / 深色**使用不同的染色、折射率和边缘强度。
- **手机、没有 WebGL2、系统降低透明度、或持续掉帧**时改用 CSS `backdrop-filter`。
- **CSS 回退**支持模糊和通透度调节；折射调节需要 WebGL。

## 完整修改步骤和关键文件

逐步说明和文件表写在 [docs/MODIFICATIONS.zh-CN.md](docs/MODIFICATIONS.zh-CN.md)。摘要如下。

1. 以 chat-demo 为骨架，保留 API、SSE、历史、Markdown 和语音。
2. 从 liquid-glass-studio 抽出光学模型（折射、色散、菲涅尔、高光、暗边、可分离高斯模糊），改成可同时画多块超椭圆面板的 WebGL2 渲染器，而不是改聊天组件内部逻辑。
3. 在侧栏、输入框、用户气泡、助手消息、弹窗、菜单、搜索面板、顶栏上加 `data-glass`。`GlassLayer` 每帧测量这些节点。
4. 玻璃模式下清掉页面实底色，让画布透出。弹窗和菜单因为盖在其他 HTML 之上，额外使用 `backdrop-filter` 遮住背后的文字。
5. 主题切换时更新玻璃参数和壁纸配色。壁纸支持动态渐变和本地图片。
6. 移动端默认 CSS 回退，并在 WebGL 太慢时自动降级。
7. `package.json` 的 `name` 改为 `liquidChat`，页面标题改为 liquidChat。生产资源前缀为 `/liquidChat/`，Pages 工作流在推送到 `main` 时构建并部署。

### 新增

`src/glass/`（`GlassLayer.tsx`、`renderer.ts`、`shaders.ts`、`panels.ts`、`params.ts`、`capabilities.ts`、`backgroundStore.ts`、`BackgroundControl.tsx`、`glass.css`）、`licenses/LICENSE-liquid-glass-studio`、`docs/MODIFICATIONS.md`、`docs/MODIFICATIONS.zh-CN.md`。

### 修改

`package.json`、`src/index.html`、`src/main.tsx`、`src/app/App.tsx`、`src/i18n/en.ts`、`src/i18n/zh.ts`、`rspack.config.ts`、`.github/workflows/pages.yml`，以及侧栏、输入框、消息、弹窗、菜单、搜索、欢迎页上的玻璃标记。`src/services/` 未改。

## 部署

推送到 `main` 会跑 [.github/workflows/pages.yml](.github/workflows/pages.yml)：安装依赖、类型检查、lint、以 `PUBLIC_PATH=/liquidChat/` 构建、上传 `dist/` 并发布到 GitHub Pages。

第一次发布需要仓库所有者点一次 Pages（Actions 令牌不能替你创建站点）：打开 [Settings → Pages](https://github.com/Aoody743/liquidChat/settings/pages)，把 **Build and deployment → Source** 设为 **GitHub Actions**，然后重新运行失败的 **Deploy GitHub Pages** 工作流。之后每次推送到 `main` 都会更新 https://aoody743.github.io/liquidChat/ 。

## 许可证

聊天部分 [MIT](LICENSE)，Copyright (c) 2026 DeepSeek。玻璃着色改自 liquid-glass-studio，Copyright (c) 2024 Charles Yin，同样是 MIT。构建会把两份许可证复制到 `dist/`。
