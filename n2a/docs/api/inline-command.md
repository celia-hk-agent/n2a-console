# In-place Xiaoyi commands

Status: local implementation candidate; command protocol v1, desktop extension reviewed 2026-11-11. The UI revision is recorded in the [UI registry](../../phone/ui/registry.json); real-model and microphone/device acceptance remain separate. Normative UX is in the [design system](../../design-system/MASTER.md); the product rationale and scenarios are in the [Chinese design record](../../../planning/2026-11-07/原地小艺交互与上下文架构.md).

## Interaction

The lock-style screen, notification centre and overview share an in-place composer. Tap lifts the existing glass capsule with the keyboard and changes its label into an editable field, preserving the icon, material, width and radius. There is no replacement panel, redundant title or input underline. The trailing microphone becomes Send when text is present. System keyboard dismissal/back keeps the draft. It never unlocks or opens the full conversation. Long press (400 ms) starts supported browser speech recognition; release waits for a final transcript and sends once; slide upwards 52 CSS px cancels irrevocably for that gesture. A quick tap never requests recording. Pointer cancel, lost capture, blur/visibility changes, unmount, denial, no final transcript and timeout never send. Browser recognition may process audio through its vendor service; this adapter is not ROM on-device STT. The full conversation retains its separate entry.

Input capability remains `canSubmitMessage` plus `uiCapabilities.interactionContext === 1`. A reference replay allows local typing for layout review but explicitly disables submission and recording. No simulated transcript or model response is presented as live execution. The system keyboard and permission hosts sit outside the locked App `inert` subtree; other App surfaces stay inert. The simulator lock-style screen is not a real authentication boundary.

The entire empty input capsule is a hold target, including its padding, placeholder and an opened but empty text field; users do not need to aim at a microphone icon. Desktop, overview, lock/notification and full Xiaoyi conversation use the same gesture. A 400 ms hold enters voice without opening the keyboard; a quick tap positions the text cursor, and sliding up cancels. Existing text keeps native selection/editing and is never replaced by voice. Full-conversation transcription uses the existing submission and exact-receipt path; scripted simulator-user input is unchanged.

Read-only replay previews the hold/cancel feedback with an explicit “Interaction preview · no recording or sending” label. It never constructs a recognizer, requests microphone access, fabricates transcription or issues a business request. Only an interactive run invokes browser STT; unavailable recognition and denied permission receive an inline explanation. Gesture feedback does not grant execution authority.

## Request context v1

```json
{"requestId":"unique-client-id","content":"Leave dinner unchanged; move the Atlas meeting half an hour later.","context":{"source":"assistant","interaction":{"version":1,"surface":"notification_center","modality":"text","visibleNotificationIds":["notification-id"],"focusNotificationId":null,"replyToTurnId":"prior-user-message-turn"}}}
```

`interaction` is optional for legacy clients. Surfaces: `lock_screen`, `notification_center`, `overview`; modalities: `text`, `voice_transcription`. Visible IDs are unique, at most 12, from the current run. Optional focused ID must exist. Null means no focus. A clicked notification supplies a visible, removable context chip; it is a client observation, **not an instruction to target or approve that notification**. Existing `source=notification` proposal/version semantics are unchanged. The new global dock uses `source=assistant` and does not dismiss or mark a proposal `needsReview` just because it was visible.

The service rejects unknown fields, invalid versions and foreign/missing references. It captures notification objects, simulated time and optional parent input/turn result in the same transaction. Only IDs are accepted from the client, not arbitrary source objects. `replyToTurnId` must reference a user-message turn in the same run; it creates a new queued turn with a parent link, never reopens an earlier turn. No automatic cancellation or preemption of the parent is implied. A repeat request ID with identical content and request context returns the original receipt and captured context, even if the parent changes later. A different context conflicts.

`content` is the owner instruction; captured external data and UI observations remain untrusted context. The Agent reads global tools as needed and should proceed when the intended target and necessary conditions are clear. Query available records before asking. Ask only when a consequential ambiguity remains after that check; candidate objects must exist in actual records. Never invent alternatives merely to demonstrate clarification. It must preserve negation, constraints, current proposal versions and actual execution receipts. This prompt policy is not evidence of reliable semantic understanding. The simulator has only task-provided data, not every personal App.

## Reply and presentation lifecycle

New Agents use their ordinary final reply, stored as `turn.finalResponse`, for visible conversation. `agent.interaction.respond` is excluded from Hermes native tools, the shared Codex/Claude Code/OpenClaw MCP catalog, and Debug choices. No model call to a UI feedback API is required. Without structured legacy feedback, the inline reply remains visible; the UI does not infer completion or auto-dismiss from prose.

