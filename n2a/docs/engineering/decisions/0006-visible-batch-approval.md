# ADR 0006 — Approval of the visible Now batch

Date: 2026-11-10. Status: accepted. Scope: Xiaoyi V3 presentation and its client-side sequencing; no new Runtime permission or batch endpoint.

**Successor (2026-11-11):** [ADR 0007](0007-action-request-approvals.md) replaces the exact-visible-body and long-draft prerequisite below for eligible simple messages with a fully displayed short action request. Versioned scope capture, sequential execution, failure stops and no-replay guarantees remain current. The original decision is preserved here as its historical basis.

## Context

The owner wants Now to summarize matters and offer one Allow all, while individual controls stay in expanded details and source notifications. The previous batch loop could include hidden proposals, bypass the compact Review gate, reread changed drafts during execution, and continue after a normally returned failed action.

## Decision

- Matter context and executable intent are separate lines. Source-bound current briefings, mail subjects, named calendar objects and matching current-notification excerpts provide context. Actual action parameters and edited bodies remain the authorization description. An updated event must not fall back to the old notification's time.
- Folded Now has a single header Allow all and no per-row Allow. Individual editing and approval remain one expansion away. Notifications, chat and in-place command feedback retain their individual actions.
- Direct folded approval requires the complete pending set to be visible and every action to satisfy the existing compact preview gate. Hidden items, long drafts, unresolved recipients, multi-action plans and unselected options first disclose details; that first click performs no mutation.
- Capture IDs, versions, selected options, exact edits and action fingerprints at the click. Before each request recheck the run, permission, pending scope and captured intent. Do not silently include new arrivals or newly edited content.
- Use existing sequential `agent.proposals.decide` calls with `expectedVersion`. Continue only after the authoritative state marks the item executed. On changed scope, failure, unknown outcome or lost access, stop and show completed count. Do not replay automatically or imply rollback. Preserve receipts and unsubmitted drafts.

## Alternatives

Keeping per-item buttons in folded Now duplicates source notification controls. Executing the entire live pending queue does not correspond to what the user reviewed. A new atomic Runtime batch API is unnecessary for this UI request and would require separate transaction semantics across external systems.

## Consequences and verification

A batch can partly succeed; the UI must state that it stopped. Complex plans require disclosure even though the ordinary two-short-message case is one click. The same renderer serves all task packages, but fixed replay coverage is not live-model acceptance.

Meaningful checks cover direct two-item execution, hidden/complex disclosure, version and edit changes, new arrivals, returned failures, unknown outcomes, duplicate clicks, source notification actions and read-only states. See the [UI version contract](../../api/ui-variants.md) and [dated evidence](../../../../planning/2026-11-10/此刻审批语义审查与修订.md). The existing source-linked-briefing boundary in [ADR 0002](0002-source-linked-briefings.md) still applies.
