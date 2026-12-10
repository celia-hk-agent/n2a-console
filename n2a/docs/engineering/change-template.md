# Change record template

Copy into a dated planning record or a PR; remove inapplicable fields. This is a template, not implementation evidence.

- **Problem / intended behavior:**
- **Baseline commit; branch; dirty work preserved:**
- **Before → after; reason:**
- **Scope and files:** UI / OS / Runtime / Agent / Infra / task-evaluator / docs.
- **Contract and ADR links; compatibility/migration:**
- **Owner and reviewer:** actual people assigned in the review, not invented by the template.
- **Validation:** command/scenario, tested revision, environment, result, limitations, evidence location/hash. Separate deterministic, live-model and device evidence.
- **Deployment/rollback:** version/build/image identity, restore procedure, state compatibility, effects that cannot be undone.
- **Remaining work:** issue/status ID, next acceptance gate.
- **Documentation:** canonical files updated; historical record preserved; registry/check result.
- **Delivery:** local commit / remote commit / merged / deployed, each with its actual state.

Never place credentials or full sensitive logs in a change record. Link a reviewed artifact. A test not rerun is marked historical; a missing result stays pending.
