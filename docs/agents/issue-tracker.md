# GitHub Issues

Track specifications, tasks, acceptance criteria and decisions in xuenioahh/dsh-skill-manager using the GitHub CLI. Verify the target with `gh repo view --json nameWithOwner` before creating issues.

Use `gh issue create --title TITLE --body-file FILE` for an issue and `gh issue view NUMBER` to read it. Link each feature PR to its issue. Record actual tests, AI assistance and human decisions in the PR.

Use native sub-issues and blocking links when available. With older gh versions use the GitHub REST endpoints for sub-issues and dependencies. If the tracker cannot represent an edge, record it as “Part of #N” or “Blocked by #N” in the issue body.

PRs as a request surface: no.
