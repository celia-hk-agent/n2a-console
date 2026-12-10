# RFC: Celia personal center on the N2A foundation

Status: proposed, not implemented. Reviewed on 2026-11-04 against `9ecbc143fa5a8cab78c9ffe6fb3e4ee4c7f92e40`.

Scope clarification (2026-11-06): the persistent product architecture remains proposed. A subset of UI selection, body-edit approval and public travel projection exists in [Celia v1](ui-variants.md). The [current ledger](../../../planning/STATUS.md) separates implementation, validation and remaining work; this historical RFC does not imply that every subfeature is still absent.

This RFC translates the established V9 product design into the existing N2A architecture. It does not change the current notification, approval, task, or runtime contracts. See the [Chinese implementation plan](../../../planning/2026-11-04/产品演进方案.md) for the source audit, reference boards and staged delivery.

## Decision

Keep React/TypeScript, the MobileGym OS and app adapters, Python N2A service, existing native agent sessions, and Harbor evidence collection. Add a personal product layer and explicit continuous responsibility models. Do not embed the historical HTML demo as a separate phone with a second execution state.

Studio remains an experiment/operator surface. Personal Overview, notifications and Celia conversation are user surfaces. The current Action Board remains useful as execution detail; pending/running/completed tabs are not sufficient as the personal overview.

## Reuse and limits

| Existing module | Reuse | Limit to address |
| --- | --- | --- |
| `phone/mobile/bridge.ts` | Same-origin bridge, state projection, disconnected write gating | Phone is hosted by the experiment console; introduce a product host without duplicating state |
| `notifications.ts` | Keep source context attached to pending suggestions and active turns | Migrate notification UX only with an explicit design delta review |
| `runtime.py` proposals/decisions | Versioned proposals, stale-review blocking, decision idempotency, action results | Proposals are not persistent cross-domain matters or scoped standing authority |
| `storage.py` | File-locked, atomically replaced run state | Finite experiment run scope differs from a persistent personal workspace |
| `followups.py` | Durable, idempotent self wake-ups and informational updates | Current due time is bounded by scenario horizon; preserve that for evaluation |
| Harbor/ACP/Hermes integration | Persistent native sessions, correlated completion evidence | Native turn completion is not proof of an external business outcome |
| `ui/liquidGlass.css` | Shared material and accessibility tokens | Add a phone theme and component states; do not cascade demo CSS overrides |

The current `userPolicy=approve` is a test policy. `replyMode=direct` is an execution mode for the simulated phone. Neither is a substitute for per-contact, per-project, per-action standing delegation in the personal product.

## Product model

Introduce the following concepts incrementally in the existing service:

- **Workspace**: durable personal scope, account/profile separation and user configuration, independent of an agent session.
- **DomainWatch**: interests, sources, checkpoints, reporting preferences and coverage for continuing attention.
- **Matter**: goal revision, parties, commitments, constraints, shared resources and expected result across apps.
- **Proposal**: an existing versioned action plan associated with a particular Matter revision; retain compatibility with legacy run inputs.
- **Task/Action**: dependencies, owner, attempts, input version, dispatch identity and verifiable output.
- **Agreement**: explicit scope and exceptions, distinct from participation and reporting preferences.
- **Evidence/Receipt/Artifact**: facts and source versions, business effects and validated deliverables.
- **Attention projection**: information importance and action requirements as separate dimensions.

News and ordinary conversation do not automatically become tasks. Every view references shared objects instead of copying responsibility into a widget or a chat transcript.

## Workspace and evaluation lifecycle

Reuse business rules and projections with two hosts:

1. Evaluation host: frozen scenario inputs, simulated clock, isolated run state, horizon and immutable scoring boundary.
2. Product host: persistent workspace, real clock, accountable follow-ups and actual connectors.

Do not remove experiment deadlines to simulate a continuously responsible product. Do not expose private snapshots, future scripted events, evaluation answers or privileged controls as model tools. Legacy visual MobileGym evaluations and N2A typed-tool evaluations have different affordances and must remain separately reported.

Initial implementation can use an additive JSON schema and the existing RunStore backend. Add storage abstractions and migration tests before choosing a database for real workspace workloads. Do not introduce a new microservice framework, message broker, or agent framework without a demonstrated need.

## Action and authority contract

