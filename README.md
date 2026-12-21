<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
    <img src="assets/logo.svg" alt="Frame 商品图 Agent" width="320">
  </picture>
  <h1>Frame · 商品图 Agent</h1>
  <p>上传一张商品参考图，在本地工作台里同时得到「纯商品展示」和「人机交互」两种构图，并下载已保存到本机的结果图。</p>
  <p>
    <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white">
    <img alt="React" src="https://img.shields.io/badge/React-19.2-61DAFB?logo=react&logoColor=black">
    <img alt="Vite" src="https://img.shields.io/badge/Vite-8.0-646CFF?logo=vite&logoColor=white">
    <img alt="vinext" src="https://img.shields.io/badge/vinext-1.0.0--beta.5-111111">
    <img alt="Node.js" src="https://img.shields.io/badge/Node.js-%3E%3D22.13-339933?logo=nodedotjs&logoColor=white">
    <img alt="Dify Chatflow" src="https://img.shields.io/badge/Dify-Chatflow-1C64F2">
    <img alt="SSE" src="https://img.shields.io/badge/Progress-SSE-FF6B35">
    <img alt="Sharp" src="https://img.shields.io/badge/Sharp-0.35-99CC00">
    <img alt="version" src="https://img.shields.io/badge/version-0.1.0-blue">
    <img alt="status" src="https://img.shields.io/badge/status-local%20beta-orange">
  </p>
  <p>
    <a href="docs/PRD.md">产品需求文档 PRD</a>
    ·
    <a href="CHANGELOG.md">版本日志</a>
    ·
    <a href="#安装与本地启动">本地启动</a>
    ·
    <a href="#接口方式">本地 API</a>
  </p>
</div>

Frame 是一个只监听本机的商品图创作工作台。页面由本仓库自己实现，不嵌入 Dify iframe。浏览器负责压缩参考图、选择比例 / 场景 / 张数，并把任务交给同源 Node 服务；服务端持有 Dify API Key，调用 Chatflow 流式接口，解析真实节点事件，把生成图保存到 `.local-data/` 后再提供预览和下载。

当前版本面向本机单人使用。仓库里没有公网登录、团队额度和远程资产库。真实出图依赖你自己配置的、字段兼容的 Dify Chatflow，并可能产生上游费用。

## 项目截图

以下截图均来自本仓库在 `127.0.0.1:5173` 的真实运行界面，由无头 Chrome 截取。欢迎页和参数区是 2026-12-21 的即时界面；结果页、作品页和大图预览展示的是 `acceptance/` 中 2026-12-02 真实 Dify 出图，回放到本地任务后由同一套前端渲染。

| 欢迎页与创作台 | 载入示例口红后的参数区 |
| --- | --- |
| ![欢迎页与创作台](assets/screenshot-welcome.png) | ![载入示例口红后的参数区](assets/screenshot-composer.png) |

| 生成结果画廊 | 我的作品 |
| --- | --- |
| ![生成结果画廊](assets/screenshot-result.png) | ![我的作品页](assets/screenshot-gallery.png) |

![结果大图预览](assets/screenshot-lightbox.png)

移动端欢迎页：

![移动端欢迎页](assets/screenshot-welcome-mobile.png)

历史验收截图仍保留在 [`acceptance/studio-result.jpg`](acceptance/studio-result.jpg)。

## 生成结果示例

来源：[`acceptance/verification.json`](acceptance/verification.json) 记录的真实 Dify 运行。参考图为仓库内示例口红；参数为 `1:1`、`两种都要`、`2` 张。该次记录耗时 123.648 秒，只代表那一次运行，不是后续任务的时延承诺。两张结果图都是 1024 × 1024。

| 参考图 | 商品展示 | 人机交互 |
| --- | --- | --- |
| ![示例口红参考图](public/assets/product-reference.jpg) | ![商品展示结果](acceptance/口红-商品展示.png) | ![人机交互结果](acceptance/口红-人机交互.png) |

