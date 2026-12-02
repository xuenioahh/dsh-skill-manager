# Skill Manager demo recording guide

Allow about five minutes. Open the GitHub README in a browser and prepare an empty local DSH home. The recommended example is `anthropics/skills/webapp-testing`. Keep your browser's address bar and the `dsh web` access URL out of the recording because the launch URL contains a token.

```sh
export DSH_HOME="$(mktemp -d)"
dsh plugin --profile web add github:xuenioahh/dsh-skill-manager
dsh web
```

| Time | 操作 | English narration |
| --- | --- | --- |
| 0:00–0:45 | 展示 GitHub README，执行安装命令。在账号菜单中打开 Settings → Skill Manager。 | This is Skill Manager for DeepSeek Harness. I install it from GitHub using the command in the README. The plugin adds its own section to the native Harness Settings. |
| 0:45–1:25 | 搜索 `testing`。停在 `anthropics/skills` 的 `webapp-testing`，展示五个字段。 | I search the live Skills.sh directory. This result includes the skill name, description, repository, install count and a link to its directory page. |
| 1:25–2:10 | 点 Install，展示来源和哈希。刷新 WebUI，在会话输入框按 `/`。 | I install the selected skill. The manager saves the downloaded files under the Harness skills directory and records their source and content hash. After refreshing the page, the skill appears in the native slash menu. |
| 2:10–3:10 | 打开 Installed Skills，点 Check for Updates。有真实新版本则展示确认，否则展示实际状态，并运行更新测试。 | The live check compares the installed content hash with the downloaded snapshot. Here I show the actual status. The automated update test supplies a changed snapshot so the replacement and failure paths can be verified on demand. |
| 3:10–4:00 | 先取消，再确认 Uninstall。刷新后重复打开原生斜杠菜单。 | I first cancel the uninstall and verify that the skill stays installed. Then I confirm the operation. The manager removes the selected skill. After refreshing, Harness no longer lists it in the native menu. |
| 4:00–5:00 | 运行构建、类型检查、测试。打开 Issues 与 PRs。 | These are the build, type check and automated test results. The suite covers installation, updates, uninstallation and the skills directory boundary. The linked GitHub issues and pull requests record the workflow, the tests and the human decisions. |

From a checkout run `npm ci`, `npm run build`, `npm run typecheck` and `npm test`. To show the update tests by themselves run `node --test --test-name-pattern='checks and updates|preserves a skill on download failure' test/store.test.js`. Introduce these as controlled tests.
