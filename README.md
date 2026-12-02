# DSH Skill Manager

Install from GitHub, then start DeepSeek Harness.

```sh
dsh plugin --profile web add github:xuenioahh/dsh-skill-manager
dsh web
```

Verified on DeepSeek Harness `0.2.3-alpha.3` with Node.js `24.23.0`. Skill management requires Linux with `renameat2`, an ordinary local filesystem that supports atomic directory renames, and Python 3.11 or newer on `PATH`. The web profile owner can use Skill Manager without a model API key.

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

The project uses Matt Pocock Skills with GitHub Issues. Issues track acceptance criteria and dependencies. PRs record what was tested, the AI assistance used, and the user's actual decisions. [Specification and linked issues](https://github.com/xuenioahh/dsh-skill-manager/issues/1) · [Pull requests](https://github.com/xuenioahh/dsh-skill-manager/pulls?q=is%3Apr+is%3Amerged)
