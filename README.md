<div align="center">
<img src="public/favicon.svg" alt="Frame · 商品图 Agent Logo" width="80">
<h1>Frame · 商品图 Agent</h1>
<p>提供一张商品图，同时获得纯商品展示与人机交互两种构图。</p>
<p><code>React 19</code> · <code>TypeScript</code> · <code>Vite</code> · <code>vinext</code> · <code>Node.js</code> · <code>Dify Chatflow</code> · <code>SSE</code> · <code>Sharp</code></p>
</div>

[查看版本与修改日志](CHANGELOG.md)

![上传、任务步骤与结果画廊](acceptance/studio-result.jpg)

## 生成结果示例

以下为仓库已保存的真实生成结果。选择 1:1、两种都要、2 张，得到两张 1024 × 1024 图片。耗时 123.648 秒是这一次的记录，不代表后续任务承诺。

| 参考图 | 商品展示 | 人机交互 |
| --- | --- | --- |
| ![原图](public/assets/product-reference.jpg) | ![产品](acceptance/口红-商品展示.png) | ![人机](acceptance/口红-人机交互.png) |

## 核心流程与本地接口

1. 参考图在浏览器压缩，用户选择比例、场景和张数。
2. 前端将 multipart 表单发送给同源 Node 服务。服务端向 Dify 上传图片并创建独立 Chatflow 会话。
3. 服务端解析事件，前端通过 EventSource 展示真实节点。结果保存到本机后才显示可下载图片。

| 方法与路径 | 输入与返回 |
| --- | --- |
| GET /api/health | 检查本地服务配置。不能用于证明上游出图成功 |
| POST /api/jobs | 表单含 image、ratio、scene、count、prompt。示例为 1:1、两种都要、2 和可选的拍摄描述 |
| GET /api/jobs | 返回当前会话的任务列表 |
| GET /api/jobs/{id}/events | SSE 任务快照，含状态、步骤与结果 |
| GET /api/jobs/{id}/images/{index}?download=1 | 按图片序号下载结果 |
| POST /api/jobs/{id}/recover | 对已取得工作流 ID 的失败任务尝试重新获取现有图片 |

## 功能排期与测试方式

- **已完成**　参考图压缩、七种比例、三类场景、1～4 张输出、断线重连、失败恢复与本地下载。
- **建议下一轮**　用模拟事件流覆盖断线、少图、无图与错误事件，补齐自动回归。
- **尚未提供**　公网多用户登录、团队额度及远程资产库。

在下方完成安装后，运行 `npm run typecheck` 与 `npm run build`。两项均无需调用付费模型。真实生成需自行配置相同字段的 Dify Chatflow 并准备有效凭据，可能产生费用。技术栈与项目结构见「代码入口」。

一个本地运行的商品图创作工作台。没有 Dify iframe；上传、压缩、参数选择、对话流、真实进度、图片墙、放大预览和下载均为自有界面。

## 本地启动

需要 Node.js 22.13 或以上。

```bash
git clone https://github.com/yuezehan49-dot/frame-product-studio.git
cd frame-product-studio
npm ci
npm run dev
```

首次依赖已经安装好的情况下，可以省略 `npm install`。终端提示后粘贴 Dify API Key 并回车（输入隐藏），然后打开 http://127.0.0.1:5173 。按 Ctrl+C 关闭服务。端口 5173 和 8788 需空闲。

Key 只在后端进程内存中使用，不写文件、不写入前端环境变量、不转交给 Vite，也不会在网页、浏览器请求或生成结果中出现。可通过服务端环境变量 `DIFY_API_KEY` 注入。不要设置 `VITE_DIFY_API_KEY` 或 `NEXT_PUBLIC_DIFY_API_KEY`。重新启动需重新输入 Key。

## 功能验收

1. 打开页面，上传 [示例口红](public/assets/product-reference.jpg)；也可点“用这支口红试试看”。图片预览旁显示处理前、后的文件大小。
2. 选择尺寸：1:1、3:4、4:3、2:3、3:2、16:9、9:16；选择两种都要、纯商品展示场景或人机交互场景；数量为 1–4，初始为 2。
3. 可在唯一的文字输入框补充场景要求，点击“生成”。只有一张商品参考图时也可以直接生成。
4. 观察对话卡片内的实时节点名称、已完成步骤数和用时；展开“查看实时步骤”。没有使用假百分比。
5. 等待完成，点击图片放大，点击每张图片的下载按钮。图片在本地保存，不依赖 Dify 临时地址继续有效。若 Dify 模型返回临近的原生尺寸，保存时会做最小居中裁切，以精确匹配所选比例；同时保留上游原始文件。
6. 点击“沿用参数，再创作”可以复用上一组参考图及参数。新一轮会建立独立 Dify 会话，确保改过的 ratio / scene / count 生效。
7. 刷新页面可恢复任务并继续接收进度，不重复提交生成。重启服务后，在同一浏览器也能查看已完成结果。
8. 在浏览器开发者工具 Network 中检查：浏览器只请求同源 `/api/*`，无 Dify Bearer Key。静态资源中也无 Key。
9. 用一张超过 3 MB 的手机照片检查压缩：图片仅在浏览器里转换为 JPEG，最大边 2560 px，循环调整质量和尺寸，最终严格不超过 3,000,000 字节。自动处理方向并去除 EXIF；HEIC/HEIF 使用本地解码回退。原图最大支持 60 MB。

