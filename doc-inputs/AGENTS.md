# N2A-Center engineering continuity

This repository is a long-term project. Before changing code, read the [project index](planning/README.md), [current delivery status](planning/STATUS.md), and the applicable component instructions (including `n2a/AGENTS.md`). Follow the [engineering maintenance contract](n2a/docs/engineering/maintenance.md).

- Preserve existing work and historical designs. Inspect Git status before editing. Use isolated branches/checkouts for concurrent source changes; a UI selector is not source isolation.
- Distinguish implemented behavior, verified results, proposed capabilities and historical evidence. A local checkpoint is not a release. Never convert a partial score, deterministic replay or model statement into an end-to-end success claim.
- Update the canonical contract affected by a change in the same change. Runtime/Agent/deployment changes also update `n2a/infra/content/harbor.md` and the related English API reference. Do not copy contracts into dated journals.
- Keep `planning/STATUS.md` current with before/after behavior, remaining work and evidence links. Date-specific records retain their historical context. Significant boundary/authority/state decisions use an ADR with explicit status.
- Keep UI, task inputs/evaluators, Agent policy and execution authority separately reviewable. Preserve compatibility, receipts, version checks and no-replay behavior.
- Keep credentials, raw runs and generated builds out of Git. Evidence promoted for sharing must be reviewed/redacted; ignored local files are not durable shared evidence. Do not create build/backup directories in source scan paths.
- Run `python3 scripts/check_engineering_docs.py` for documentation changes; use `--require-tracked` after staging. This checks registry and local links, not factual correctness or runtime acceptance. Run relevant behavioral checks for code changes.
- Preserve prior source/build identifiers and a rollback path before deployment. Do not restart someone else's run or update a frozen experiment in place. Do not push or publish merely because a local checkpoint was requested.

- Current optional UI integration uses lazy, scoped presentation. Preserve unified calendars, official DeepSeek routing and native rollback; upstream main is not a replacement for those local contracts.
