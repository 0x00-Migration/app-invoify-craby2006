# Invoify for Dopame OS

离线填写发票、实时预览，生成 PDF，并保存、载入和导出完整 JSON。保留上游分步表单、发票外观设置、模板、客户/发件人地址簿与 JSON 导入。

## 原项目

- [al1abb/invoify](https://github.com/al1abb/invoify)，package 版本 `0.1.0`，固定提交 [`3859b3c`](https://github.com/al1abb/invoify/tree/3859b3cbae28ca4ec559db5ef87e41b798740340)，MIT。
- 原始源码快照位于 `upstream/`，没有使用子模块；保留原始 [LICENSE](LICENSE) 和 [upstream/LICENSE](upstream/LICENSE)。依赖及字体许可见 `third-party-licenses/`。

## 改了什么

- 使用 React + Vite 静态应用，复用上游表单、13 个模板及翻译。`src/platform/` 仅适配原先依赖 Next.js、后端和系统能力的边界；没有远程网页套壳。
- 用本地 canvas 与 jsPDF 替代 Puppeteer/Chromium 服务。通过 Vite 的小型兼容补丁跳过 html2canvas 的 iframe 克隆；绘制隔离的同一上游模板，然后将同一组图片写入 PDF 和生成结果预览。字体随包，含简体中文字体。
- 将上游依赖 `crypto.subtle` 的加密存储改成 Dopame 每应用隔离的持久化 localStorage。**数据没有应用层加密**。保存成功前检查实际写入结果；损坏数据报错并保留原始存储，容量不足时允许导出 JSON 备份。
- 下载使用 `acde:fs` 的 `downloads` 根目录，生成唯一文件名，避免覆盖已有文件。JSON 导出不再需要 HTTP 服务。
- 统一金额计算和导出前校验：条目按两位小数舍入，依次折扣、税费、运费，每一步舍入；百分比限制 0–100，拒绝非有限数、负数和超限数据。载入时保留 logo 和签名，修复上游清空这两项的问题。
- 原始源码与迁移改动分开：`patches/manifest.json` 列出逐文件补丁；构建时 `scripts/prepare-source.mjs` 从原始快照生成 `.invoify-src/` 并应用补丁。不要直接修改生成目录。

## 服务

- **随包带的：** 静态 HTML/CSS/JS、React 18.2.0、html2canvas 1.4.1、jsPDF 3.0.4，以及字体与本地货币清单。精确依赖由 `bun.lock` 固定。
- **现场安装的：** 无。无数据库、SMTP、Chromium、云服务、API 密钥或付费接口；无应用后端、网络监听端口或 AF_UNIX 服务。
- **系统能力：** `fs` 仅申请 Downloads；发票、草稿、主题及语言保存在应用隔离的本地存储。`acdev dev` 的 Downloads 是开发会话目录，不是宿主机平时使用的下载目录。

### 安装和运行

源码构建环境需要 Git、Bun 1.4+ 和官方稳定 **acdev 1.2.3**。CLI 与 SDK 是两个不同组件；本项目锁定 `@acde/api` 1.2.3。无需安装额外系统库或浏览器。

```sh
git clone https://github.com/0x00-Migration/app-invoify-craby2006.git
cd app-invoify-craby2006
bun install --frozen-lockfile
acdev check --platform linux
acdev build
acdev install
```

在 Dopame OS 应用列表打开 Invoify。开发预览使用 `acdev dev`；它不会代替正式 Dopame OS 验收。首次安装后的应用使用无需网络；源码安装依赖需要联网。

验证命令：

```sh
bun run typecheck
bun run test:unit
acdev test --workers 1
bun run test:relaunch
```

## 核心功能怎么验

1. **填写信息、金额自动合计。** 在 `From & To` 填写双方名称、地址、邮编、城市、国家、邮箱和电话；在 `Invoice Details` 填编号与日期；在 `Line Items` 填条目名称、数量 `2`、单价 `19.99`。预览与 Summary 合计应为 `39.98`。在 Payment Info 填付款信息和付款条款，确保各步骤没有未填必填项。中文可直接输入。
2. **实时预览。** 修改名称、数量或单价，稍候约 400ms，右侧发票应对应更新；小窗口通过 Preview 打开预览。切换模板、字体、强调色或密度后检查实际预览。
3. **生成并下载 PDF。** 点击 `Generate PDF`，应显示生成页面图片以及 Download/Save 控件。点 `Download`，到 Downloads 找到含发票编号的新 `.pdf` 文件，用独立 PDF 阅读器打开，核对双方资料、条目和金额。页面图片是实际写入 PDF 的内容。输入有误时先修正字段错误，不能将错误提示视为成功。
4. **保存、重开载入和 JSON 导出。** 点击生成结果的 `Save`；通过右上 `More actions` → `Load Invoice` 检查列表。切换主题，完全退出应用，再打开；主题及列表应仍在。选 `Load` 恢复数据并修改，再生成、下载、保存。通过 `More actions` → `Export Invoice` → `JSON` 导出，核对其中 sender、receiver、details、items、金额、图片和签名数据；可在 Load Invoice 对话框导入 JSON。连续完成两遍，第二遍使用第一遍保存的发票。

## 新功能

未申报独立新增业务功能加分。草稿、地址簿、外观设置、模板和 JSON 导入均来自上游，不作为本次新增功能。

## 总管

**总管能操作：** 保留有名称和角色的表单字段、分步导航、生成/下载/保存按钮和保存列表；补齐复合按钮 ref 转发与错误状态区，修复弹窗语义嵌套。Steward 在官方桌面中的自然语言操作仍待正式验收。

**总管能调用：** 在 `acde.config.jsonc` 声明并通过 `acde:actions` 注册以下功能，复用同一校验、计算、存储与导出逻辑：

| Action | 参数与结果 |
|---|---|
| `list_invoices` | 无参数；返回编号、发件人、币种与金额 |
| `save_invoice` | 完整 `invoice`；计算、校验并保存；已有编号必须显式 `overwrite: true` |
| `load_invoice` | `invoiceId`；载入编辑器并返回完整数据，会替换当前草稿 |
| `export_invoice_pdf` | `invoiceId`；生成 PDF，返回 `root: downloads` 与相对路径 |
| `export_invoice_json` | `invoiceId`；导出完整 JSON，返回下载根和路径 |

参数均按不可信输入校验；找不到发票、重复编号、非法输入、容量不足或导出失败时返回结构化错误。保存与载入标记为会改动数据，正式桌面审批由系统负责。本地 `acdev action` 不代表已验证总管的审批或自然语言调用。

## AI 工具

仅使用 **OpenAI Codex** 进行调查、迁移、测试与文档整理。未调用其他 Agent、模型或付费 API；实际额外费用 **0 元**。

## 验证状态与已知限制

- **PASS（Windows 宿主机，acdev 1.2.3）：** Linux 配置检查与打包、TypeScript 检查、金额单元测试、连续两轮核心操作、PDF/JSON 实际文件检查、完整运行时退出重启后的发票和主题保留。PDF 已用独立工具解析、渲染并检查中文、重音字符和金额；生成用时约 2 秒。最终复核细节见英文 `ROADMAP.md`。
- **UNVERIFIED：** 干净 Dopame OS 安装启动、正式环境下载与持久化、Steward 自然语言操作及正式 Actions 审批、所有语言/模板/长发票组合。宿主机测试不等同于赛事验收，也不保证优秀等级或奖金。
- **FAIL（官方旧 CI）：** 工作流保持原样，固定 acdev 0.1.3。[实际运行](https://github.com/0x00-Migration/app-invoify-craby2006/actions/runs/47168334040) 在 `acdev check` 阶段因不识别 `acde:actions` 停止，未执行构建。本项目稳定版 1.2.3 的干净检出构建通过；不将此替代为 CI 成功，也未隐藏模块导入或改动官方工作流。
- PDF 为栅格图像文档，文字不可选择或检索；长发票自动分页，可能在跨页条目处断开，没有重复表头。最多 200 个条目，渲染高度上限 18,000 CSS px；超限时明确拒绝导出。
- 本迁移未提供 SMTP 发信、内置打印、浏览器新标签 PDF 查看、CSV/XML 导出。上游依赖语音识别的语音输入不属于已验证能力。
- 本地存储约 5 MiB 配额，多张大图片发票可能耗尽容量；删除应用数据会丢失发票与设置，请定期导出 JSON。中文与实际测试的 Unicode 已验证，未声称任意文字、emoji 或所有书写系统均已验证。
