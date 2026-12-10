# ADR 0011: Follow-up registration and run lifetime

Date: 2026-11-13. Status: accepted. Owners: Runtime / Agent.

## Context

The schedule tool rejected any date beyond the last authored event. A next-morning check therefore failed when the notification stream ended tonight. The owner explicitly accepts saved follow-ups that will not execute after this experiment ends and wants correct behavior during the authored lifecycle. This replaces the earlier recommendation to defer relaxation until a continuous runtime exists.

## Decision

Remove the scenario-end admission ceiling. Accept any parseable, timezone-aware future simulated instant. Preserve requested times and existing key idempotency, cancellation, per-run count and authority checks. Registration records an intent; `scheduled` does not prove delivery, success of the eventual work, or permanent background service.

Do not extend scenario execution, real-time budgets, simulated-clock advancement or completion checks. Existing scheduler behavior governs in-lifecycle work; future registrations can remain scheduled after completion. The Agent protocol and catalog disclose this limit. Frozen runs keep their original implementation; new exports load the updated service and prompt.

## Alternatives and consequences

- Retain the scenario-end ceiling: rejected by the owner for this demonstration workflow.
- Move a follow-up into the scenario automatically: rejected because it changes the intended follow-up time.
- Add continuous execution now: unnecessary for the requested lifecycle.

Tool admission changes, so historical failure counts cannot be compared without noting the rule change. Task inputs, evaluators, permissions and business execution remain unchanged. Rolling source back restores the old admission rule for new experiments; saved follow-ups remain ordinary stored rows and need no migration.

## Verification

Follow-up tests cover far-future persistence/restart/idempotency/cancellation, normal in-scenario delivery, no premature delivery or lifecycle extension, completion with a future registration, and existing timezone/past-time validation. See the [implementation record](../../../../planning/2026-11-13/跟进登记放开剧本时间上限.md) for actual commands and evidence; deterministic tests do not establish post-run delivery or live-model reliability.
