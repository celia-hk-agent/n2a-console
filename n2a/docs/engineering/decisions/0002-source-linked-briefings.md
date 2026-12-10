# ADR 0002: Quiet, source-linked briefings alongside executable proposals

Date: 2026-11-06. Status: accepted. Owners: Runtime / Agent / UI.

## Context

Celia v1 used a model response's first line as an overview summary. It could repeat an obsolete approval request, omit the next step, or imply completion without business evidence. Luma needs coherent work/life assessments without turning every observation into an approval.

## Decision

Add an optional `briefings` collection to existing run state. `agent.briefings.upsert` updates a stable subject key using `expectedVersion`, real public source references and a bounded validity time. `list` and operator snapshots derive a stale flag when a referenced object's relevant content changes or expires. Old runs without this collection remain readable.

A briefing is explicitly an **Agent interpretation**, not verified fact or an executable plan. It has no action field, makes no notification, does not schedule a wake-up, and does not authorize anything. `followupId`, when supplied, must identify an actual scheduled follow-up. Proposal versions and actual `actionResults` remain the execution contract. There is no prose-to-action parser.

UI variants share the existing Runtime and bridge. SystemShell accepts optional notification and lock renderer slots; default OS rendering remains unchanged. Variant code cannot decide permissions. Source navigation is navigation, not evidence of a manual reply.

## Alternatives

- Parse model prose into approval buttons: rejected; unclear target, version and authority.
- Duplicate runtime state inside UI cards: rejected; introduces contradictory results and replay hazards.
- Implement the entire future Workspace/Matter/Agreement system now: deferred. Briefing keys are presentation subjects, not a durable multi-agent resource coordinator or permission model.

## Consequences and limits

Source existence and freshness are mechanically checked; semantic correctness of a conclusion is not. New independent events do not automatically invalidate every related subject; the Agent must revise it. Missing sources and expired content stay visible as stale, never green success. The UI needs provenance and separate receipts.

Briefings are capped at 48 subjects/run and eight sources/subject. Same-content retries at the current or immediately preceding version are idempotent. Business effects are untouched. New snapshots are backward-compatible with renderers that ignore this field. Frozen runs keep their frozen runtime and prompts; no in-place migration or replay occurs.

## Verification

`test_n2a_briefings.py` covers versions, idempotency, source changes, expiry, invalid IDs, inactive follow-ups and side-effect isolation. `test_n2a_luma_day.py` exercises real simulated state transitions and an incorrect-time counterexample. This does not prove live model reasoning, native SystemUI integration or a production permission boundary.

## Additive provenance metadata (2026-11-13)

Runtime responses now carry copyable `sourceRef` pairs for the existing supported source kinds. References stay out of persisted source rows and fingerprint inputs. Messages without an unambiguous notification association do not acquire invented sources; outgoing effects remain grounded in proposal action receipts. This adds no source kind, authority, retry or evaluation-boundary change. See the current [service contract](../../api/n2a-service.md).