同一次验收还把原照片放大到 5000 × 5000、6.82 MB 的 PNG，浏览器压缩后显示约 296 KB 再上传。单张下载的 SHA-256 与服务端文件一致。9:16 模型若返回邻近原生尺寸，保存时会做最小居中裁切；历史记录写明一次结果被校正为 756 × 1344，且没有重新生成。

本地接口返回的任务快照形状如下。字段来自 `server/studio.mjs` 的 `publicJob()`；下面这份 JSON 是把上述真实出图回放到本地服务后，`GET /api/jobs/{id}` 的实际响应。步骤标题按服务端完成态标签回填，图片尺寸、字节数和 123 秒耗时与验收记录一致。

```json
{
  "id": "113fbd00-08c3-40c7-8441-7861fd790885",
  "createdAt": 1796208837000,
  "status": "done",
  "ratio": "1:1",
  "scene": "两种都要",
  "count": 2,
  "prompt": "",
  "steps": [
    { "id": "upload", "title": "商品参考图已上传", "status": "done" },
    { "id": "connect", "title": "创作流程已启动", "status": "done" },
    { "id": "save", "title": "已保存 2 张图片", "status": "done" }
  ],
  "images": [
    {
      "width": 1024,
      "height": 1024,
      "cropped": false,
      "id": 0,
      "filename": "1.png",
      "mime": "image/png",
      "url": "/api/jobs/113fbd00-08c3-40c7-8441-7861fd790885/images/0",
      "downloadUrl": "/api/jobs/113fbd00-08c3-40c7-8441-7861fd790885/images/0?download=1",
      "bytes": 1069609
    },
    {
      "width": 1024,
      "height": 1024,
      "cropped": false,
      "id": 1,
      "filename": "2.png",
      "mime": "image/png",
      "url": "/api/jobs/113fbd00-08c3-40c7-8441-7861fd790885/images/1",
      "downloadUrl": "/api/jobs/113fbd00-08c3-40c7-8441-7861fd790885/images/1?download=1",
      "bytes": 1118816
    }
  ],
  "recoverable": true,
  "elapsed": 123,
  "originalUrl": "/api/jobs/113fbd00-08c3-40c7-8441-7861fd790885/original"
}
```

`recoverable` 在代码里的计算是：任务已有 `workflowId`，并且错误信息包含「下载」或 `outputReady` 为真。界面只在 `status === "error"` 时显示「重新获取图片」。

## 功能排期

对照当前代码，而不是对照愿望清单。

| 状态 | 能力 | 代码依据 |
| --- | --- | --- |
| Done | 自有创作界面：侧栏、欢迎页、对话流、作品页、大图预览、单张下载 | `app/page.tsx`、`app/globals.css` |
| Done | 浏览器压缩参考图：最大边 2560 px，输出 JPEG，严格 ≤ 3,000,000 字节；原图上限 60 MB；处理方向并去掉 EXIF | `lib/compress.ts` |
| Done | HEIC / HEIF 本地解码回退 | `lib/compress.ts` 动态导入 `heic2any` |
| Done | 七种比例、三类场景、1–4 张、可选 1500 字补充描述、示例口红一键试用 | `app/page.tsx`、`server/studio.mjs` |
| Done | 服务端隔离 Dify Key；隐藏 stdin 或 `DIFY_API_KEY` 注入 | `scripts/secret.mjs`、`scripts/dev.mjs` |
| Done | 同源本地 API、HttpOnly Cookie 会话、来源校验、单用户单任务、全局最多 3 个进行中任务 | `server/studio.mjs` |
| Done | Dify 文件上传 + Chatflow 流式生成，独立 `user` 与独立会话 | `server/studio.mjs` |
| Done | 解析真实节点事件，前端 EventSource 展示步骤，不使用假百分比 | `server/studio.mjs`、`app/page.tsx` |
| Done | 结果落盘后再展示；数量不足给出警告；无图文本回复不算成功 | `server/studio.mjs` |
| Done | 断线后重订同一任务，不重复提交生成 | `app/page.tsx` |
| Done | 已取得 workflow id 且下载失败时，可只取回已有结果 | `POST /api/jobs/{id}/recover` |
| Done | 刷新页面恢复任务；服务重启后仍可读取已完成结果 | `GET /api/jobs`、启动时回载 `.local-data/*/job.json` |
| Done | 生成图按所选比例做最小居中裁切，并保留上游原文件 | `server/image-output.mjs` |
| Done | 「沿用参数，再创作」会新建独立任务 | `app/page.tsx` |
| Todo | 用模拟事件流覆盖断线、少图、无图和错误事件的自动回归 | 仓库目前没有测试脚本或测试目录 |
| Todo | 让 `npm run lint` 在现有页面代码上通过 | 2026-12-21 实测 `eslint` 以退出码 1 结束 |
| Todo | 公网多用户登录、团队额度、远程资产库 | 本地 Cookie 会话，无账号体系 |
| Todo | 把本仓库直接当作公网生产部署 | README 与实现都按本机 `127.0.0.1` 设计 |
| Todo | 在仓库内附带可导入的 Dify Chatflow 导出文件 | 当前只实现兼容字段的客户端，应用需自行准备 |