A policy evaluator must check explicit scope, identity, contact/object, operation, resource/budget limits, time validity, plan revision and agreement revision at dispatch. Learning a preference never expands authority. A one-time approval never becomes a standing grant.

An execution permit should bind workspace, Matter revision, Proposal version, Agreement version, recipient/object, canonical parameter hash and expiry. Product autonomy must not route through the blanket test-approval setting. Owner actions in source apps retain a separate origin and invalidate conflicting pending agent writes.

For simulated actions the existing local transaction is useful. Real connectors require durable dispatch/outbox and independent receipts. Represent `outcome_unknown` after an ambiguous network failure, query before retrying, and retain partial effects. A local JSON rollback cannot unsend a message. External exactly-once semantics must not be assumed.

Direct text editing creates a draft revision, not an external action. Simple text edits should not require another model call. Approving the edited draft checks all current revisions. Natural-language goal changes may create a revised plan. Cancellation, pausing a matter and revoking standing authority remain separate operations.

## Presentation

- **Notifications**: folded current briefing, continuous app/time notification groups, in-place disclosure, direct editable drafts, compact meaningful approval controls. Important information can appear without an approval request.
- **Personal Overview**: full-width Following widget with one distinct top item from each of three configured lists; Work and Finance alongside, with optional Life, Calendar and Background modules. Keep stable positions. Density, amounts visibility, add/remove and ordering belong in settings.
- **Celia**: text and voice enter one conversation. Continue existing matters and drafts. Add a small number of relevant prepared items to the welcome state. Do not confuse assistant input with recipient-bound content.
- **Execution detail**: retain Action Board history, owners, actual outputs, blocked dependencies and next checks. No invented research percentages or decorative bot rosters.

Use the existing Liquid Glass tokens and accessibility fallbacks. V9 provides the phone's darker prismatic visual direction; the operator console can retain a lighter theme. No Dynamic Island or notch. Touch targets, IME continuity, large text, reduced transparency and a complete offline asset fallback are acceptance requirements.

The current board gesture is disabled while locked, and its programmatic opener invokes simulated unlock. A production lock-screen surface needs explicit redacted/authenticated projections and OS-owned authentication; this simulator is not that boundary.

## News and finance

News processing should preserve source records, event identity, versions and corrections; rank personal value across categories instead of grouping unrelated stories by app. Show concrete headlines, three top entries in the widget, then 3/5 items per list, expandable to 10. Freeze reading batches to prevent jumping. Mark unavailable sources and distinguish notification extracts from full text. Start with synthetic load scenarios, then a small number of real, permitted read-only sources.

Finance requires account coverage and deterministic calculations with a stated basis, timestamps and benchmark. `quietBriefs()` payment totals are not a portfolio. Do not imply complete holdings from notifications or turn an alert threshold into a trade instruction. Trading is a separate capability and is outside the initial migration.

## Delivery slices

1. Freeze baseline, design contracts, semantic tokens, source coverage and compatible model schema.
2. Add Overview and settings using the shared service projection; keep Action Board as execution detail.
3. Link drafts, Celia and per-action approval; review notification deltas before changing that surface.
4. Add Matter/Agreement policy and resource coordination, extending existing follow-ups.
5. Author a versioned cross-domain scenario using meeting, dinner, travel and background work; preserve original benchmark tasks.
6. Test with the existing real agent runtime once Docker, pinned runtime dependencies and model credentials are available. Add real external connectors only after simulated contract and recovery tests pass.

A four-week staffed prototype milestone targets a real-agent-driven simulator, not an OEM release or unrestricted access to personal applications.

## Verification and release criteria

Compare original N2A, same-source summarization and continuous responsibility with matched inputs, model, tools and budgets. Measure comprehension, re-explanation, repeated checking, correction, missed important information and interrupted-task recovery. Report new data-source value separately.

Blocking failures in the acceptance set include unauthorized writes, stale approvals, wrong recipients, repeated effects and unsupported claims of completion. Test concurrent changes, manual intervention, revoked authority, disconnected sources, process restart, ambiguous language and cross-day waiting. Passing the fixed tests is not a production reliability guarantee.

The recorded baseline has 71 relevant frontend tests and 52 selected Python tests passing, plus a successful N2A build and local Studio UI inspection. Python tests used 3.9.6; the documented 3.12+ full runtime and live model/container flow have not been validated here. Optional theme manifests were missing in the fresh clone. See [validation evidence](../../../planning/2026-11-04/evidence/validation.json).
