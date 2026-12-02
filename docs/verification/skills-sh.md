# Skills.sh feasibility

On December 2, 2026, we reviewed the captured live response from a request for `testing`. This query returned 100 results. The first result was `anthropics/skills/webapp-testing`, with `name` and `skillId` both set to `webapp-testing`, `source` set to `anthropics/skills`, and `installs` set to 219379 at capture time. The search result contains no description. [Search API](https://www.skills.sh/api/search?q=testing)

The detail URL was constructed from `source` and `skillId`. The detail HTML supplied a summary in `meta[name=description]`. The snapshot response for the same skill contained six files, including `SKILL.md`, and a content hash. [Directory detail](https://www.skills.sh/anthropics/skills/webapp-testing) · [Snapshot](https://www.skills.sh/api/download/anthropics/skills/webapp-testing)

The Vercel CLI reads the same search path and uses the download endpoint in its snapshot resolver. Snapshot coverage and synchronization latency remain open. [CLI search](https://github.com/vercel-labs/skills/blob/6de9f49a6025650df82d05dabae7a0a5c3f254ad/src/commands/find.ts#L66) · [CLI download](https://github.com/vercel-labs/skills/blob/6de9f49a6025650df82d05dabae7a0a5c3f254ad/src/sources/blob.ts#L518)