## API 与真实进度

- `POST /files/upload`：后端把商品图片上传至 Dify。
- `POST /chat-messages`：`response_mode: streaming`，这是 Chatflow（advanced-chat），不调用 Workflow 的运行接口。
- 已读取此应用的 `/parameters`，按真实字段提交：`inputs.product_image` 为 `{ type: 'image', transfer_method: 'local_file', upload_file_id }`；`inputs.ratio`、`inputs.scene`、`inputs.count` 为对应选择。Dify 自身默认 count 为 8，后端明确覆盖为 1–4。
- 上传与 Chatflow 使用相同的后端生成的 `user`。采用独立对话避免 Dify 已有 conversation 的初始 inputs 不更新。
- 解析 `workflow_started`、`node_started`、`node_finished`、`message`、`message_replace`、`message_file`、`message_end`、`workflow_finished`、`error`。完整处理 SSE 分片、CRLF、心跳和流内失败。
- 只有收到明确完成事件、且下载到实际图片才标为成功。数量不足会明确提示；没有图片的文本回复不会冒充生成成功。
- 前端通过 EventSource 订阅本地任务。断线后重新订阅同一任务，不会重复付费。Dify 侧若中断则显示失败，不自动重试收费调用。若已成功生成但下载失败，可点“重新获取图片”，只读取已有运行结果，不再收费生成。总等待上限 10 分钟。

官方文档：

- [Chatflow](https://docs.dify.ai/en/api-reference/guides/chatflow)
- [Upload File](https://docs.dify.ai/en/api-reference/files/upload-file)
- [Send Chat Message](https://docs.dify.ai/en/api-reference/chat-messages/send-chat-message)
- [SSE Streaming](https://docs.dify.ai/en/api-reference/guides/streaming)
- [Get App Parameters](https://docs.dify.ai/en/api-reference/applications/get-app-parameters)

## 安全设计与本地数据

“把 Key 再加密后放进网页”不能保护它，因为网页也必须持有解密能力。本项目采用服务端隔离：Key 从隐藏 stdin / 服务端环境注入，后端闭包持有，前端永远不接触 Key；后端到 Dify 使用 HTTPS。无明文或加密 Key 文件需要保护。

本地 API 只监听 127.0.0.1；会话通过 HttpOnly、SameSite=Strict Cookie 隔离。限制同源请求、每用户一项进行中的任务、最多三项并发、合法参数、文件大小与图片魔数。图片下载仅接受生成结果的 HTTPS 公网图片地址，限制重定向与文件大小，页面通过同源下载接口访问。固定官方图片域名 upload.dify.ai 兼容本机代理的合成 DNS 地址，仍进行 HTTPS 主机名验证；其他域名保持内网地址限制。开发服务器禁止直接读取 .local-data 目录。

`.local-data/` 保存商品原图、生成图片、步骤和任务元数据，已加入 gitignore。不会保存 Dify Key。清除浏览器 Cookie 后无法通过原会话查看历史，但磁盘文件仍在。此版本用于本机，不应直接作为公网生产部署；上线需另行接入正式登录、额度管理和部署环境的 Secret 存储。

## 代码入口

- `app/page.tsx`：单输入框、会话、进度、图片墙和预览交互。
- `app/globals.css`：桌面和移动端响应式设计。
- `lib/compress.ts`：浏览器图片压缩与 HEIC 转码。
- `server/studio.mjs`：本机 API、Dify 适配、流解析、任务存储、下载。
- `scripts/dev.mjs` / `scripts/secret.mjs`：隐藏输入 Key 并启动前后端。

当前未配独立端到端自动化测试。交付采用 TypeScript 检查、构建检查、浏览器人工验收及真实 Dify 生成验证。

## 历史真实生成记录

已用文件夹中的口红照片实际生成 2 张 1024×1024 图片，1:1 / 两种都要 / 2 张，耗时 123.648 秒。为同时验证大图压缩，将原照片放大到 5000×5000 的 6.82 MB PNG，浏览器压缩为约 296 KB 后上传。结果保存在 `acceptance/`；截图为 `acceptance/studio-result.jpg`。单张下载已通过浏览器下载，校验 SHA-256 与服务端文件一致。

还验证了 9:16 模型的输出会被无重新生成地最小裁切到 756×1344。TypeScript 与构建检查通过，手机布局无横向溢出，私有数据直读返回 403，前端构建产物未发现 API Key。未编写自动化测试。

macOS 也可以双击本目录的 `启动.command`，在终端中输入 Key 后使用。
