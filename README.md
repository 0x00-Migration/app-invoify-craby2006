# Invoify for Dopame OS

离线发票编辑、实时预览、真实 Chromium 矢量 PDF 生成、保存/载入与 JSON/CSV/XML 导出的 Dopame OS 桌面应用（基于 Next.js `15.3.8` standalone + `puppeteer-core@24.9.0` + `@sparticuz/chromium@138.0.2`）。保留上游分步表单、13 套发票模板、外观设置、发件人/收件人地址簿与 JSON 导入能力，正常离线工作流不依赖外部网络服务。

- 上游来源：[al1abb/invoify](https://github.com/al1abb/invoify)（`0.1.0`，固定提交 `3859b3cbae28ca4ec559db5ef87e41b798740340`，MIT）。
- 原始快照保留在 `upstream/`（未改动，保留 [LICENSE](LICENSE) 与 [upstream/LICENSE](upstream/LICENSE)，第三方依赖与字体许可见 [third-party-licenses/](third-party-licenses/)）。

---

## 1. 安装说明

**在已验证的 Dopame OS 环境中，正常离线工作流无需安装外部浏览器或额外系统库，不依赖外部网络服务**（前后端仅通过本地 `AF_UNIX` 套接字进行内部 API 通信，不访问外部网络；方式 A 从源码首次执行 `bun install --frozen-lockfile` 仍需联网访问 npm 仓库）。

### 方式 A：源码构建与安装

- **前置要求**：Git、Bun `1.4+`（仓库声明 `bun@1.4.5`）、Node.js `20+`（`package.json` 的 `prebuild` / `predev` 钩子调用 `node scripts/build-pdf-css.mjs`）、官方 **acdev 1.2.3** 或评审版 **1.2.3-ces.7**（与 `.github/workflows/check.yml` 一致）。
- **依赖锁定与离线边界**：`@acde/api`（`1.2.3-ces.7`）通过随仓 `.acde-sdk/`（`file:./.acde-sdk`）本地锁定；其余第三方依赖（Next.js、React、`puppeteer-core@24.9.0`、`@sparticuz/chromium@138.0.2`、`@fontsource/*` 等）需在首次执行 `bun install --frozen-lockfile` 时联网拉取。
- **版本约束**：`package.json` 必须将 `next-intl` 与 `use-intl` 精确锁定在 `4.3.9`（与上游 `3859b3c` 一致），以保持 i18n 依赖树为纯 JavaScript，避免 `next-intl >= 4.6.0` 引入的 `@parcel/watcher-linux-x64-glibc`（缺乏 `napi_register_module_v1` 导出）导致 Linux 下 `acdev check --platform linux` 报错。
- **构建产物说明**：`lib/pdfStyles.generated.ts` 已提交至仓库；CI 或直接执行 `acdev build` 可复用该文件，执行 `bun run build`（或先 `bun run build:pdf-css`）则会重新编译 PDF 样式与内嵌字体。

```sh
git clone https://github.com/0x00-Migration/app-invoify-craby2006.git
cd app-invoify-craby2006
bun install --frozen-lockfile
bun run build:pdf-css
bun run typecheck
bun run test:unit
acdev check --platform linux
acdev build
acdev install
```

### 方式 B：离线 Dopame OS 直接安装预构建 `.acde` 目录

若目标 Dopame OS 环境已分发预构建的 `.acde` 包目录（内含 `.acde/package.json`、`.acde/backend/` 及 `@sparticuz/chromium/bin/*.br`），可直接执行离线安装（清理重装时可先卸载）：

```sh
acdev uninstall invoify-dopame --yes --keep-data   # 仅保留数据重装时需要
acdev install <package-dir>                        # 例如 acdev install /home/tester/invoify-final-acde
```

### 启动与安装后功能验证

- **预期构建产物**：`acdev build` 在仓库根目录生成 `.acde/` 目录。
- **启动方式**：安装完成后在 Dopame OS 应用菜单打开 **Invoify**（默认窗口 `1200×800`）；本地源码开发可运行 `acdev dev`（即 `bun run dev`）。
- **核心功能验证清单**（按以下 4 项官方核心功能逐项核对；**邮件发送不属于官方核心功能清单**）：
  1. **表单录入与金额重算**：填写发件人、收件人、开票日期（`DatePicker`）、中英文明细并开启 Discount/Tax/Shipping，确认行小计、`Subtotal` 与 `Total Amount` 精确计算。
  2. **实时预览与模板切换**：查看 LivePreview，切换至少两套模板（如 `Classic` 与 `Modern`），确认中英文、Logo、签名与金额同步更新且无布局重叠。
  3. **真实 Chromium PDF 生成与下载**：点击 `Generate PDF` 等待完成提示，在 `Final PDF` 视图点击 `Download`，确认写入系统 `Downloads` 的 `.pdf` 为有效 `%PDF-1.4` 矢量文档、可完整提取中文且保留 Logo/字体。
  4. **重启持久化与 JSON 导出/导入**：保存发票并切换主题后**彻底关闭窗口再重开**，确认历史发票与主题仍保留；通过 `Export Invoice` 导出 JSON，点击 `New Invoice` 清空表单后再通过 `Load Invoice` → `Import JSON` 完整恢复字段、明细与预览。

---

## 2. 应用使用说明

- **分步表单、日期选择与金额计算**：表单共 5 步——`From & To`（含自定义字段及发件人/收件人地址簿）、`Invoice Details`（Logo 上传、编号、`Issue Date`/`Due Date` 日期选择器、币种）、`Line Items`（中英文条目、数量、单价、小计）、`Payment Info` 与 `Summary`（电子签名、条款、Discount/Tax/Shipping 开关与金额/百分比切换）。`DatePickerFormField`（`lib/dateSelection.ts`）重复点击当前已选日期时保留原值，所有必填错误清空后自动移除 `Invoice validation errors` 提示横幅。服务端与客户端统一经 `src/platform/amounts.ts` 按「行小计舍入 → 扣除 Discount → 加上 Tax → 加上 Shipping」顺序计算 `Subtotal` 与 `Total Amount`。顶栏提供 18 种界面语言切换（含 `en`、`zh-CN` 及 RTL 布局 `ar`/`he`）与浅/深色主题切换（`< 640px` 收纳至右上角设置抽屉）。
- **自适应界面（小屏默认窗口 vs 宽屏双栏）**：
  - **`< 1280px`（含默认 `1200×800` 窗口）**：模板选择位于第 2 步 `Invoice Details`；底部固定操作栏提供 `Preview`（打开 `MobilePreviewSheet` 抽屉）与 `Generate PDF`；`Load Invoice`、`Export Invoice`、`New Invoice` 与 `Reset Form` 位于表单下方的 `ACTIONS` 区域。
  - **`>= 1280px` 宽屏或最大化窗口**：右侧常驻 `LivePreview`（13 套模板：`Classic` 至 `Column`，支持强调色、字体与排版密度实时调整）；顶部工具栏提供模板快捷按钮、`Fit to screen`/`Actual size` 缩放切换（`>= 1280×800` shell 布局）、`More actions` 菜单与 `Generate PDF`。
- **PDF 生成等待反馈与下载**：点击 `Generate PDF` 发起异步 `POST /api/invoice/generate?locale=...` 请求（`AbortController` 自动取消被新提交取代的在途请求）。渲染期间按钮显示旋转图标与 `"Generating…"`（`zh-CN` 界面因未定义该键回退显示英文 `"Generating…"`），同时禁用 `Generate PDF`、`Preview` 与辅助操作避免重复提交，结束后弹出完成或错误 Toast。**在 `< 1280px` 默认窗口下，生成完成后不会自动展开 `Preview` 抽屉**：请在看到完成提示后点击底部 `Preview` 进入 `Final PDF` 视图查看分页 PNG 预览，再点击 `Download`（经 `acde:fs` 将唯一命名 `.pdf` 写入 `Downloads`）、`Save`、`Preview`（新标签打开）或 `Print`；任意表单修改或点击 `Back to Live Preview` 返回实时预览。
- **保存、草稿与导出/导入**：编辑过程以 `600 ms` 防抖自动写入草稿（`invoify:invoiceDraft`）；点击 `Final PDF` 中的 **`Save`**（或调用 `save_invoice` Action）可将完整发票（含 Logo 与签名）持久化到 `savedInvoices` 并异步镜像至 `$ACDE_APP_DATA/saved-invoices.json`。通过 `Load Invoice` 可载入、删除或 `Import JSON`（校验 Schema、规范化金额、清除旧 PDF 并同步 LivePreview）；通过 `Export Invoice` 可导出 JSON、CSV 或 XML 至 `Downloads`。

---

## 3. 与上游架构差异

- **继承自上游**：保留 [al1abb/invoify](https://github.com/al1abb/invoify)（`3859b3c`）的 5 步发票表单、13 套可组合 PDF 模板（`Classic` 至 `Column`）、外观自定义（强调色/字体/密度）、发件人/收件人地址簿、18 种语言（`LOCALES`）、JSON/CSV/XML 导出、JSON 导入与防抖草稿保存；`upstream/` 保持为未改动的溯源快照。
- **Dopame OS 适配与平台实现改动**：
  - `next.config.js` 配置 `output: "standalone"` 与 `images: { unoptimized: true }`（禁用 Next.js 运行时 `_next/image` 图片优化，使应用运行时不依赖 `sharp`）；`acde.config.jsonc` 设置 `"framework": "next"`、`size: [1200, 800]`、`heapMb: 512` 与 `capabilities.fs.roots: ["downloads"]`。
  - 由 `acdev build` 装配 `.next/standalone/server.js`，后端仅监听 `$ACDE_APP_SOCKETS/3000.sock`（`AF_UNIX`，无对外 TCP 端口）。
  - 客户端桥接 `src/platform/files.ts`、`src/platform/actions.ts` 通过 `typeof window !== "undefined"` 隔离并动态导入 `acde:fs` 与 `acde:actions`；新增 `/api/storage/invoices` 后端持久化镜像及 `DatePickerFormField` / `lib/dateSelection.ts` 复点保值修复。
- **离线纯净化与依赖约束**：`lib/fonts.ts` 与 `scripts/build-pdf-css.mjs` 使用随包 `@fontsource/*` 替代 `next/font/google` 并内联编译 Tailwind CSS 替代 CDN；`hooks/useCurrencies.tsx` 仅读取本地 `public/assets/data/currencies.json`；`package.json` 精确锁定 `next-intl@4.3.9` 与 `use-intl@4.3.9` 维持纯 JS i18n 依赖树。
- **主动剔除或不可用的上游功能**：移除 `nodemailer` 服务端发信接口（`/api/invoice/send`）及界面发信入口（邮件发送不属于官方核心功能清单）；移除上游原本未实现的 XLSX 导出按钮（上游服务端已注释且旧版 `xlsx@0.18.5` 存在未修复安全公告）；移除 `@vercel/analytics`、BuyMeACoffee 外部脚本及公网 SEO 路由（`opengraph-image` / `robots` / `sitemap` / `manifest`）。

---

## 4. Chromium / Puppeteer 打包机制

- **随包分发**：`package.json` 与 `next.config.js` 通过 `serverExternalPackages`（`@sparticuz/chromium`、`puppeteer-core`、`tar-fs`）及 `outputFileTracingIncludes` 将 `@sparticuz/chromium@138.0.2` 的 `bin/` 目录（包含 `chromium.br`、`al2023.tar.br`、`swiftshader.tar.br`、`fonts.tar.br`）随包打入 `.acde/backend/node_modules/@sparticuz/chromium/bin/`。
- **运行时路径定位与按需解压**：`services/invoice/server/browser.ts` 按 `__non_webpack_require__.resolve("@sparticuz/chromium/package.json")`、`process.argv[1]` 入口锚点及 `__dirname` 相对路径顺序探测（不依赖 `process.cwd()` 与 `fileURLToPath`，无构建机路径内联）；首次生成 PDF 时流式解压 `chromium.br`、`al2023.tar.br` 与 `swiftshader.tar.br` 至 `$ACDE_APP_DATA/.cache/chromium/138.0.2` 并写入 `.ready` 原子标记（PDF 字体由第 5 节的 `@fontsource/*` 内嵌提供）。
- **Dopame `bwrap` 动态库与 ELF `PT_INTERP` 自适应**：
  - 由于 Dopame OS 沙箱内 `/lib64` 缺失，随包 `chromium` 默认 `PT_INTERP`（`/lib64/ld-linux-x86-64.so.2`）会触发 `ENOENT`。`services/invoice/server/elfInterp.ts` 在运行时读取 `/proc/self/maps`（并以 `process.execPath` 为回退）动态解析当前沙箱真实 `ld-linux-x86-64.so.2`（无硬编码 `/nix/store/<hash>`），并在 ELF64 `PT_LOAD` 页尾间隙原位或重定位改写 `PT_INTERP`。
  - 调用 `puppeteer-core@24.9.0` 启动（`headless: "shell"`、`pipe: false`、`--no-sandbox`、`--disable-gpu`、`--disable-dev-shm-usage`、`--renderer-process-limit=1`、`--no-zygote`、`--no-proxy-server` 等参数）时注入 `LD_LIBRARY_PATH=${al2023Dir}/lib:${cacheDir}:/run/current-system/sw/share/nix-ld/lib`，并显式移除 `HTTP_PROXY`、`http_proxy`、`HTTPS_PROXY`、`https_proxy`、`ALL_PROXY`、`all_proxy`、`NODE_USE_ENV_PROXY` 与 `FONTCONFIG_PATH`。
- **进程与内存生命周期**：严格按需懒启动（无挂载预热）；单飞互斥队列 `services/invoice/server/pdfPage.ts` 串行复用单一 A4（`794×1123`）页面；**90 秒闲置自动关闭**回收浏览器进程；全局注册一次 `SIGTERM` / `SIGINT` / `beforeExit` 钩子，关闭超时 1,500 ms 后对 `browser.process()?.pid` 发送 `SIGKILL` 兜底，在已验证的 Dopame OS VM 测试中未发现孤儿或僵尸进程残留（基于 4 GiB 无交换分区 VM 上完整活体回归版本 `4fbd19b1`，实测渲染期 Chromium 峰值 RSS 约 `365–377 MiB`，关闭窗口后归零）。

---

## 5. PDF 生成行为

- **真实矢量 PDF**：`POST /api/invoice/generate?locale=...` 先以 `InvoiceSchema` 与 `normalizeInvoice`（`src/platform/amounts.ts`）统一校验并重算条目小计、折扣、税费、运费与总金额，随后通过 Puppeteer `page.pdf({ format: "a4", printBackground: true, margin: { top: "0", right: "0", bottom: "0", left: "0" } })` 输出标准 `%PDF-1.4` 矢量文档，文本可选择与程序化提取（PyMuPDF 可完整提取中英文且无 `U+FFFD` 乱码）。
- **字体与资源内嵌**：`scripts/build-pdf-css.mjs` 将 `@fontsource/noto-sans-sc`（简体中文 `400` / `700` `.woff2`）、`Outfit`、`IBM Plex Sans`、`Source Serif 4`、`IBM Plex Mono`、`Noto Sans Arabic`、`Noto Sans Hebrew` 及 4 款签名手写字体随 Tailwind 模板样式一并编译内联至 `lib/pdfStyles.generated.ts`（约 `4.0 MB`），生成阶段等待 `document.fonts.ready` 与所有 `<img>` 解码后输出，完整保留 Logo 与电子签名。
- **分页预览缓存与超时配置**：同一轮渲染按 A4 视口（`794×1123 px`，上限 10 页）截屏生成 PNG 预览数组，与 PDF 字节共同存入最多 `8` 条 / `16 MiB` 的 LRU 缓存（`services/invoice/server/pdfCache.ts`），前端通过响应头 `X-Pdf-Preview-Key` 拉取 `GET /api/invoice/preview?key=...` 展示预览。`app/api/invoice/generate/route.ts` 保留的 `export const maxDuration = 60` 会被 Next.js `standalone` 忽略，因此 Dopame OS 下超过 60 秒的冷渲染不会中断。

---

## 6. 数据持久化

- **向后兼容的本地存储**：`lib/secureStore.ts` 使用 Dopame 应用隔离分区的明文 `localStorage`（**无应用层加密**），无缝保留 `savedInvoices`、`invoify:invoiceDraft`、`theme`、`senders` 与 `clients`（同时使用 `invoify:locale` 记录语言偏好）。
- **后端文件镜像与体积上限**：新增 `/api/storage/invoices` 读写 `$ACDE_APP_DATA/saved-invoices.json`。保存或删除发票时异步镜像至后端文件；当 `localStorage.getItem("savedInvoices") === null` 时自动从后端文件回填一次。`validateInvoice` 限制单张发票序列化 JSON 不超过 `4 MB`。
- **安全下载**：所有导出（PDF、JSON、CSV、XML）通过 `acde:fs` 写入 `downloads` 根目录，使用带时间戳与随机后缀的唯一文件名（`create: "new"`），不覆盖已有文件。

---

## 7. 总管 Actions

`acde.config.jsonc` 声明并在 `src/platform/actions.ts` 注册以下 5 项总管 Actions（均在 `outputSchema` 与 `annotations` 中声明约束；校验或查找失败时统一返回结构化 `{ error: { code: "invoice_error", message } }`）：

| Action | 入参要点 | 出参要点 | 风险标注与特性 |
|---|---|---|---|
| `list_invoices` | `{}`（无参数） | `{ invoices: [{ invoiceId, sender, total, currency }] }` | `readOnly: true, destructive: false, toolRisk: "readOnly"` |
| `save_invoice` | `{ invoice: { sender, receiver, details }, overwrite?: boolean }`（省略派生字段时自动重算） | `{ invoiceId, total, currency }` | `readOnly: false, destructive: true, toolRisk: "destructive"`；已有编号需 `overwrite: true` |
| `load_invoice` | `{ invoiceId }` | `{ invoiceId, invoice }` | `readOnly: false, destructive: true, toolRisk: "destructive"`；载入编辑器并同步 LivePreview |
| `export_invoice_pdf` | `{ invoiceId }` | `{ root: "downloads", path }` | `readOnly: false, destructive: false, toolRisk: "risky", longRunning: true`；支持 `call.signal` 与 `call.progress`（`25%` / `85%`） |
| `export_invoice_json` | `{ invoiceId }` | `{ root: "downloads", path }` | `readOnly: false, destructive: false, toolRisk: "risky"` |

其中 `save_invoice` 与 `load_invoice` 标注 `toolRisk: "destructive"`，在 Dopame OS 调用时会弹出系统人工确认对话框，授权后方可执行。

---

## 8. 已知限制

- **无邮件发送**：已移除 SMTP（`nodemailer`）发信接口（`/api/invoice/send`）与界面发信按钮；邮件发送不属于官方核心功能清单（源码中仅保留历史导出模态框组件与错误提示回退函数，界面不可触发）。
- **无 XLSX 导出**：上游服务端原本未实现 `ExportTypes.XLSX` 且旧版 npm `xlsx@0.18.5` 存在未修复安全公告，因此 `InvoiceExportModal` 已移除失效按钮，仅提供 JSON、CSV 与 XML 导出。
- **首次冷解压、软件渲染延迟与等待反馈**：首次触发 PDF 生成需解压 `@sparticuz/chromium`（由 `63.6 MiB` `chromium.br` 及运行时压缩包解压至约 `202 MiB`）并在无 GPU 的 VM 内进行软件渲染，冷启动耗时显著高于温态复用。等待期间按钮仅显示旋转图标与英文 `"Generating…"`（`zh-CN` 回退显示英文，无百分比或计时进度条）；在 `< 1280px` 窗口生成完成后 `Preview` 抽屉不会自动弹出。此外 `route.ts` 保留的 `maxDuration = 60` 虽被 `standalone` 忽略，但若部署到强制执行 `maxDuration` 的无服务器平台可能触发超时。
- **存储配额与单票限制**：`localStorage` 受约 `5 MiB` 配额限制，且 `validateInvoice` 限制单张发票序列化不超过 `4 MB`；含多张大体积 base64 Logo 的列表可能接近配额，建议定期通过 JSON 导出备份。
- **语音输入、`next-intl` 版本锁定与总管 LLM 前提**：`VoiceInput` 组件依赖浏览器在线 `SpeechRecognition` / `webkitSpeechRecognition`（在离线 Dopame OS WebKit 中不可用，弹窗内仍保留本地 `Manual Text Input` / `手动输入文本` 解析回退）；`package.json` 必须维持 `next-intl@4.3.9` / `use-intl@4.3.9`，升级至 `>= 4.6.0` 会重新引入 `@parcel/watcher` 原生插件并导致 Linux `acdev check` 失败；在桌面内通过总管进行自然语言多轮调度需宿主/系统已配置可用的 LLM 模型。
- **源码联网依赖与构建环境非致命告警**：首次从源码执行 `bun install --frozen-lockfile` 仍需联网访问 npm；在缺少 `libgstvideo-1.0.so.0`（GStreamer）的无桌面 Linux（如 GitHub Actions `ubuntu-24.04`）运行 `acdev --version` 会输出非致命的 `acdev runtime does not run` 提示（仅影响 GUI 调试运行时，不影响 `acdev check` / `acdev build`）；`acdev build` 期间 Webpack 对 `browser.ts` 运行时 `createRequire(entryScript)` 会输出 `Critical dependency` 非致命告警。此外，完整 4 GiB Dopame OS 活体 VM 两轮验收完成于 Chromium 迁移候选提交（`4fbd19b1`）；随后在 `main` 上锁定 `next-intl@4.3.9` / `use-intl@4.3.9` 的依赖修复提交（`b0da3d63`，零业务源码与 Chromium 改动）已通过 GitHub Actions Linux `Check and build`、本地 `typecheck` / `test:unit`（13 项）、`acdev check --platform linux`、`acdev build` 与重建 `server.js` 本地冒烟验证（未重跑全量 VM 验收）。上述验证仅证明已测环境通过，不构成对所有未来宿主环境的通用兼容性保证。

---

## 9. AI 工具

使用 OpenAI Codex、Google Antigravity / Gemini 与 OpenMausBot 完成需求分析、架构迁移、缺陷修复、测试验证与文档整理。
