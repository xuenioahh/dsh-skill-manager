# DSH Skill Manager · DSH 技能管理插件

Search Skills.sh and install, update, or remove skills from DeepSeek Harness WebUI Settings.

在 DeepSeek Harness 的 WebUI 设置中搜索 Skills.sh，安装、更新和卸载本机技能。

**Why I started with skill discovery · 为什么先验证技能发现**

I set the acceptance check before building the manager. Once installed, the skill had to appear in DSH’s own slash menu. The same check is shown in the demo.

我先定了一个验收标准。安装后，要在 DSH 自己的斜杠菜单里找到这个技能。先验证这一点，再做搜索和管理。最终演示也走了这一步。[Discovery check · 技能发现验证](https://github.com/xuenioahh/dsh-skill-manager/pull/13)

## Installation · 安装

```sh
dsh plugin --profile web add github:xuenioahh/dsh-skill-manager
dsh web
```

Open **Settings → Skill Manager**. 安装后打开 **设置 → Skill Manager**。

Tested with DSH `0.2.3-alpha.3` and Node.js `24.23.0`. The storage helper requires Linux, Python 3.11 or newer, and a local filesystem that supports `renameat2`.

## Features

- Search Skills.sh by keyword. Results show the name, description, source, install count and Skills.sh link.
- Install a selected skill and reload WebUI to see it in the native slash menu. The managed skills list persists across restarts.
- Check for updates, apply an available update and uninstall managed skills. Overwrite, update and uninstall require confirmation.
- Show loading and empty results, report network and source failures, and preserve the installed version if an update fails.

## Technical Implementation

The bundle registers a `settings.section` in DSH WebUI. The browser calls authenticated Host routes, and the Host fetches search results, descriptions and skill snapshots from `www.skills.sh`.

The Host installs validated snapshots under `$DSH_HOME/skills`, or `~/.dsh/skills` by default. DSH discovers the installed `SKILL.md` through its native filesystem provider. The registry stores each skill's source and SHA-256 of its sorted file paths and contents. Checks compare that hash with a fresh snapshot. Updates verify both the local and remote revisions before replacing the files.

The storage helper uses directory descriptors to keep writes, staging and metadata inside the skills root. It rejects unsafe paths, symlinks and unmanaged collisions. A lock serializes mutations, and a journal records the staged changes for recovery after interruption.

## Development and Testing

```sh
npm ci
npm run build
npm run typecheck
npm test
```

Build and type checking passed. All 19 automated tests passed, covering installation, updates, uninstall, failure handling and path safety. The full workflow also ran in a clean DSH profile installed from GitHub. [Verification results](https://github.com/xuenioahh/dsh-skill-manager/issues/1#issuecomment-7349222788)

## Development History

I used Matt Pocock Skills to configure GitHub Issues before implementation, then followed the `ask-matt` workflow to turn the brief into linked tasks. I set the implementation order and approved the filesystem boundary and confirmation rules. Codex assisted with implementation and verification. Each feature PR names the AI tools and models used, the tests run and the human decisions. [Setup commit](https://github.com/xuenioahh/dsh-skill-manager/commit/910cd24) · [Specification](https://github.com/xuenioahh/dsh-skill-manager/issues/1)

| Work | Issues | Branch PRs |
| --- | --- | --- |
| Verify native Settings, live Skills.sh data and DSH discovery | [#2](https://github.com/xuenioahh/dsh-skill-manager/issues/2), [#3](https://github.com/xuenioahh/dsh-skill-manager/issues/3), [#4](https://github.com/xuenioahh/dsh-skill-manager/issues/4) | [Settings](https://github.com/xuenioahh/dsh-skill-manager/pull/11), [Skills.sh](https://github.com/xuenioahh/dsh-skill-manager/pull/12), [Discovery](https://github.com/xuenioahh/dsh-skill-manager/pull/13) |
| Build search and skill management | [#5](https://github.com/xuenioahh/dsh-skill-manager/issues/5), [#6](https://github.com/xuenioahh/dsh-skill-manager/issues/6), [#7](https://github.com/xuenioahh/dsh-skill-manager/issues/7), [#8](https://github.com/xuenioahh/dsh-skill-manager/issues/8) | [Search](https://github.com/xuenioahh/dsh-skill-manager/pull/14), [Install](https://github.com/xuenioahh/dsh-skill-manager/pull/15), [Update](https://github.com/xuenioahh/dsh-skill-manager/pull/16), [Uninstall](https://github.com/xuenioahh/dsh-skill-manager/pull/17) |
| Test safety and verify delivery | [#9](https://github.com/xuenioahh/dsh-skill-manager/issues/9), [#10](https://github.com/xuenioahh/dsh-skill-manager/issues/10) | [Filesystem tests](https://github.com/xuenioahh/dsh-skill-manager/pull/18), [Clean-profile verification](https://github.com/xuenioahh/dsh-skill-manager/pull/19) |

## Demo

The 4:25 video shows a clean GitHub install, live search, skill installation and discovery, update checking, uninstall and the test results. The update walkthrough uses a labeled fixture because the live skill was already up to date. [Download the MP4](https://github.com/xuenioahh/dsh-skill-manager/releases/download/v0.0.1/DSH-Skill-Manager-Final.mp4)
