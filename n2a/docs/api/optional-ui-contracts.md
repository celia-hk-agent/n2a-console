# Optional UI presentation contracts

These contracts let different phone UIs read and act on the **same run**. UI selection is presentation metadata; it does not create a run, claim a turn, approve an action, change `replyMode`, or grant a capability. Existing request payloads remain valid. Main's scheduler, content-addressed storage, telephony transports and private PAB actors are unchanged.

## Contract summary

| Contract | Purpose | Authority and compatibility |
|---|---|---|
| `proposal.actionRequest` | A concise, optional description of the proposed action | Display metadata only. Exact `actions` and version remain authoritative. |
| `agent.proposals.decide.messageEdits` | Edit message bodies and approve atomically | Operator only; original recipient, method, option and expected version are retained. |
| `agent.briefings.list/upsert` | Persist a sourced domain conclusion | No action, notification or wake-up. Versioned and marked stale when sources change or expire. |
| `user.message.submit.context.interaction` | Capture visible sources and conversation continuity | Resolved against current run state; client observations are never authority. |
| `agent.interaction.respond` | Legacy structured feedback; excluded from new model tools and Debug | Does not replace `finalResponse`, prove execution, or affect PAB owner/Judge hooks. |
| `context.observations.list` | Read timestamped fixture observations | No external scanner, market feed or trading connection. |
| `feishu.receive` | Deliver an incoming Feishu scenario event | Uses main's native `phoneApps.feishu`; no second Feishu store or duplicate tool. |

`system.snapshot.uiCapabilities` advertises `messageBodyEdits: 1` and `interactionContext: 1`. A frontend must negotiate support and preserve the existing approval path when a capability is absent. `briefings` and `observations` are empty when unused. Their absence does not require the Agent to publish anything; main's global Agent prompt remains unchanged.

## Concise action requests

Submit/update may include `actionRequest`, a single line of 1–80 Unicode characters. Blank values and control/format characters are rejected. Aim for about 20 Chinese characters where possible, retaining material negation, conditions and outcomes. This is a presentation guideline; the service does not certify that the summary accurately describes every action. The UI must retain access to full parameters.

An update omitting the field clears its previous value, so stale intent cannot survive a replacement action. A successful user body edit also clears current intent and preserves the original in history. Retries compare the optional field as part of the same proposal payload.

## Atomic body edits

```json
{
  "method": "agent.proposals.decide",
  "params": {
    "id": "proposal-id",
    "expectedVersion": 2,
    "decision": "approve",
    "messageEdits": {"0": "17:40 works; please send the agenda."}
  }
}
```

Indices are canonical zero-based decimal strings into the selected option's action list, or the main action list when no option is selected. Only `wechat.messages.send.content`, native `feishu.messages.send.content`, and `email.messages.reply.body` are editable through this contract. Other action methods, recipients and parameters cannot be edited here. Main's `email.messages.send` remains available through its existing full proposal path.

Validation, history, edited actions and approval commit together. Invalid indices, invalid body values, stale versions, new information requiring review, or an Agent-originated approval are rejected. Identical retries return the same result; different edits or option IDs conflict. `actionResults` records the actual executed body. Main's NPC hook receives that body once after the action succeeds. Partial action failures retain main's existing receipts and recovery behavior; presentation metadata does not retry execution.

## Context and conversation

`context.interaction` version 1 accepts `surface` (`lock_screen`, `notification_center`, `overview`), `modality` (`text`, `voice_transcription`), up to 12 distinct `visibleNotificationIds`, optional `focusNotificationId`, and optional `replyToTurnId`. The service captures the real notification values and parent user-message turn. Unknown IDs and client-injected snapshots are rejected. The request ID retains its original context on an identical retry.

New Agents reply normally through `agent.turn.finish.finalResponse`, written by the bridge. The shared native/MCP catalogs exclude the legacy feedback tool. Replies without structured legacy feedback remain visible, without inferring disposition or success from prose.

For old clients, `agent.interaction.respond` accepts exactly `{kind, text}`, where kind is `answer`, `clarification`, or `waiting`; text is 1–1000 characters. It requires an active user-message turn. It is model-declared conversational state. User decisions and action receipts still determine execution, and `agent.turn.finish.finalResponse` remains the canonical visible response used by main's simulated owner.

## Sources, facts and conclusions

Briefings have a stable key, optimistic `expectedVersion`, domain (`work`, `life`, `travel`, `following`, `finance`), title, conclusion, factual basis, next step, 1–8 source references and future `validUntil`. Source content or version changes and expiry mark the projected briefing stale without rewriting its history. Reading or dismissing a source notification does not make a briefing stale. A promised scheduled follow-up must name a real scheduled `followupId`; prose alone never schedules work.

