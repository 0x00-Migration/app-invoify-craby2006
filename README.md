# Invoify for Dopame OS

离线发票编辑、实时预览、真实 Chromium 矢量 PDF 生成、保存/载入与 JSON/CSV/XML 导出的 Dopame OS 桌面应用（基于 Next.js `15.3.8` standalone + `puppeteer-core@24.9.0` + `@sparticuz/chromium@138.0.2`）。保留上游分步表单、13 套发票模板、外观设置、发件人/收件人地址簿与 JSON 导入能力，并在运行期彻底离线运行。

- 上游来源：[al1abb/invoify](https://github.com/al1abb/invoify)（`0.1.0`，固定提交 `3859b3cbae28ca4ec559db5ef87e41b798740340`，MIT）。
- 原始快照保留在 `upstream/`（未改动，保留 [LICENSE](LICENSE) 与 [upstream/LICENSE](upstream/LICENSE)，第三方依赖与字体许可见 `third-party-licenses/`）。

---

## 1. 安装说明

**无需安装外部浏览器或额外系统库**，应用运行期完全离线。

### 方式 A：源码在线构建与安装

构建环境需要 Git、Bun `1.4+`（已验证 `1.4.4` / `1.4.5`）、Node.js `20+`（`prebuild` 钩子调用 `node scripts/build-pdf-css.mjs`）与官方 **acdev 1.2.3** / 评审版 **1.2.3-ces.7**，SDK 通过随仓 `.acde-sdk`（`file:./.acde-sdk`）本地锁定，安装依赖时无需在线拉取 `@acde/api`。

```sh
bun install --frozen-lockfile
bun run build:pdf-css
bun run typecheck
bun run test:unit
acdev check --platform linux
acdev build
acdev install
```

### 方式 B：离线 Dopame OS 直接安装预构建 `.acde` 目录

若目标 Dopame OS 环境已分发预构建的 `.acde` 包目录，可直接执行本地安装（如需清理重装可先执行卸载）：

```sh
acdev uninstall invoify-dopame   # 仅清理重装时需要
acdev install <package-dir>      # 例如 acdev install /home/tester/invoify-final-acde
```

安装完成后，在 Dopame OS 应用菜单打开 **Invoify**。开发阶段可在源码目录运行 `acdev dev`，正式验收以 `acdev build` 打包并 `acdev install` 安装至活体 Dopame OS 为准。

---

## 2. 应用使用说明

- **分步表单与金额计算**：支持 `From & To`（含自定义字段）、`Invoice Details`（编号、日期选择器、币种、模板选择、Logo 上传）、`Line Items`（中英文条目、数量、单价及实时小计）、`Payment Info` 与 `Summary`（Discount、Tax、Shipping 开关与金额/百分比切换，实时重算 Subtotal 与 Total）。
- **实时预览与 13 套模板**：编辑表单时支持切换 13 套模板、主题（浅色/深色）、强调色、字体与排版密度，以及发件人/收件人地址簿。在默认窗口宽度（`1200×800`，`< 1280px`）下，通过底部固定栏的 `Preview` 抽屉打开实时预览与最终 PDF 视图；在 `>= 1280px` 宽屏或最大化窗口下，右侧常驻 `LivePreview` 面板实时同步。
- **PDF 生成与下载**：点击 `Generate PDF` 调用后端随包 Chromium 渲染真实 A4 矢量 PDF，并在预览视图展示分页 PNG 预览图；点击 `Download` 通过 `acde:fs` 将唯一命名 `.pdf` 文件写入 `Downloads`；点击 `Back to Live Preview` 或修改表单可返回实时预览。
- **保存、载入与导出/导入**：点击 `Save` 持久化当前发票（保留 Logo 与电子签名）。在默认窗口宽度（`< 1280px`）下，`Load Invoice`、`Export Invoice`、`New Invoice` 与 `Reset Form` 位于表单下方的 `ACTIONS` 列表；在 `>= 1280px` 宽屏窗口下上述操作收敛于预览栏右上角 `More actions` 菜单。通过 `Load Invoice` 可载入、删除或导入 JSON；通过 `Export Invoice` 支持导出 JSON、CSV 与 XML 至 `Downloads`。

---

## 3. 与上游架构差异

- **源码组织**：`upstream/` 保持为不可变溯源快照；迁移后的活跃 Next.js `15.3.8` 应用位于仓库根目录（`app/`、`components/`、`contexts/`、`hooks/`、`i18n/`、`lib/`、`public/`、`services/`、`src/platform/`）。
- **Next.js Standalone 与 AF_UNIX 服务**：`next.config.js` 配置 `output: "standalone"` 与 `images: { unoptimized: true }`（移除 `sharp` 原生依赖）；`acde.config.jsonc` 设置 `"framework": "next"`，由 `acdev build` 自动装配 `.next/standalone/server.js`，后端仅监听 `$ACDE_APP_SOCKETS/3000.sock`（`AF_UNIX`，无对外 TCP 端口）。
- **彻底离线纯净化**：`lib/fonts.ts` 使用随包 `@fontsource/*` 样式表替代 `next/font/google`；移除 `@vercel/analytics`、BuyMeACoffee 外部脚本及仅用于公网 SEO 的 `opengraph-image` / `robots` / `sitemap` / `manifest`；`hooks/useCurrencies.tsx` 仅读取本地 `public/assets/data/currencies.json`。
- **移除 SMTP 与客户端桥接**：移除 `nodemailer` SMTP 发信功能；文件下载与总管动作通过 `src/platform/files.ts`、`src/platform/actions.ts` 经 `typeof window !== "undefined"` 隔离后动态导入 `acde:fs` 与 `acde:actions`。

---

## 4. Chromium / Puppeteer 打包机制

- **随包分发**：`@sparticuz/chromium@138.0.2` 与 `puppeteer-core@24.9.0` 通过 `serverExternalPackages` 与 `outputFileTracingIncludes` 随包打入 `.acde/backend/node_modules/@sparticuz/chromium/bin/`（包含 `chromium.br`、`al2023.tar.br`、`swiftshader.tar.br`、`fonts.tar.br`）。
- **按需首次解压**：`services/invoice/server/browser.ts` 通过 `__non_webpack_require__.resolve("@sparticuz/chromium/package.json")` 与 `process.argv[1]` 入口脚本锚点进行运行时定位（不依赖 `process.cwd()`，无构建机路径内联），首次生成 PDF 时将压缩包解压至 `$ACDE_APP_DATA/.cache/chromium/138.0.2` 并写入 `.ready` 原子标记。
- **Dopame `bwrap` 动态库与 ELF `PT_INTERP` 自适应**：
  - 由于 Dopame OS 沙箱内 `/lib64` 缺失，随包 `chromium` 默认 `PT_INTERP`（`/lib64/ld-linux-x86-64.so.2`）会触发 `ENOENT`。`services/invoice/server/elfInterp.ts` 在运行时通过 `/proc/self/maps`（及 `process.execPath` 回退）动态解析当前沙箱真实 `ld-linux-x86-64.so.2`（无硬编码 `/nix/store/<hash>`），并在 ELF64 `PT_LOAD` 页尾间隙重定位改写 `PT_INTERP`。
  - 启动子进程时注入 `LD_LIBRARY_PATH=${al2023Dir}/lib:${cacheDir}:/run/current-system/sw/share/nix-ld/lib`，并显式移除 `HTTP_PROXY`、`http_proxy`、`HTTPS_PROXY`、`https_proxy`、`ALL_PROXY`、`all_proxy`、`NODE_USE_ENV_PROXY` 与 `FONTCONFIG_PATH`，同时传入 `--no-proxy-server`。
- **进程与内存生命周期**：严格按需懒启动（无挂载预热）；单飞互斥队列 `services/invoice/server/pdfPage.ts` 串行复用页面；**90 秒闲置自动关闭**回收约 350–400 MiB 内存；全局注册一次 `SIGTERM` / `SIGINT` / `beforeExit` 钩子，关闭超时 1,500 ms 后对 `browser.process()?.pid` 发送 `SIGKILL` 兜底，保证零孤儿或僵尸进程残留。

---

## 5. PDF 生成行为

- **真实矢量 PDF**：`POST /api/invoice/generate?locale=...` 先以 `InvoiceSchema` 与 `normalizeInvoice`（`src/platform/amounts.ts`）统一校验并重算条目小计、折扣、税费、运费与总金额，随后在 `page.pdf({ format: "a4", printBackground: true, margin: { top: "0", right: "0", bottom: "0", left: "0" } })` 中输出标准 `%PDF-1.4` 矢量文档，文本可选择与程序化提取（PyMuPDF 可完整提取）。
- **字体与资源内嵌**：`scripts/build-pdf-css.mjs` 将 `@fontsource/noto-sans-sc`（简体中文 `400` / `700` `.woff2`）与签名手写字体、正文 `Outfit` 一并内联至 `lib/pdfStyles.generated.ts`，等待 `document.fonts.ready` 与所有 `<img>` 解码后生成 PDF，完整保留 Logo 与电子签名。
- **分页预览缓存**：同一轮渲染按 A4 视口（`794×1123 px`，上限 10 页）截屏生成 PNG 预览数组，与 PDF 字节共同存入 16 MiB LRU 缓存（`services/invoice/server/pdfCache.ts`），前端通过响应头 `X-Pdf-Preview-Key` 拉取 `GET /api/invoice/preview?key=...` 展示预览。

---

## 6. 数据持久化

- **向后兼容的本地存储**：`lib/secureStore.ts` 使用 Dopame 应用隔离分区的明文 `localStorage`（**无应用层加密**），无缝保留 `savedInvoices`、`invoify:invoiceDraft`、`theme`、`senders` 与 `clients`。
- **后端文件镜像**：新增 `/api/storage/invoices` 读写 `$ACDE_APP_DATA/saved-invoices.json`。在保存或删除发票时异步镜像至后端文件；当 `localStorage.getItem("savedInvoices") === null` 时自动从后端文件回填一次。
- **安全下载**：所有导出（PDF、JSON、CSV、XML）通过 `acde:fs` 写入 `downloads` 根目录，使用带时间戳与随机后缀的唯一文件名，不覆盖已有文件。

---

## 7. 总管 Actions

`acde.config.jsonc` 声明并在 `src/platform/actions.ts` 注册以下 5 项总管 Actions（均在 `outputSchema` 与 `annotations` 中声明约束）：

| Action | 入参要点 | 出参要点 | 风险标注与特性 |
|---|---|---|---|
| `list_invoices` | `{}`（无参数） | `{ invoices: [{ invoiceId, sender, total, currency }] }` | `readOnly: true, destructive: false, toolRisk: "readOnly"` |
| `save_invoice` | `{ invoice: { sender, receiver, details }, overwrite?: boolean }`（省略派生字段时自动重算） | `{ invoiceId, total, currency }` | `readOnly: false, destructive: true, toolRisk: "destructive"`；已有编号需 `overwrite: true` |
| `load_invoice` | `{ invoiceId }` | `{ invoiceId, invoice }` | `readOnly: false, destructive: true, toolRisk: "destructive"`；载入编辑器并同步 LivePreview |
| `export_invoice_pdf` | `{ invoiceId }` | `{ root: "downloads", path }` | `readOnly: false, destructive: false, toolRisk: "risky", longRunning: true`；支持 `call.signal` 与 `call.progress` |
| `export_invoice_json` | `{ invoiceId }` | `{ root: "downloads", path }` | `readOnly: false, destructive: false, toolRisk: "risky"` |

---

## 8. 已知限制

- **无邮件发送**：已移除 SMTP（`nodemailer`）发信能力，点击发信仅提示不可用。
- **XLSX 导出禁用**：受限于离线纯净化与依赖精简，`InvoiceExportModal` 仅提供 JSON、CSV 与 XML 导出，不提供 XLSX 导出。
- **首次冷解压与软件渲染延迟**：首次触发 PDF 生成需解压 `@sparticuz/chromium`（约 `202 MiB`）并在无 GPU 的 VM 内进行软件渲染，冷启动耗时显著高于温态复用。
- **存储配额**：`localStorage` 受约 `5 MiB` 配额限制，含多张大体积 base64 Logo 的发票列表可能接近配额，建议定期通过 JSON 导出备份。
- **语音输入与自然语言总管测试**：依赖浏览器在线语音识别的语音输入在离线环境不可用；在桌面内通过 Steward 进行自然语言多轮调度需宿主/系统已配置可用的 LLM 模型。

---

## 9. AI 工具

使用 OpenAI Codex、Google Antigravity / Gemini 与 OpenMausBot 完成需求分析、架构迁移、缺陷修复、测试验证与文档整理。