`db/`、`examples/d1/`、`components/ui/`、`worker/index.ts` 来自 vinext / Sites 脚手架。当前商品图页面没有调用这些数据库、登录或组件接口。

## 核心流程

```mermaid
flowchart TD
  A[选择或拖入商品图] --> B[浏览器 compressImage]
  B --> C[选择比例 / 场景 / 张数 / 可选描述]
  C --> D["POST /api/jobs multipart"]
  D --> E[Node 服务校验会话、参数、魔数和大小]
  E --> F["Dify POST /v1/files/upload"]
  F --> G["Dify POST /v1/chat-messages streaming"]
  G --> H[解析 workflow / node / message / error 事件]
  H --> I[收集 HTTPS 图片地址并安全下载]
  I --> J[Sharp 按比例最小裁切并写入 .local-data]
  J --> K["GET /api/jobs/{id}/events SSE 推送快照"]
  K --> L[页面展示步骤、图片墙、预览和下载]
```

```mermaid
sequenceDiagram
  participant UI as 浏览器页面
  participant API as 本地 Studio API :8788
  participant Dify as api.dify.ai
  UI->>UI: 压缩参考图为 JPEG
  UI->>API: POST /api/jobs
  API-->>UI: 202 任务快照
  UI->>API: EventSource /api/jobs/{id}/events
  API->>Dify: 上传文件并创建 Chatflow 消息
  Dify-->>API: SSE 节点与完成事件
  API->>Dify: 下载结果图
  API->>API: 校验、裁切、落盘
  API-->>UI: SSE 任务快照
  UI->>API: GET /api/jobs/{id}/images/{index}?download=1
```

分步说明：

1. 用户上传 JPG / PNG / WebP / HEIC，或点击「用这支口红试试看」读取 `/assets/product-reference.jpg`。
2. `compressImage()` 在浏览器里转成 JPEG。页面显示处理前后体积。
3. 用户选择 `1:1` `3:4` `4:3` `2:3` `3:2` `16:9` `9:16`，场景为 `两种都要` / `纯商品展示场景` / `人机交互场景`，数量 1–4，默认为 2。
4. 前端只请求同源 `/api/*`。Vite 把这些请求代理到 `127.0.0.1:8788`。
5. 服务端把图片上传到 Dify，再以 `response_mode: streaming` 调用 Chatflow。每次新任务使用新的本地 job，并让 Dify 侧走独立会话，避免旧 conversation 的初始 inputs 不更新。
6. 服务端解析 `workflow_started`、`node_started`、`node_finished`、`message`、`message_replace`、`message_file`、`message_end`、`workflow_finished`、`error`。前端展示真实节点名和已完成步骤数。
7. 只有收到明确完成事件，并且至少保存到一张实际图片，任务才标为 `done`。总等待上限 10 分钟。
8. 若 Dify 已成功但下载失败，可调用恢复接口，只读取已有运行结果，不再次提交生成。Dify 侧中断会显示失败，服务端不会自动重试收费调用。

