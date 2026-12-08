# liquidChat 修改说明

## 当前玻璃实现（2026-12-08）

下文记录的早期自研着色器已经替换。当前界面接入了 [bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass) 的 MIT 渲染器和交互组件，固定版本见 [`src/glass/vendor/UPSTREAM.md`](../src/glass/vendor/UPSTREAM.md)。应用封装将上游玻璃分别用于按钮、输入框、侧栏、用户消息气泡和弹窗。DOM 快照会绘制玻璃后面的文字和行内 SVG 图标；上游按钮动效和分段选项镜片也保留。外观面板只保留折射、模糊、通透度三个参数。本地演示对话无需 API Key。

本段之后的步骤和文件说明是旧渲染器的历史记录，不再描述当前运行时的渲染管线。

本文是把 [deepseek-ai/chat-demo](https://github.com/deepseek-ai/chat-demo) 做成 **liquidChat** 的完整步骤和关键文件变更。液态玻璃渲染改自 [iyinchao/liquid-glass-studio](https://github.com/iyinchao/liquid-glass-studio)。英文版见 [MODIFICATIONS.md](./MODIFICATIONS.md)。

本仓库不主张对上述两个上游项目的原创署名。聊天主体版权归 DeepSeek（MIT），玻璃光学模型版权归 Charles Yin（MIT）。两份许可证都随构建复制到 `dist/`。

## 设计原则

1. 保留 chat-demo 的全部聊天能力：API 请求、SSE 流式输出、会话历史、分支、Markdown / KaTeX / Mermaid、语音输入、朗读、搜索引用、设置、深浅色主题。
2. 不改 `src/services/` 里的业务逻辑。界面只增加 `data-glass*` 标记，让独立的玻璃层去测量这些节点。
3. 全屏 WebGL2 画布放在最底层，折射的是动态背景（渐变或用户图片），而不是去改写每条消息的渲染。
4. 手机、没有 WebGL2、系统要求降低透明度、或连续掉帧时，退回 CSS `backdrop-filter`。

## 修改步骤

1. 以 chat-demo 为应用骨架（Rspack、React 18、原有的 GitHub Pages 工作流）。
2. 阅读 liquid-glass-studio 的 `fragment-main.glsl`、模糊 pass 和 `sdf.glsl`，保留这套光学模型：
   - 由厚度得到的 Snell 边缘折射系数
   - `N_R` / `N_G` / `N_B` 分通道色散
   - Fresnel 边缘反射
   - 随法线角度变化的高光（glare）
   - 内缘暗边
   - 对背景做可分离高斯模糊，玻璃内部采样模糊结果，边缘采样带色散的折射
3. 新增 `src/glass/`。`GlassLayer` 在 `App` 里挂在主框架后面。每一帧收集 `[data-glass]`（按钮、图标按钮、会话行、输入框、气泡、卡片、菜单、弹窗等）。这些形状用和 liquid-glass-studio 一样的平滑融合（smin）连在一起，指针处还有一滴带弹簧惯性的玻璃，靠近控件时拉出液桥，离开后再断开。
4. 超椭圆指数由元素的圆角半径推算：接近胶囊的气泡指数更低（更接近 squircle），大面板指数更高（接近圆角矩形）。这是 studio 里超椭圆 / 连续圆角思路在多面板上的取舍：单形状的轮廓点缓冲太贵，解析超椭圆可以一次画完侧栏、输入框、消息卡片和弹窗。
5. 玻璃模式下把页面实底色清掉（`data-glass-clear`，以及 `[data-glass]` 背景透明），画布才能透出来。侧栏吸顶分组标题保留一层薄遮罩（`data-glass-sticky`），避免列表滚到标题下面时叠字。
6. 设置弹窗和菜单是 portal 到 `document.body` 的，层级高于普通 HTML。画布在所有 HTML 之下，没法单独把“弹窗后面的文字”磨砂掉，所以这两类面板额外使用半透明底色加 `backdrop-filter`。侧栏、输入框、消息卡片、问候语仍由 WebGL 折射。
7. 主题：`useTheme()` 驱动 `materialForTheme()`。浅色偏白、菲涅尔更亮；深色偏冷色、暗边更重、高光更收敛。动态壁纸用同一套 0/1 主题系数。
8. 背景：默认是缓慢移动的网格渐变。右上角「渐变 / 图片」可上传本地图片（缩小到长边 1600 后存 `localStorage` 键 `liquidchat:background`）。玻璃模糊的就是这张背景，所以换图后折射内容会跟着变。
9. 性能：绘制分辨率长边封顶约 1920，模糊在半分辨率。持续低于帧预算时先降 DPR，再退到 CSS。`?glass=webgl` 强制 GPU，`?glass=css` 强制 CSS。宽度 ≤ 768px 默认走 CSS。
10. 部署：生产构建 `publicPath` 为 `/liquidChat/`，对应项目 Pages 地址 `https://aoody743.github.io/liquidChat/`。`.github/workflows/pages.yml` 在推送到 `main` 时构建并部署。首次需要在仓库设置里把 Pages 的 Source 选成 GitHub Actions（见 README），因为默认的 `GITHUB_TOKEN` 不能替所有者开通 Pages。

## 渲染管线

`GlassRenderer`（WebGL2）：

1. 半分辨率画出动态渐变，或按 cover 方式贴上用户图片。
2. 纵向、横向两次高斯模糊，得到磨砂贴图。
3. 全屏 pass 对每个像素求最近的超椭圆有符号距离。面板内部按 studio 的边缘因子做折射和色散，再混入菲涅尔、高光、染色和暗边。面板外部画清晰壁纸，并在轮廓外加一圈接触阴影。

## 新增文件

| 路径 | 作用 |
| --- | --- |
| `src/glass/GlassLayer.tsx` | 模式切换、动画循环、CSS 回退 |
| `src/glass/BackgroundControl.tsx` | 壁纸切换 |
| `src/glass/backgroundStore.ts` | 壁纸偏好 |
| `src/glass/renderer.ts` | WebGL2 多 pass |
| `src/glass/shaders.ts` | 顶点、背景、模糊、玻璃片元 |
| `src/glass/panels.ts` | 读取 DOM 并打包 uniform |
| `src/glass/params.ts` | 浅色 / 深色玻璃参数 |
| `src/glass/capabilities.ts` | WebGL2、移动端、DPR 上限 |
| `src/glass/constants.ts` | 面板数量和模糊半径上限 |
| `src/glass/glass.css` | 层叠、透明壳、CSS 回退 |
| `licenses/LICENSE-liquid-glass-studio` | 上游 MIT |
| `licenses/NOTICE.md` | 署名说明 |

## 修改过的文件

| 路径 | 变更 |
| --- | --- |
| `package.json` | 名称 `liquidChat`，版本 `1.0.0` |
| `src/index.html` | 标题 `liquidChat`，图标 |
| `src/main.tsx` | 引入 `glass.css` |
| `src/app/App.tsx` | 挂载 `GlassLayer`，标记主框架 |
| `src/i18n/en.ts`、`src/i18n/zh.ts` | 应用名和壁纸文案 |
| `rspack.config.ts` | 生产环境 `publicPath` 为 `/liquidChat/`，并复制 `licenses/` |
| `.github/workflows/pages.yml` | 构建时设置 `PUBLIC_PATH=/liquidChat/` |
| `src/components/sider/Sider.tsx` | 侧栏 `data-glass="sidebar"` |
| `src/components/sider/CollapsedSider.tsx` | 折叠按钮 `data-glass="pill"` |
| `src/components/chatInput/ChatInput.tsx` | 输入框 `data-glass="input"` |
| `src/components/messages/UserMessage.tsx` | 气泡和编辑框 |
| `src/components/messages/AssistantMessage.tsx` | 消息卡片 |
| `src/components/base/Modal.tsx` | 弹窗玻璃和遮罩钩子 |
| `src/components/base/Menu.tsx`、`Select.tsx` | 菜单玻璃 |
| `src/components/search/SearchPanel.tsx` | 搜索结果面板 |
| `src/components/session/SessionView.tsx` | 顶栏，并去掉输入区的实色渐变 |
| `src/components/session/Welcome.tsx`、`Welcome.module.css` | 问候语玻璃胶囊 |
| `src/components/session/MobileHeader.tsx` | 移动端顶栏 |

未改动的核心目录：`src/services/api/`、`src/services/chat/`、`src/services/markdown/`、`src/services/speech/`、`src/services/settings.ts`。

## 本地运行

```sh
pnpm install
pnpm dev
```

打开 http://localhost:8090 。

生产包的资源前缀是 `/liquidChat/`：

```sh
pnpm build
```

若要在本机用任意路径预览，可 `PUBLIC_PATH=/ pnpm build`，或把 `dist/` 放到静态服务器的 `/liquidChat/` 路径下。
