# Native skill discovery feasibility

DSH 0.2.3-alpha.3 was running in an isolated Web profile. Its native slash menu showed the bundled `dsh-doc` skill. The local fixture was initially absent.

The probe consisted of one `$DSH_HOME/skills/noumena-discovery-probe/SKILL.md` file with YAML `name` and `description` fields. The slash menu showed the probe after reloading the browser page and opening the menu. The DSH process remained running.

After moving the fixture directory out of the skills root, reopening the menu in the current page still showed the probe. Reloading the browser and opening the menu again showed that the probe was gone and `dsh-doc` remained. The probe was never invoked.

The plugin should explain how to refresh native discovery after a management operation. The browser check establishes a working refresh sequence on this release. [Filesystem discovery](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/skill/skill-filesystem/src/index.ts#L252)
