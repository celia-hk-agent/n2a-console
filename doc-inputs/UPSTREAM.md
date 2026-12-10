# Source provenance

N2A-Center was assembled from the current working source of the following projects. The imported snapshots include local changes; the commits below identify their base revisions, not a claim that the imported trees are identical to upstream.

| Component | Source | Base revision |
| --- | --- | --- |
| `n2a/` | [celia-hk-agent/mobilegym](https://github.com/celia-hk-agent/mobilegym), derived from [Purewhiter/mobilegym](https://github.com/Purewhiter/mobilegym) | `a8972901bea11eaac48e24491a802318ab82f565` |
| `harbor/` | [harbor-framework/harbor](https://github.com/harbor-framework/harbor) | `f527f8e447038fd242d08ecfa8aaa8029100da97` |
| External Hermes runtime | [NousResearch/hermes-agent](https://github.com/NousResearch/hermes-agent) | `ca069e12239a2c8d13887ac9f983557d00bdcfd2` |

## N2A additions

The MobileGym-derived directory contains Studio, the N2A state and scenario service, task packages, evaluators, approval handling, ordinary assistant replies, phone-state projection, visual user input, native Hermes tools, and the Harbor export/launch integration. MobileGym app and OS attribution remains intact; the directory name is `n2a` to reflect the platform's broader role.

The Harbor snapshot adds task-level interaction drivers, the N2A multi-event execution lifecycle, private environment transfer, and persistent native Hermes interaction in its built-in adapter. Codex and Claude Code also reuse their built-in Harbor adapters with a resident ACP session and shared N2A MCP tools. OpenClaw uses the official Gateway and ACP server with a lifecycle observer that records native completion and context evidence. Select `--agent hermes`, `--agent codex`, `--agent claude-code`, or `--agent openclaw`; no N2A-specific Agent subclass is used.

Hermes source is not vendored or modified. Installation fetches the fixed official revision listed above into a Git-ignored directory. When upgrading it, rebuild the runtime image and revalidate the native session protocol, plugin hooks, completion evidence, and example scenario.

OpenClaw is installed from the official npm package, pinned to `2026.10.5`, with Node 24. Its source is not vendored or patched.

## Syncing Harbor with upstream

`harbor/` is tracked as a Git subtree of upstream Harbor. Commit `2f484be9` records the base revision above as the parent of `harbor/`, so upstream changes merge as a regular three-way merge against the N2A modifications.

One-time remote setup in a fresh clone:

```bash
git remote add harbor-upstream https://github.com/harbor-framework/harbor.git
```

To pull upstream changes:

```bash
git fetch harbor-upstream
git subtree pull --prefix=harbor harbor-upstream main
```

Resolve conflicts (most likely in `src/harbor/agents/installed/hermes.py` and `CHANGELOG.md`), run the Harbor unit tests and the example scenario, then update the Harbor base revision in the table above to the merged upstream commit.

Do not pass `--squash`: the subtree is tracked with full upstream history, and mixing squashed and unsquashed pulls breaks merge-base detection. To review the N2A delta against the current base, run `git diff <base-revision> HEAD:harbor`.

## Preserved licensing

Component licenses and notices are retained in their original directories, including separately licensed data and embedded third-party packages. Refer to the individual `LICENSE`, `LICENSE-DATA`, `NOTICE`, and disclaimer files rather than treating this collection as a newly relicensed project.

## Packaging

The initial N2A-Center commit records a complete source snapshot. Credential-shaped values in inherited adapter documentation are replaced with placeholders. Prior Git history of the MobileGym-derived component is not included; upstream Harbor history is retained through the subtree described above. Virtual environments, installed frontend packages, model credentials, large companion media downloads, local experiment exports, and results are excluded. The original local working repositories are separate from this publication checkout.