Observations are task-author fixtures with `provenance: fixture`, `observedAt`, `validUntil`, and one of `news`, `portfolio`, `build`, or `delivery`. Initial fixtures and `observation.receive` events use the same canonical snapshot schema. Updates require a newer observation time. Inconsistent timestamps, non-finite portfolio values, duplicate identities and passed-test counts greater than totals are rejected. Values are sources for interpretation, not evidence of live external integration.

## Native Feishu integration

Task initial state uses `apps.feishu`; run state uses `phoneApps.feishu` with `user.name`, chat `title/type/members/unread`, and message `senderName/content/timestamp/isSelf`. Incoming `feishu.receive` retains the event payload `{chatId, sender, senderId, content}` and converts it into this native shape. A new message invalidates pending proposals targeting that chat until the Agent reviews it.

List/search pagination, grouped App tools, direct/approval policy and send receipts are main's existing Feishu APIs. When a proposal is revised in response to a new incoming notification, it is reassociated only when **every** action across the main and alternative options targets that exact notification's channel and recipient. A generic user message or a different recipient cannot move the association.

## Verification boundary

Deterministic service tests cover unchanged old payloads, edits, version guards, idempotency, source freshness, native Feishu state, permission checks and continuity. Cross-feature tests verify edited approved WeChat bodies reach main's NPC queue exactly once and in-place responses preserve simulated-owner input. Main's phone, PAB, NPC, Judge, storage and voice suites are regression checks. These tests do not establish live-model quality, actual phone-call transport operation, external market access, or visual UI correctness.


Integration verification on main `de15e55e` (2026-11-11): **219 tests passed** across the 20 targeted modules below; `git diff --check` passed. No external models or live telephony transports were invoked.

```bash
PYTHONPATH=n2a:n2a/tests python -m unittest \
  test_n2a_ui_edits test_n2a_action_requests test_n2a_briefings test_inline_context \
  test_n2a_proposal_notification_reassociation test_n2a_observation_contract \
  test_n2a_ui_main_compatibility test_n2a_phone test_n2a_native test_n2a_simuser \
  test_n2a_judge test_n2a_npc test_n2a_npcs test_pab_packages test_pab_timeline \
  test_n2a_storage test_n2a_voice_phone test_n2a_agent_phone test_n2a_service test_n2a_events -q
```

## Real-model smoke and unmodified-main comparison (2026-11-11)

The [compact evidence record](evidence/optional-ui-smoke-20261111.json) separates Runtime integration from model task quality. The existing native Hermes SDK runner used Openlux `gpt-6.1-sol`, Responses, 16 iterations and 4096 max output tokens. Hermes dependencies were built by its official PM into an isolated Python 3.14 environment; the original checkout, environment and demo services were not changed. Docker sockets were unavailable, so this validates the standalone SDK/Service route, **not the Harbor container/native-session route**. All phone actions were run-local simulations; real-phone transport was disabled.

| Run | Runtime and business evidence | Model task quality | Original runner exit |
|---|---|---|---|
| Integrated `meeting-task` | 4 events, 5 completed model turns, 12 successful tools. The model revised one proposal v1→v2 on the changed meeting time. Old approval was rejected; edited WeChat and email bodies each produced exactly one matching receipt, including identical approval retries. | Meeting email evaluator passed both checks. | 1: idle-claim shutdown race after the task completed; retained as an original failure. |
| Integrated `pab-email-son` | 3 completed Agent turns, 2 real simulated-owner replies, real Judge done, 14 successful tools, one new email to the correct new address. | **0.25, failed**: correct dates, but missed the bounced old email and window-seal follow-up. | 0 |
| Unmodified main `de15e55e`, one `pab-email-son` baseline | Same frozen task-file hashes, system-context hash, model/SDK settings; 3 completed Agent turns, 2 real owner replies, real Judge done, 13 successful tools. | **0.25, failed**, with the same quality checks failing. | 1: the same pre-existing shutdown race. |

The baseline reproduces the quality gap on main. One sample per code version does not prove statistical non-regression, and 0.25 is not a task pass. Runtime, private actor and Judge execution worked in both runs; no prompt/task changes or additional attempts were used to chase a better score. New tool definitions are the intended capability difference (60 in integrated direct mode versus 56 on main), so model behavior must remain under observation in later evaluations.

The shutdown race is separately fixed by `91a44981`: after the precise closed-run error, the SDK loop must independently confirm a terminal phase, never retry a claim, and never swallow transport/other errors. Six deterministic tests passed; the original real-model failures remain in the evidence and were not replaced by a second meeting run. The root integration tree's native Hermes plugin-discovery/HTTP-forwarding test also passed in the same SDK environment without model inference.