For existing clients only, `agent.interaction.respond {kind, text}` requires an active user-message turn. `kind` is `answer`, `clarification` or `waiting`; text is 1–1,000 characters. Repeating it revises the same turn's `interactionResponse`. It neither sends a push nor approves, executes or schedules anything. `answer` says no conversational follow-up is required; it **does not prove business completion**. Pending proposals and actual errors take precedence in the UI. If the tool is absent or unused, finalResponse remains visible without guessing a kind from keywords.

The exact `requestId → inputId → turnId` links drive sending, durable acceptance, queueing, processing, reply and pending proposal feedback. An unrelated running Agent cannot make this command look active. Sending receipt and model reply are distinct. The global conversation reads the same input/turn records; there is no second message database.

Pending proposals in request-linked feedback use the same short action request as notifications and conversation suggestions, through `DecisionRow`. The compact feedback does not copy the complete outgoing draft; open it to inspect and edit the full versioned body and exact target. Only an eligible request can offer direct Allow; missing/invalid requests, complex scope or a locally changed draft require review under the [current UI contract](ui-variants.md). `actionRequest` is proposal metadata, not an interaction answer or execution receipt. This presentation change preserves `requestId → inputId → turnId`, shared drafts and the lifecycle below; unresolved approvals remain recoverable.

A completed turn with explicit `answer` and no pending proposals can recede after 12 seconds while the page is focused and the user is neither editing nor reading expanded text. `clarification`, `waiting`, unclassified replies, failure and approvals do not auto-dismiss. Manual collapse leaves a compact recoverable status. The separate × “Hide summary” action removes both expanded feedback and the compact status on every inline surface for the current request. It preserves the active request/parent, draft, unknown-send retry identity, conversation history and pending proposals; it never cancels work. Same-request state updates do not reopen it. A newly submitted request shows its feedback again. These are run-local presentation choices. The feedback layer is absolutely positioned above the input; on desktop it is anchored above the entire bottom dock so expansion, collapse and hide neither move nor cover the four pinned Apps. Hiding the surface does not cancel work, discard history or forget permissions. A new topic clears the parent/context chip; otherwise a follow-up explicitly links to the prior user turn.

The per-run local draft survives surface navigation and UI switching is blocked while it exists. Unknown delivery retains the original request/context; retry never creates another ID. Exact incoming state can reconcile a lost transport receipt. Draft/unknown-send reload protection is best effort browser beforeunload, not disk persistence. Full browser/process restart recovery for drafts is not implemented.

## Engineering boundaries and next gates

- Approval remains versioned and explicit under the existing run policy. Full delegation is a policy/authorization layer, not a voice or focus property.
- Actual device authentication, sensitive lock-screen visibility, user presence and command-specific escalation are ROM requirements, not implemented by this browser skin.
- Follow-up turns currently queue serially. Interrupt/cancel semantics and resource-level coordination are still a separate workstream. “Wait” submitted while an irreversible action is in flight cannot retroactively stop it.
- Browser STT availability, microphone accuracy, wake/lock transitions and real model ambiguity handling require separate acceptance. Tests with a fake recognizer verify gesture lifecycle only.
- Persistent matter/goal versions, authorization agreements, global memory policy and cross-domain arbitration remain the [product RFC](personal-center-evolution.md); this extension provides interaction provenance and exact conversation linkage, not that entire architecture.

A global, ambiguous amendment does not invalidate arbitrary pending proposals before the Agent resolves its target. Until it revises/withdraws the exact proposal, its current version may remain approvable. Resource coordination and preemptive stop gates therefore remain required for production; the client must not guess which unrelated proposal to disable.

## Desktop entry (2026-11-11)

Xiaoyi home reuses this same capsule below the four hotseat apps. Home is an entry to the protocol-v1 `overview` context; no off-screen notification IDs are reported as visible. Shared drafts, parent turns and exact receipt handling remain unchanged. Tapping edits in place; the keyboard raises the capsule, and the hotseat is hidden during entry. Explicit proposal details open the existing overview detail; submitting never opens chat. See [launcher contract](launcher-widgets.md).

## Reply-tool applicability by input kind (2026-11-13)

`agent.interaction.respond` is a legacy HTTP compatibility endpoint for active `input.kind=user_message` turns only; it is not exposed to new Agents. The shared protocol uses ordinary final responses. Every nonuser input's `responsePolicy` likewise selects `finalResponse`; source-linked judgments use `agent.briefings.upsert`, and necessary owner alerts use `agent.updates.send`. A pending proposal does not change the input kind.

The Runtime still rejects a misplaced interaction response without saving it or executing anything, with an actionable alternative in the error. This fixes model guidance and diagnostic clarity, not permissions. Existing frozen runs and earlier failed tool records are preserved; create a new experiment to load the updated protocol and native definitions. New experiments exported by an already-running Studio read the updated source files; no active experiment is restarted.