## 技术栈

| 模块 | 实际使用 | 关键设计 |
| --- | --- | --- |
| 前端 | React 19.2、TypeScript 5.9、vinext、Vite 8、lucide-react | 单页工作台；自定义 CSS，不经过 shadcn 页面组件 |
| 图片预处理 | Canvas、`createImageBitmap`、`heic2any` | 只在浏览器压缩，服务端再验 JPEG / PNG / WebP 魔数 |
| 本地服务 | Node.js `http`、`server/studio.mjs` | 只监听 `127.0.0.1:8788`；Key 留在进程闭包 |
| AI 工作流 | Dify Chatflow / `advanced-chat` | `POST /files/upload`、`POST /chat-messages`、恢复时 `GET /workflows/run/{id}` |
| 进度通道 | 浏览器 `EventSource` + 服务端 SSE | 任务快照推送；注释心跳 `: ping` 每 10 秒 |
| 结果处理 | Sharp 0.35 | 比例已精确则原样保存，否则最小居中裁切并转 PNG |
| 构建与检查 | `tsc --noEmit`、`vinext build`、ESLint 9 | `npm run build` 在便携环境下走 vinext；托管 Linux 配置下走 `scripts/build-verified.sh` |
| 脚手架保留项 | vinext worker、Sites Vite 插件、Drizzle 空 schema、shadcn 组件目录 | 当前商品图主路径不依赖 D1 / R2；`.openai/hosting.json` 中二者均为 `null` |

官方 Dify 文档：

