# ADR 0007 — Short action requests with complete draft disclosure

Date: 2026-11-11. Status: accepted product decision; implementation and acceptance are recorded separately in the [delivery ledger](../../../../planning/STATUS.md). Scope: Xiaoyi V3 compact presentation, optional proposal metadata and client approval eligibility. No new execution permission or decision endpoint.

Successor to [ADR 0006](0006-visible-batch-approval.md): replaces its requirement that the complete outgoing body be visible before directly approving a suitable simple message. The frozen batch scope, version checks, sequential execution, stop-on-failure and no-replay guarantees remain in force. Original and archived Celia behavior remain compatible.

## Context

A full draft makes a compact notification expensive to read, especially when the message is long or contains routine detail. The user wants to judge a concise action, such as “回复可以到家”, and open it only when they need the exact wording. Requiring expansion solely because the body is long defeats that product intent. Conversely, an incoming headline or a clipped draft does not identify what Allow authorizes.

## Decision

1. Separate the **matter title**, **action request** and **complete draft**. Source and title visibly identify the context and actual recipient. A source row may enable direct approval only when its channel and recipient match the executable action; otherwise open detail to verify the target. An accessibility-only recipient label is insufficient. The short request names the action and consequential conditions; the full versioned body remains in the existing directly editable detail with exact target, Allow/Cancel, required options, warnings and receipts. Ordinary informational notifications have no redundant request.
2. Add optional single-line `actionRequest` metadata, limited to 80 characters and stored/revised with its proposal version. It describes the model's proposed intent; it does not execute, confer authority, change action parameters, prove semantic accuracy or serve as a receipt. Never derive it by taking the first characters of the draft. Missing metadata on older proposals opens detail without inventing a summary.
3. Prefer 12–18 Chinese characters, targeting at most 20 full-width characters. The current notification row provides approximately 239 design px at 11 px type, and chat approximately 259 px at 12 px: both hold about 21 full-width characters. At 15 px large text, the notification line holds about 15–16. Allow two lines rather than reducing type or target size. Mixed scripts and font metrics require measured fit; the 80-character storage bound is not the display budget.
4. A single WeChat/email/Feishu message proposal with a known recipient and a valid, fully displayed short request may be approved by intent, even when its body is long. Missing/invalid/over-budget requests, unknown targets, multiple actions, any options, `needsReview`, local edits, insufficient context and all non-message actions require detail review first. Do not clip conditions, amounts or commitments to manufacture eligibility. Calendar changes and complex plans are reviewed in detail. Multiple actions and selected alternatives use “查看操作方案” instead of a proposal-level request for a different scope; local edits take precedence with “发送修改后的回复”.
5. A local body edit invalidates the model's previous request and compact approval eligibility. Show “发送修改后的回复” and open the user-modified body for review. Its expanded Allow submits the checked draft directly, without adding a second confirmation. The executed content is the actual versioned body plus exact atomic edits, never the request label. Request metadata must not mask a changed draft.
6. Apply the same presentation and eligibility to notification/lock groups, Now, conversation suggestions, overview source detail and in-place command feedback. Work/domain detail retains the complete draft. Now keeps one header Allow all; individual rows open detail. No duplicate per-row Allow appears in folded Now.
7. Direct Allow all requires the complete visible pending scope and every qualifying request to be displayed without truncation. Freeze IDs, versions, requests, options, exact edits and action fingerprints. Recheck scope, permissions and captured intent before each existing decision call. Changed request/version/body, new arrivals, failure, uncertainty or lost access stop the sequence and retain exact results. Never approve an undisplayed request, add a new arrival to an in-flight batch, replay automatically or imply rollback.

## Alternatives

- **Keep the full draft in every compact row:** exact wording is immediately visible, but routine prose dominates notifications and prevents a quick judgment.
- **Truncate the draft or use only the incoming title:** visually shorter but can conceal the operative promise, condition or target; it is not a valid action request.
- **Always open long-body messages before approval:** preserves the previous reading gate but makes body length, rather than decision complexity, determine user effort.
- **Approve any model-written request:** too broad. Metadata is unverified model output; eligibility still depends on the actual action structure, known target, review state and complete disclosure of the request.

## Consequences

Users can approve a clearly stated simple intent without reading every word of a long reply. This deliberately changes the review surface from verbatim wording to intent; the exact text remains inspectable and editable. Accurate request generation is therefore part of Agent quality, with mismatches treated as defects rather than hidden by UI summarization. The current structural gate cannot prove that every model request faithfully describes every body.

The existing `agent.proposals.decide` path still owns expected-version checks, allowed body edits, idempotency, execution and receipts. A request is not a new permission grant or a continuous delegation agreement. Old proposals remain readable; historical renderers retain their behavior. Partial batch completion is possible and must be stated honestly.

## Affected contracts

- [Design system](../../../design-system/MASTER.md): reading hierarchy, wording, width budget, disclosure and accessibility.
- [UI variants](../../api/ui-variants.md): shared compact eligibility, version identity, batch behavior and compatibility.
- [In-place commands](../../api/inline-command.md): request-linked proposal feedback without a second message lifecycle.
- [N2A service](../../api/n2a-service.md): proposal metadata, validation and unchanged decision execution.
- [ADR 0002](0002-source-linked-briefings.md): source-linked presentation stays separate from execution authority and receipts.

## Verification and open gates

Check long bodies with valid short requests, absent/invalid/over-budget requests, important qualifiers, unknown recipients, multiple actions, options, `needsReview`, local edits, changed versions and metadata, all shared surfaces, large text and narrow widths. Exercise batch scope changes, hidden/truncated requests, returned failures, unknown outcomes, duplicate clicks and read-only views separately from visual replay.

The public meeting/Luma references include pending proposals; the public Japan itinerary replay has no pending proposal stage and cannot establish new approval behavior. Label synthetic approval fixtures as such. Deterministic tests cannot establish accurate live-model request generation, live delivery, device ergonomics or longitudinal burden reduction. Those require separate evidence; acceptance of this ADR claims none of them.
