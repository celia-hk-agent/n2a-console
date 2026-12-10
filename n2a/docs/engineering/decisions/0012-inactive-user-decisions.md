# ADR 0015: Inactive users and redundant scripted proposal decisions

Date: 2026-11-19. Status: accepted. Owners: Runtime / Studio.

## Context

The existing manual policy also executes scripted decisions. It cannot simulate leaving proposals unhandled, and a scripted decision following a real manual choice generates misleading `not_found` feedback.

## Decision

Add opt-in `userPolicy: inactive` across Studio, standalone Runtime and Harbor export. Skip scripted proposal decisions without creating an Agent turn or phone notification. Preserve pending proposals, event advancement, deadlines and existing manual authority. Other scripted inputs remain unchanged; this is a proposal-decision policy rather than a filter for all simulated user activity.

Record decision provenance (`manual`, `scenario`, `policy`) on newly decided proposals. When a script target has no pending candidate and matches a manually decided proposal, skip that event. Preserve the actual decision, including failed action results; never replay it. Pending candidates keep existing matching/version rules, and genuinely missing or ambiguous targets keep their diagnostics.

A skipped event retains audit, checkpoint and evaluation handling with `outcome: skipped` and a reason; delivery satisfies dependencies. Follow-up on 2026-11-19: a Next request consumes consecutive skipped decisions and then delivers the next real event or returns an existing waiting gate, with ordered `skippedEvents` receipts. Ignore only the delays introduced by the skipped events themselves. Approval alone does not advance the script. Studio may continue known skip/delay responses for older runtimes within the same click; cancellation and unknown-delivery boundaries remain intact. Manual feedback still follows `execution.decisionFeedback`. The inactive policy does not grant or remove Agent execution permissions or force final task success.

## Alternatives and consequences

- Change `manual` to ignore scripts: rejected because it breaks existing task playback.
- Keep sending `not_found` after manual decisions: rejected because it creates a redundant, misleading Agent input.
- Extend every run indefinitely: outside this request; existing completion and timeout rules apply.

New experiments record their chosen policy and implementation hashes. Historical scores and frozen runs retain their original semantics. The optional provenance field needs no migration; older records without it cannot establish a manual origin for this shortcut. Rolling source back restores the previous policies for new exports; frozen runs are not modified.

## Verification

Deterministic event tests cover approval/rejection conflicts, failed manual execution without retry, dependency advancement, inactive accumulation, silent/missing targets, live policy switching and explicit manual feedback. Studio/export tests cover saved policy and service arguments. Actual commands, results and limits are in the [change record](../../../../planning/2026-11-19/控制台默认模型与用户决定模式.md).
