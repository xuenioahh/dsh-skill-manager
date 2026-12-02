# DSH Skill Manager

Install from GitHub, then start DeepSeek Harness.

```sh
dsh plugin --profile web add github:xuenioahh/dsh-skill-manager
dsh web
```

Verified on DeepSeek Harness `0.2.3-alpha.3` with Node.js `24.23.0`. Skill management requires Linux with `renameat2`, an ordinary local filesystem that supports atomic directory renames, and Python 3.11 or newer on `PATH`. The web profile owner can use Skill Manager without a model API key.

## Demo and evidence

- [Watch or download the 4:25 demo](https://github.com/xuenioahh/dsh-skill-manager/releases/download/v0.0.1/DSH-Skill-Manager-Final.mp4) · [Release](https://github.com/xuenioahh/dsh-skill-manager/releases/tag/v0.0.1)
- [Timestamped English transcript](docs/verification/demo-transcript.md) · [Recording guide](docs/verification/demo-guide.md)
- [Acceptance matrix](docs/verification/delivery.md) · [Phase 0 investigation (Chinese)](docs/verification/phase-0.zh.md) · [Interview notes (Chinese)](docs/interview-notes.zh.md)

The video shows a clean GitHub install and the real DSH workflow with `anthropics/skills/webapp-testing`. The live check returned **Up to date**. The changed revision in the update chapter is a labeled local fixture. The final clean checkout passed the build, type check and **19 tests**.

## Use

1. Open the account menu and select **Settings → Skill Manager**.
2. In **Discover Skills**, search for `testing`. The results include the title, description, repository, install count and Skills.sh link. Choose **Install** on `anthropics/skills/webapp-testing`.
3. Reload the WebUI and open a session's slash menu to see the newly installed skill. **Installed Skills** retains the source and content hash across a DSH restart.
4. Select **Check for Updates**. When a newer snapshot is available, choose **Update** and confirm. If the source has disappeared or cannot be reached, the status indicates that separately.
5. Choose **Uninstall**, confirm, and reload the WebUI to refresh the native menu. Choose **Overwrite** on a managed search result to reinstall it after confirming.

## Architecture and storage

The GitHub package adds a native Settings section through the DSH `settings.section` slot. The browser calls same-origin owner routes. Search, description and download requests go to `www.skills.sh`. The manager computes SHA-256 over sorted snapshot paths and contents, which lets it compare snapshots independently of ordering and upstream hash changes.

Skills are installed beneath `$DSH_HOME/skills` or `~/.dsh/skills`. The hidden `.dsh-skill-manager` subdirectory contains the registry, transaction journal and temporary files. The storage helper uses directory descriptors, refuses symlinks and unmanaged collisions, locks concurrent mutations, and stages a checked snapshot before an atomic rename. A persisted journal reconciles a rename if a transaction is interrupted. Downloaded skill files are stored as data during install.

The tested filesystem boundary covers invalid IDs and paths, linked targets, unmanaged siblings and concurrent plugin requests. A process with the same OS credentials and write access to the plugin or its root is outside that isolation boundary. Keep the configured root free of symlink path components. A skill without a valid Skills.sh download snapshot cannot be installed through the manager.

## Development

```sh
npm ci
npm run build
npm run typecheck
npm test
```

The build validates the JavaScript that DSH loads directly. The type check covers the JavaScript modules and the declaration used for the DSH client loader. The tests use disposable roots and controlled directory responses. See the [verification record](docs/verification/delivery.md) for live DSH checks and [demo guide](docs/verification/demo-guide.md) for the 3–6 minute recording walkthrough.

## Development history

Repository setup came first. Commit [`910cd24`](https://github.com/xuenioahh/dsh-skill-manager/commit/910cd24) records the Matt Pocock Skills configuration from `setup-matt-pocock-skills`, including GitHub Issues and triage labels. Codex then applied the `ask-matt` multi-session workflow to the original brief. The project specification and linked tickets record the acceptance criteria and dependencies. [Agent configuration](AGENTS.md) · [Specification and completion summary](https://github.com/xuenioahh/dsh-skill-manager/issues/1)

| Stage | Issue and PR | Branch | Evidence that moved the project forward |
| --- | --- | --- | --- |
| Prove native Settings integration | [#2](https://github.com/xuenioahh/dsh-skill-manager/issues/2) · [PR #11](https://github.com/xuenioahh/dsh-skill-manager/pull/11) | `prototype/settings-section` | Installed a minimal GitHub bundle and opened its Hello World section inside DSH Settings. |
| Verify live search and snapshot data | [#3](https://github.com/xuenioahh/dsh-skill-manager/issues/3) · [PR #12](https://github.com/xuenioahh/dsh-skill-manager/pull/12) | `docs/search-feasibility` | Traced the five display fields to the live search and detail responses, then confirmed that a download snapshot contains a real `SKILL.md`. |
| Confirm DSH discovery | [#4](https://github.com/xuenioahh/dsh-skill-manager/issues/4) · [PR #13](https://github.com/xuenioahh/dsh-skill-manager/pull/13) | `docs/discovery-feasibility` | Added and removed a probe in an isolated skill root. Reloading the WebUI refreshed the native slash menu. |
| Ship live search | [#5](https://github.com/xuenioahh/dsh-skill-manager/issues/5) · [PR #14](https://github.com/xuenioahh/dsh-skill-manager/pull/14) | `feat/skills-search` | Routed Skills.sh requests through the DSH Host and verified live results, loading, empty results, retry and stale request cancellation. |
| Install and keep local records | [#6](https://github.com/xuenioahh/dsh-skill-manager/issues/6) · [PR #15](https://github.com/xuenioahh/dsh-skill-manager/pull/15) | `feat/managed-skill-installation` | Installed a live skill, saw it in DSH, checked source and hash after restarting, and cancelled a duplicate overwrite. |
| Check and apply updates | [#7](https://github.com/xuenioahh/dsh-skill-manager/issues/7) · [PR #16](https://github.com/xuenioahh/dsh-skill-manager/pull/16) | `feat/managed-skill-updates` | Compared snapshot contents and required both the observed local and remote hashes when applying an update. Tested download and staging errors with disposable fixtures. |
| Uninstall with confirmation | [#8](https://github.com/xuenioahh/dsh-skill-manager/issues/8) · [PR #17](https://github.com/xuenioahh/dsh-skill-manager/pull/17) | `feat/managed-skill-uninstall` | Cancelled, then confirmed removal in DSH. The target vanished from native discovery and an unmanaged sentinel remained intact. |
| Test filesystem safety | [#9](https://github.com/xuenioahh/dsh-skill-manager/issues/9) · [PR #18](https://github.com/xuenioahh/dsh-skill-manager/pull/18) | `test/skill-storage-safety` | Tested traversal, symlinks, concurrent requests and transaction recovery. Build, type check and all 19 tests passed. |
| Verify clean delivery | [#10](https://github.com/xuenioahh/dsh-skill-manager/issues/10) · [PR #19](https://github.com/xuenioahh/dsh-skill-manager/pull/19) | `docs/final-delivery` | Followed the README from a fresh DSH profile and checked the full lifecycle. The acceptance matrix links each requirement to its implementation and evidence. |

The project owner authorized the public GitHub workflow, required real DSH feasibility checks before business features, and approved owner-only skill mutations, confinement to the DSH skills root, refusal of unmanaged collisions and confirmation before replacement or removal. Codex assisted with implementation and verification. Each PR lists the AI tools and models used, the commands actually run, and the human decisions it can substantiate. [PR history](https://github.com/xuenioahh/dsh-skill-manager/pulls?q=is%3Apr+is%3Amerged)