- [Chatflow](https://docs.dify.ai/en/api-reference/guides/chatflow)
- [Upload File](https://docs.dify.ai/en/api-reference/files/upload-file)
- [Send Chat Message](https://docs.dify.ai/en/api-reference/chat-messages/send-chat-message)
- [SSE Streaming](https://docs.dify.ai/en/api-reference/guides/streaming)
- [Get App Parameters](https://docs.dify.ai/en/api-reference/applications/get-app-parameters)

服务端按已核对的应用字段提交：

- `inputs.product_image` = `{ type: "image", transfer_method: "local_file", upload_file_id }`
- `inputs.ratio` / `inputs.scene` / `inputs.count`
- Dify 应用自身默认 `count` 为 8，本服务明确覆盖为 1–4
- 上传与对话使用同一个后端生成的 `user`

## 安装与本地启动

### 环境要求

- Node.js `>=22.13.0`（`package.json` `engines`）
- npm，用于按 `package-lock.json` 安装
- 本机端口 `5173` 与 `8788` 空闲
- 真实出图需要可用的 Dify API Key，以及字段兼容的 Chatflow 应用
- macOS 可双击 `启动.command`，它会在仓库目录执行 `npm run dev`

### 克隆与安装

```bash
git clone https://github.com/yuezehan49-dot/frame-product-studio.git
cd frame-product-studio
npm ci
```

托管或 CI 环境也可以使用仓库自带的 `npm run install:ci`。日常本地开发用 `npm ci` 即可。

### 环境变量

复制示例文件后，只在服务端环境填写占位值，不要把真实密钥写进仓库：

```bash
cp .env.example .env
```

`.env.example` 内容为：

```bash
# Optional: set only in your server environment. Otherwise npm run dev asks for it securely.
# DIFY_API_KEY=
# Never use VITE_ or NEXT_PUBLIC_ prefixes for API keys.
```

推荐两种注入方式：

```bash
# 1. 启动后在终端隐藏输入，Key 只留在本次进程内存
npm run dev

# 2. 仅当前 shell 注入，不要写进前端变量
export DIFY_API_KEY="your-dify-api-key"
npm run dev
```

`scripts/dev.mjs` 读取 Key 后会执行 `delete process.env.DIFY_API_KEY`，再启动 API 与前端。不要设置 `VITE_DIFY_API_KEY` 或 `NEXT_PUBLIC_DIFY_API_KEY`。未设置环境变量且 stdin 不是 TTY 时，`readSecret()` 会直接报错，要求改在终端运行或提供服务端变量。

### 启动、构建与关闭

```bash
npm run dev
```

成功后：

- 页面：<http://127.0.0.1:5173>
- 本地 API：<http://127.0.0.1:8788>
- 终端出现 `Studio API ready on http://127.0.0.1:8788`

`npm start` 与 `npm run dev` 走同一入口 `scripts/dev.mjs`，同样会启动本地工作台。`npm run build` 只构建前端，不会替你配置 Dify。按 `Ctrl+C` 结束。重启后需要重新提供 Key；已完成任务仍保存在 `.local-data/`，但查看它们依赖原来的浏览器会话 Cookie。

只想起 API、不想起页面时：

```bash
node scripts/api.mjs
```

## 项目结构

```text
frame-product-studio/
├── app/
│   ├── page.tsx              # 创作台、进度、图片墙、作品页、预览
│   ├── layout.tsx            # 中文页面壳与标题
│   ├── globals.css           # 工作台视觉与响应式
│   └── chatgpt-auth.ts       # Sites 脚手架登录辅助，商品图页未调用
├── assets/                   # README 用 Logo 与真实运行截图
├── acceptance/               # 2026-12-02 真实出图、截图与验收记录
├── public/
│   ├── favicon.svg
│   └── assets/product-reference.jpg
├── lib/
│   ├── compress.ts           # 浏览器压缩与 HEIC 回退
│   └── connector-*.ts(s)     # Sites 连接器脚手架
├── server/
│   ├── studio.mjs            # 本地 API、Dify 适配、SSE、落盘
│   └── image-output.mjs      # 按比例最小裁切
├── scripts/
│   ├── dev.mjs               # 读 Key，启动 API + 前端
│   ├── secret.mjs            # 隐藏输入或读取服务端环境变量
│   ├── api.mjs               # 只启动本地 API
│   └── run-framework.mjs     # 选择 vinext / 托管构建
├── components/               # 脚手架 UI 与连接器错误组件
├── db/、drizzle/、examples/d1/  # 空 schema 与可选 D1 示例，主路径未启用
├── worker/index.ts           # vinext / Cloudflare worker 入口
├── docs/PRD.md               # 产品需求文档
├── .env.example
├── package.json
├── vite.config.ts            # 5173、/api 代理、拒绝直接读取私有目录
└── 启动.command
```

运行后还会出现已被 gitignore 的 `.local-data/`：每个任务一个 UUID 目录，内存放 `original`、结果图、必要时的 `upstream-*`、`job.json` 和 `result.json`。这里不保存 Dify Key。

## 接口方式

浏览器应只访问同源 `/api/*`。开发服务器把它们代理到本地 Studio API。除特别说明外，响应 JSON 为 `{ "error": "..." }` 或任务对象。服务端会设置 `X-Content-Type-Options: nosniff` 与 `Referrer-Policy: same-origin`。

### 鉴权与密钥隔离

- 没有用户名密码，也没有 Bearer Token 给浏览器。
- 首次访问由服务端 `Set-Cookie: studio_session=...; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800`。
- 任务按该 Cookie 派生的 `user` 隔离；拿不到别人的 job，统一返回 404。
- 若请求带 `Origin`，只接受 `http://localhost:5173`、`http://127.0.0.1:5173`、`http://localhost:8788`、`http://127.0.0.1:8788`。
- Dify Key 只存在于 Node 进程，由服务端以 `Authorization: Bearer ...` 访问 `https://api.dify.ai/v1`。错误信息会抹掉 Key 和 Bearer 片段。
- 前端构建产物和浏览器请求都不应出现 Key。

### `GET /api/health`

检查本地服务是否已带着配置启动。2026-12-21 实测响应：

```json
{ "ok": true, "configured": true }
```

它不能证明 Dify 出图成功，也不会向上游发请求。

### `GET /api/jobs`

返回当前会话的任务列表：

```json
{ "jobs": [ /* publicJob，按 createdAt 升序 */ ] }
```

### `POST /api/jobs`

`Content-Type: multipart/form-data`

| 字段 | 要求 |
| --- | --- |
| `image` | 必填文件，≤ 3,000,000 字节，魔数须为 JPEG / PNG / WebP |
| `ratio` | `1:1` `3:4` `4:3` `2:3` `3:2` `16:9` `9:16` |
| `scene` | `两种都要` `纯商品展示场景` `人机交互场景` |
| `count` | 整数 1–4 |
| `prompt` | 可选，去空白后最长 1500 字 |

成功时返回 **202** 和任务快照，随后在后台执行生成。

### `GET /api/jobs/{id}`

返回单个 `publicJob`。`id` 必须是 UUID，且属于当前会话。

### `GET /api/jobs/{id}/events`

`Content-Type: text/event-stream`。连接后立即发送一条 `data: {publicJob}`。任务仍在运行时保持连接，每 10 秒写 `: ping`。任务结束后再推送最终快照并关闭。前端用 `EventSource` 订阅；断线重连同一任务，不会再次 `POST /api/jobs`。

### `GET /api/jobs/{id}/original`

返回该任务保存的参考图，`Content-Type` 为当初识别到的图片 MIME。

### `GET /api/jobs/{id}/images/{index}`

返回第 `index` 张结果图，序号从 0 开始。加上 `?download=1` 时带下载头。实测第一张图的下载头为：

```http
Content-Type: image/png
Content-Disposition: attachment; filename="product-1x1-1.png"
```

### `POST /api/jobs/{id}/recover`

仅当任务已有 `workflowId` 且当前为 `error` 时可调用。成功返回 202，然后服务端请求 Dify `GET /workflows/run/{workflowId}`，只取回已有输出并重新保存图片。

### 错误说明

| HTTP | 何时出现 | 实测或代码中的说明 |
| --- | --- | --- |
| 400 | 缺图、超限、参数非法、恢复条件不满足 | `请上传一张不超过 3 MB 的商品图。` / `生成参数无效，请检查尺寸、场景和数量。` / `当前任务不需要恢复。` |
| 403 | `Origin` 不在允许列表 | `请求来源不允许。` |
| 404 | 路径不存在，或任务不属于当前会话 | `接口不存在。` / `找不到这次生成记录。` / `图片不存在。` |
| 409 | 当前会话已有进行中任务 | `上一组图片仍在生成，请稍候。` |
| 413 | `Content-Length` 超过 3 MB + 50,000 | `图片超过 3 MB，请重新选择。` |
| 415 | 魔数不是 JPEG / PNG / WebP | `请上传 JPG、PNG 或 WebP 图片。` |
| 429 | 同一会话 3 秒内再次提交，或全局已有 3 个运行中任务 | `操作过快，请稍后重试。` / `当前生成任务较多，请稍后重试。` |

生成过程中的失败会写进任务快照的 `error` 字段，例如 Key 无效、额度不足、流程需要人工确认、超过 10 分钟、完成但没有可下载图片。数量不足但至少有一张图时，任务仍可 `done`，同时带 `warning`。

### 服务端访问的 Dify 接口

这些路径由 `server/studio.mjs` 调用，浏览器不应直接访问：

| 方法与路径 | 用途 |
| --- | --- |
| `POST https://api.dify.ai/v1/files/upload` | 上传参考图，字段 `file` 与 `user` |
| `POST https://api.dify.ai/v1/chat-messages` | Chatflow 流式生成 |
| `GET https://api.dify.ai/v1/workflows/run/{workflowId}` | 恢复已有运行结果 |

结果图下载只接受 HTTPS 公网地址，限制重定向次数和 25 MB 大小。`upload.dify.ai` 允许解析到本机代理的合成地址，但仍校验官方主机名；其他域名拒绝内网地址。

## 测试方式

仓库没有 `npm test`，也没有独立自动化测试目录。下面命令都在本仓库实际执行过。

### 类型检查

```bash
npm run typecheck
```

2026-12-21 实测：`tsc --noEmit` 通过，退出码 0。不调用 Dify。

### 生产构建

```bash
npm run build
```

2026-12-21 实测：`vinext build` 完成，退出码 0。构建过程提示部分 chunk 大于 500 kB，以及 vinext 无法自动分类路由；这两条是警告，构建本身成功。不调用 Dify。

### Lint

```bash
npm run lint
```

2026-12-21 实测：**未通过**，退出码 1。`app/page.tsx` 现有 2 个 error：渲染期间调用 `Date.now`，以及使用 `<a>` 跳转 `/`。另有未使用导入、`img` 元素等 warning。本次文档更新没有改业务代码，因此不把 lint 写成已通过。

### 不调用付费模型的本地接口验收

先按上文启动 `npm run dev`，再执行：

```bash
curl -sS http://127.0.0.1:5173/api/health
curl -sS -D - -o /tmp/jobs.json http://127.0.0.1:5173/api/jobs
curl -sS -X POST http://127.0.0.1:8788/api/jobs \
  -H "Cookie: studio_session=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" \
  -F "ratio=1:1" -F "scene=两种都要" -F "count=2"
curl -sS http://127.0.0.1:8788/api/health -H "Origin: http://evil.example"
```

预期：

- health 返回 `{"ok":true,"configured":true}`
- `/api/jobs` 返回 `{"jobs":[...]}`，并可能 `Set-Cookie: studio_session=...`
- 缺图的 POST 返回 400 和 `请上传一张不超过 3 MB 的商品图。`
- 非法 Origin 返回 403 和 `请求来源不允许。`

开发服务器把 `.local-data` 列入 `server.fs.deny`。2026-12-21 请求 `http://127.0.0.1:5173/.local-data` 得到的是应用 404 页面，响应体不是任务文件。历史验收记录里写过直读返回 403；当前 vinext 开发服务器上的实测结果是 404。两种结果都没有把私有文件内容送出。

### 浏览器人工验收

1. 打开 <http://127.0.0.1:5173>，确认欢迎页、侧栏和创作台出现。
2. 点击「用这支口红试试看」，确认预览出现，并显示压缩前后体积。
3. 选择比例、场景和张数，可填写补充描述后点击「生成」。
4. 观察真实节点名称、已完成步骤数和用时；展开「查看实时步骤」。页面没有假百分比。
5. 完成后点击图片放大，再下载单张。图片应来自同源 `/api/jobs/{id}/images/{index}`。
6. 刷新页面，确认任务还在，且不会重新提交生成。
7. 打开「我的作品」，确认当前会话的结果图仍在。
8. 在开发者工具 Network 中确认浏览器只请求同源 `/api/*`，请求头里没有 Dify Bearer Key。

真实生成需要有效 Dify Key 和兼容 Chatflow，可能产生费用。没有 Key 时，仍可完成本地界面、类型检查、构建和上述非生成接口验收。

## 安全设计与本地数据

把 Key 加密后放进网页并不能保护它，因为页面仍要持有解密能力。本项目把 Key 留在服务端：隐藏 stdin 或服务端环境变量注入，后端闭包持有，前端不接触；后端到 Dify 走 HTTPS。

本地 API 只监听 `127.0.0.1`。会话用 HttpOnly、SameSite=Strict Cookie 隔离。服务端限制同源请求、每用户一项进行中任务、全局最多三项并发、合法参数、文件大小和图片魔数。页面通过同源下载接口取图。

`.local-data/` 已加入 `.gitignore`。清除浏览器 Cookie 后，原会话无法再通过接口查看历史，磁盘文件仍在。此版本用于本机，不应直接作为公网生产部署。上线需要另行接入正式登录、额度管理和部署环境的 Secret 存储。

## 文档与许可

- 产品需求：[docs/PRD.md](docs/PRD.md)
- 版本记录：[CHANGELOG.md](CHANGELOG.md)
- 历史验收：[acceptance/verification.json](acceptance/verification.json)

仓库目前没有单独的 `LICENSE` 文件。第三方脚手架许可见 `scripts/vite/sites-vite-plugin.LICENSE` 与 `vendor/shadcn-tailwind-4.13.0.LICENSE.md`。
