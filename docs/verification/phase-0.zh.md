# Noumena DSH Skill Manager 技术调查

这份记录保留了开发前的调查结果。最终实现和端到端验证见 [交付验收记录](delivery.md)。

截至 2026 年 12 月 2 日（中国标准时间），已确认真实 DSH WebUI 可以加载 GitHub 安装的社区插件，并由插件注册 Settings 页面。Skills.sh 对实际搜索返回名称、来源和安装量，详情页和下载端点补齐了简介和技能文件的单条实例。项目自己的 Hello World、安装后发现和卸载后消失仍需按 Issue、分支和 PR 验证。

## 招聘原文与验收边界

题库树只有根 README 和一份题面，核对版本为 `1f5ad46fad298e9d7e2661fee67a1ead0debce74`。根 README 和题面要求公开仓库。题面要求收到后 24 小时内向对接 HR 提交仓库与视频链接。本次公开题面只出现这一个截止规则。题面还明确使用开发时最新公开的 DSH 和 Skills.sh、在线数据源限定 `https://www.skills.sh/`，且全程使用 AI 编程。题面将 3–6 分钟写为视频建议，本项目任务书采用该时长作为交付目标。 [题库 README](https://github.com/Noumena-Marketing-AI/interview-exams/blob/1f5ad46fad298e9d7e2661fee67a1ead0debce74/README.md) · [题面](https://github.com/Noumena-Marketing-AI/interview-exams/blob/1f5ad46fad298e9d7e2661fee67a1ead0debce74/exams/intern-dsh-skill-plugin.md)

| 要求 | 验收范围 |
| --- | --- |
| 在线发现 | 关键词搜索，显示名称、简介、来源、安装量及 Skills.sh 页面链接。加载、空结果、网络失败均有反馈。 |
| 本地技能 | 安装后由 DSH 发现，列出插件管理的技能，检查更新、更新、卸载，并处理重复安装、更新失败及来源失效。 |
| 插件集成 | 通过 `dsh plugin` 从 GitHub 安装，在真实 WebUI Settings 提供独立入口，DSH 源码保持原样。 |
| 文件操作 | 技能写入、更新、删除均在 DSH 技能目录内。覆盖、更新和卸载均在明确确认后发生。 |
| 工程验证 | 提供构建、类型检查及测试命令。自动化测试至少覆盖安装、更新、卸载及路径安全。 |
| 工作流 | 安装 Matt Pocock Skills。建仓后首先执行 setup 并选 GitHub Issues，再从 ask-matt 开始。Issues 记录拆解、验收和决策。每项功能通过分支和 PR 提交，各 PR 关联 Issue 并记录测试、实际 AI 工具和模型、真实人工判断。 |
| 交付 | 公开仓库含源码、README、测试、Issue、PR、提交历史。README 首页提供可复制安装命令。视频展示插件安装、搜索、技能安装、更新检查、卸载和测试结果。 |

## 本机与版本

原环境为 Linux x86_64、Tongwandou 12、Node.js `20.20.2`、npm `10.8.2`、Git `2.34.1`、GitHub CLI `2.4.0`、Codex CLI `0.171.0`。初始 PATH 中没有 DSH、pnpm，默认 DSH 家目录不存在。`gh auth status` 验证 `xuenioahh` 已登录，使用该身份查询同名仓库得到 HTTP 404。项目以 `main` 初始化。

npm 的 `latest` 和 `next` 是 `0.2.2-rc.5`，`alpha` 是较新的公开版本 `0.2.3-alpha.3`。调查同时装了两个版本，用 alpha 核查目标接口，并将默认通道作为对照。alpha 的发行包要求 Node.js `^24.22.3 || >=26.13.1`。本轮运行使用隔离的 Node.js `24.23.0` 和 pnpm `11.28.5`。DSH Web 监听 `127.0.0.1`，使用独立的 `DSH_HOME` 和 `DSH_AGENTS_HOME`。原始系统 Node 版本保持原样。 [默认通道源码标签](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.2.2-rc.5) · [alpha 源码标签](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.2.3-alpha.3) · [官方启动说明](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/README.md)

## DSH 官方接口与发行包源码

| 调查项 | 机制与证据 | 状态 |
| --- | --- | --- |
| 架构与启动 | Cordis 用组合配置装载 Host 插件，Web profile 加载 Web App bundle，再将浏览器模块交给 Client。官方入口 `dsh web`，本次以 `dsh web --host 127.0.0.1 --port 0 --no-open` 启动，启动登录提示可关闭。 | 两个版本成功启动并打开浏览器，alpha 已查看原生 Settings 和插件管理页。 [架构](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/docs/architecture.md) · [Web bundle](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/bundle/web-app/cordis.patch.yml) |
| 插件声明与安装 | `package.json` 的 `dsh.bundle.patch` 指向组合补丁。补丁的 `insert` 提供插件行的 `id` 和 `name`。`apps/cli/src/plugin.ts` 的 `runPlugin` 将 profile 插件命令交给 `runPluginCommand`，由包管理器安装并同步 `dsh.profile.bundles`。浏览器插件另有 `dsh.client` 配置和 `./client` 导出。 | 社区插件 GitHub 安装成功，profile manifest 确认写入安装来源和 bundle。项目安装命令需用自有仓库验证。 [Host 插件规范](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/preset/agent-preset/skills/dsh-doc/references/host-plugin.md) · [CLI](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/apps/cli/src/plugin.ts#L71) · [安装操作](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/boot/plugin-manager/src/operations.ts#L597) |
| 生命周期 | Host 导出 `apply(ctx)`。官方文档要求通过 `ctx.effect` 或 `ctx.on` 注册资源并返回清理函数。Client manifest 的 `platform`、`inject`、`immediately` 与 Client 入口控制装载条件。 | 源码和文档确认，项目插件的启用、卸载及资源清理尚待验证。 [Host 生命周期](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/preset/agent-preset/skills/dsh-doc/references/host-plugin.md) · [Client 装载](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/preset/agent-preset/skills/dsh-doc/references/ui-plugin.md) |
| Settings 扩展 | `ui-settings-general` 的 `settings.section.view` 声明 `settings.section` 槽。Client 在槽可用后用 `ctx.slots.inject` 和 `ctx.slots.register` 提供标签及渲染函数，Settings 从槽表构建导航。 | 社区插件页面实际出现并打开。Skill Manager 页面待验证。 [Settings 实现](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/client/ui-settings-general/src/client/index.ts#L313) · [官方迁移说明](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/docs/upgrade-guide/v0.2.2-rc.3/settings-section-plugins-page/guide.md) |
| 前后端通信 | 官方原生技能 UI 用 `ctx.remote.skills.list`，Host 的 `SessionSkillCatalog` 通过 `TypertRemoteService` 和 `@Remote` 提供 `skills.list`。社区示例用同源 HTTP `fetch` 与 `webServer.register`。两者都需要根据各自接口确认调用和授权条件。 | 原生技能列表及社区只读 API 经浏览器验证。Skill Manager 写操作的通信与授权仍是开放决策。 [原生 Client](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/client/ui-skill/src/client/index.ts#L129) · [原生 Host](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/api/session-controller/src/skill-catalog.ts#L19) |
| 技能根目录 | `resolveDshHome` 接收配置、`DSH_HOME` 或默认家目录。`FileSystemSkillProvider.roots` 扫描 `<DSH_HOME>/skills`，还可能读取项目 `.dsh/skills`、`.agents/skills`、用户 Agents 目录与自定义根。`<DSH_HOME>/skills` 是本项目的候选写入根。 | 源码确认各目录和启用条件。项目需实测环境变量、默认路径和目标权限。 [Home 路径实现](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/util/home-paths/src/index.ts) · [技能根目录](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/skill/skill-filesystem/src/index.ts#L252) |
| 发现与解析 | `apply` 注册 provider。`FileSystemSkillProvider.list` 按会话的工作目录组织扫描。`discoverRoot` 遍历直接子项，目录下找 `SKILL.md`。`parseSkillFile` 读取 YAML frontmatter、校验 `name` 和 `description`，加载时再调用 `get` 取技能正文。 | alpha 原生会话输入 `/` 后出现随包提供的 `dsh-doc`，其文件可在实际安装包中定位。自建技能的用户目录发现是后续验收。 [Provider 实现](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/skill/skill-filesystem/src/index.ts#L134) · [目录发现](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/skill/skill-filesystem/src/index.ts#L738) · [解析函数](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/skill/skill-filesystem/src/index.ts#L812) |
| 热更新 | `SkillWatchManager` 观察 Host 路径变化。provider 注册时获得的 `invalidate()` 更新技能目录缓存，`skills/change` 通知消费者重取各自目录。 | 源码支持热失效。新增和移除后首次出现或消失的时序需要运行测试。 [watcher](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/skill/skill-filesystem/src/index.ts#L294) · [技能注册表](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/docs/subsystems/skills.md) |

## 社区插件安装与发布方式

从招聘方给出的索引选择了 MIT 许可的 `1010n111/dsh-about`，固定于 `288df99ead04faded32a3107b2e67188b6d46b21`。它将可直接装载的 `lib/index.js` 和 `lib/client.js` 与 `cordis.patch.yml` 提交到仓库。manifest 没有安装构建脚本。本轮审核 CLI 实际入口后，在独立 profile 执行以下命令并得到正常退出。pnpm 报告了 peer dependency 警告。 [招聘方社区索引](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) · [社区包声明](https://github.com/1010n111/dsh-about/blob/288df99ead04faded32a3107b2e67188b6d46b21/package.json) · [组合补丁](https://github.com/1010n111/dsh-about/blob/288df99ead04faded32a3107b2e67188b6d46b21/cordis.patch.yml)

```bash
dsh plugin --profile web add github:1010n111/dsh-about#288df99ead04faded32a3107b2e67188b6d46b21 --ignore-scripts
```

插件浏览器入口 `apply` 注册 `settings.section`。Host 的 `apply` 注册版本和发布记录两个只读 HTTP 路由。两个版本的 WebUI 均成功打开「关于」页，Host 返回的版本分别为 `v0.2.2-rc.5` 和 `v0.2.3-alpha.3`。页面自身显示 `v0.0.5`，安装清单显示 `0.0.6`，这是示例的显示版本与包版本差异。该示例的更新日志会请求 GitHub，此流量属于第三方插件测试。项目自己的在线查询使用题面指定站点。 [Client 槽注册](https://github.com/1010n111/dsh-about/blob/288df99ead04faded32a3107b2e67188b6d46b21/lib/client.js#L466) · [Host 路由](https://github.com/1010n111/dsh-about/blob/288df99ead04faded32a3107b2e67188b6d46b21/lib/index.js#L153)

## Skills.sh 真实请求

Vercel 的 `find-skills` 引导用户调用 `npx skills find`。其 CLI `searchSkillsAPI` 请求 `/api/search`，`searchSkills` 在多词结果较少时回退到较短的查询组合。该 CLI 会把部分搜索错误折叠为空数组，项目需要单独处理网络失败与正常空结果。 [find-skills](https://www.skills.sh/vercel-labs/skills/find-skills) · [CLI 源码](https://github.com/vercel-labs/skills/blob/6de9f49a6025650df82d05dabae7a0a5c3f254ad/src/commands/find.ts#L66)

| 请求 | 实测结果 |
| --- | --- |
| `GET /api/search?q=testing` | 100 条结果。第一条 `id` 为 `anthropics/skills/webapp-testing`，`skillId` 和 `name` 为 `webapp-testing`，`source` 为 `anthropics/skills`，`installs` 为 `219379`。数字是本次快照。搜索接口该记录没有简介字段。 [真实搜索请求](https://www.skills.sh/api/search?q=testing) |
| `GET /anthropics/skills/webapp-testing` | 详情页可打开，HTML `meta[name=description]` 有简介，页面 URL 可由搜索结果的 `source` 与 `skillId` 构造。摘要可能截断。 [真实详情页](https://www.skills.sh/anthropics/skills/webapp-testing) |
| `GET /api/download/anthropics/skills/webapp-testing` | JSON 返回 `files` 和 `hash`，含 `SKILL.md` 等 6 个文件。`fetchSkillDownload` 证明这是 Skills CLI 使用的一条下载路径。此次只读取数据。 [真实快照](https://www.skills.sh/api/download/anthropics/skills/webapp-testing) · [CLI 下载源码](https://github.com/vercel-labs/skills/blob/6de9f49a6025650df82d05dabae7a0a5c3f254ad/src/sources/blob.ts#L518) |

Skills CLI 的完整安装链路也会查询 GitHub 元数据，并且部分仓库用独立下载端点。当前只验证了 Skills.sh 自带快照的一条路径。全量技能的快照覆盖率、快照与源仓库同步时效、`hash` 作为更新标识的实际结果均待验证。是否采用此路径以及如何表现缺失快照，需要在正式需求澄清与 Issue 中定案。 [CLI 快照实现](https://github.com/vercel-labs/skills/blob/6de9f49a6025650df82d05dabae7a0a5c3f254ad/src/sources/blob.ts)

## 指定开发流程

招聘方链接指向 `mattpocock/skills`。已用上游提供的 `codex plugin marketplace add mattpocock/skills` 与 `codex plugin add mattpocock-skills@mattpocock` 安装 `1.3.2`，对应提交 `fe3b143d813e0d9f0b22531e4e4c5f239745d643`。市场配置和缓存放在隔离的 Codex 环境。从项目目录调用本机 Codex App Server 的 `skills/list`，返回该插件的 27 项启用技能，无加载错误。结果包含 `mattpocock-skills:setup-matt-pocock-skills`、`mattpocock-skills:ask-matt` 和 `mattpocock-skills:triage`。 [安装说明](https://github.com/mattpocock/skills/blob/fe3b143d813e0d9f0b22531e4e4c5f239745d643/README.md#installation-30-second-setup)

`setup-matt-pocock-skills` 的 Explore 和 GitHub Issues 选项核对已开始。当前仓库无远端、提交或工程文件，GitHub Issues 选项来自任务书。上游要求先让 `gh repo view` 从本地项目解析到可访问的仓库，再确认五个 triage 标签与项目根配置文件，提交预览后写入。据此，公开发布授权是继续 setup 的前置条件。`ask-matt`、正式 Issue、项目分支和 PR 暂未执行。 [setup 实际流程](https://github.com/mattpocock/skills/blob/fe3b143d813e0d9f0b22531e4e4c5f239745d643/skills/engineering/setup-matt-pocock-skills/SKILL.md)

## 建仓与 setup 续记

用户明确授权公开后，已创建 [xuenioahh/dsh-skill-manager](https://github.com/xuenioahh/dsh-skill-manager)，并连接本地 origin。在项目目录执行 `gh repo view --json nameWithOwner,isPrivate,hasIssuesEnabled,url`，返回目标账号与仓库、`isPrivate=false`、`hasIssuesEnabled=true`。GitHub 初始标签包含 `wontfix`。setup 已进入标签和根配置文件选择，四份配置草案已在仓库外准备供用户核对。
