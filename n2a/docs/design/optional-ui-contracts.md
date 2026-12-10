# Optional UI and shared execution contract

Status: optional UI integration contract, reviewed 2026-11-11. This defines integration boundaries; the specification itself is not evidence of deployment, live-model or device acceptance. See the [integration ledger](../../../planning/MAIN_INTEGRATION.md) for progress and evidence.

## 1. One run, two presentation entries

<div class="design-visual" role="group" aria-label="Default original and optional Xiaoyi share one run"><div class="design-grid"><div class="design-node"><small>Default</small><b>Original</b><span>Preserve main home, notifications, conversation and calls</span></div><div class="design-node"><small>Explicit selection</small><b>Xiaoyi · xiaoyi-v3</b><span>Domain overview, continuous notifications, concise requests and in-place input</span></div></div><div class="design-trunk" aria-hidden="true"></div><div class="design-shared"><strong>One Runtime · one runId</strong><span>App state → proposals / versions / drafts → execution receipts → both UIs<br>UI selection creates no task, authority or repeated execution.</span></div></div>

Missing, unknown or explicit `original` UI parameters select original, including read-only review. `?ui=xiaoyi-v3` explicitly enables Xiaoyi. Selection changes presentation, not Agent, prompt, tools, `replyMode`, task, user policy or evaluator identity.

Xiaoyi modules load on demand with scoped styles. Presentation policy enables home artwork, wallpaper and layout without rewriting main's persistent defaults. Switching must preserve the iframe, runId, business state and receipts. Outstanding calls, unsent input/body edits or uncertain delivery block switching and preserve the current context. Renderer IDs are not a remote-code plugin loader.

A registry revision identifies the design, not the built binary. Reproduction also needs source commit, artifact hash and Runtime/Agent/task/evaluator identities. Celia V1/V2 remain outside the ordinary selector; their code and frozen builds are historical preservation, not a compatibility guarantee for this integration.

## 2. State ownership and main capabilities

| Layer | Owns | Does not own |
| --- | --- | --- |
| Runtime / native Apps | Messages, calendar, orders, proposals, execution and receipts | Density, wallpaper or domain order |
| Agent | Reading facts, interpretation, proposals, verification and follow-up | Invented completion, authority bypass or private grading data |
| Bridge / system host | Same-origin/channel transport, capabilities, navigation and call overlays | A second business state, simulated success or extra authority |
| UI renderer | Public projections, concise requests, local edits and reading position | An independent ledger, Agent prompt overrides or execution authority |

Feishu has one source of truth: task `apps.feishu` initializes runtime `phoneApps.feishu`. Chats use `title`; messages use `senderName / timestamp / isSelf`. `feishu.receive`, `feishu.chats.list` and `feishu.messages.list/search/send` use main's native App. No top-level `state.feishu` is created. WeChat, email and other Apps retain their mainline models.

Preserve main's Agent progress, `StepIntent`, calls/SMS, NPCs, PAB simulated owner and Judge, content-addressed snapshots and experiment archives. Progress text is not an execution receipt. UI integration must retain answer/hangup controls, microphone policy and uncertain-dial protection. Real calls can have external effects; admission, configuration and callbacks remain governed by the [call contract](../api/voice-calls.md) and [deployment guide](../engineering/deployment.md).

PAB private owner briefs, hidden preferences, Judge specs and evaluator answers belong to the harness, never public UI snapshots, Agent context or shared screenshots. Main's [task contract](../api/task-packages.md) and [NPC contract](../api/npc-world.md) remain authoritative. UI replay is not a PAB model evaluation.

A selector request is not an accepted presentation. The original remains usable while Xiaoyi loads; all surfaces commit together only after the same live guard passes again. Pending actions/input, drafts, uncertain delivery and simulated-user typing preserve the current renderer and roll back the selector. Failure never recreates the OS/run or blocks call controls.

## 3. Concise requests, exact drafts and approval

`actionRequest` is optional single-line intent metadata stored with the proposal version, up to 80 characters. Compact copy normally uses 12–18 Chinese characters, targeting at most about 20 full-width units. Actual width, large type and material qualifiers take precedence. Never truncate a draft or omit negation, time, amount or commitment to force one line.

| Condition | Presentation and behavior |
| --- | --- |
| One WeChat/email/Feishu message, visible actual recipient, complete request, valid permission/version | Concise request and small Allow beside the source; exact body one expansion away |
| Source/recipient mismatch, missing/long request, multiple actions, any options, `needsReview` or non-message operation | Show full target, parameters and choices before approval |
| Local body edit | Invalidate the old request; show “Send edited reply”; review then submit the exact body once |
| No executable proposal | Information only; no approval control |
| Folded Now | One Allow all; individual rows expand instead of duplicating Allow |

Allow all is guarded sequential use of the existing decision API, **not an atomic batch**. Freeze the complete visible set, IDs, versions, actions, requests, options and edits; disclose an incomplete set first. Recheck before every call. New arrivals, version/content changes, changed access, failure or unknown outcome stop the sequence. Retain receipts and unsent work without automatic retry or rollback.

Inline body edits require `uiCapabilities.messageBodyEdits: 1`. Operator-only `agent.proposals.decide` uses `id + expectedVersion + decision`; approval may include `messageEdits` (action-index to body) and `optionId`. Edits change supported message bodies only, never channel, recipient or operation type. Validation and execution belong to one decision; stale versions fail before sending. Older clients may omit new fields. Legacy proposals remain readable in detail; the UI must not invent executable proposals from model prose.

## 4. Briefings and observations

`agent.briefings.list/upsert` manages source-linked presentation: `key / expectedVersion / domain / title / conclusion / basis / next / sources / validUntil`, plus optional `followupId`. Domains are `work / life / travel / following / finance`. Each briefing references 1–8 exact notifications, proposals, emails, calendar events or observations. Source changes or expiry mark it `stale`; the UI cannot treat the old conclusion as current. Prose does not schedule wake-ups; `followupId` must identify an existing active follow-up.

`context.observations.list` exposes read-only `news / portfolio / delivery / build` observations with version, provenance and validity. Luma currently uses explicitly marked `fixture` snapshots, not real retrieval, account connectivity, market data or trading authority. It provides 50 selected stories, not evidence that a model scanned the 1,208-item authoring pool.

All current Xiaoyi surfaces share the `presentationFacts` freshness projection: service `stale` wins, and expiry is evaluated against snapshot `state.time` (expired at `validUntil`), never the host clock. Legacy snapshots without expiry remain compatible. Chat, Now, overview and notification progress use current records only; expired domains retain an “Awaiting update · view history” entry. Details preserve original content, source time and a historical label; old portfolio returns are no longer called “Today”. Transcripts and execution receipts remain intact. Background summaries use actual state or current observations rather than the first line of a model report. This projection changes no Runtime, default-original behavior or execution authority.

Main business behavior must remain usable without briefings; do not require the default Agent to write one every turn. Xiaoyi retains the six-domain framework enabled by the user: missing records show accurate empty states, expired records keep historical entries, and only explicit settings hide modules. Empty states and visibility are presentation state; they create no domain facts, follow-up tasks or execution authority. Work proposals must link to sources in a current `work` briefing, not arbitrary pending-list entries. Model-generated conclusions and request accuracy still need model trials. The deterministic reference actor verifies mechanisms and presentation only.

Xiaoyi display preferences use a dedicated same-origin host-storage key, separate from the phone’s in-memory App storage. They survive refreshes and task changes on this device and origin. Restore only known boolean density, amount-privacy, text-size, transparency and module fields; missing module keys remain enabled. Unavailable, cross-origin or write-denied storage falls back to memory. This store does not persist business state, permissions, drafts or navigation.

## 5. In-place input and continuity

The same entry supports typing and hold-to-speak. Tapping edits the existing capsule above the keyboard without forcing full chat. Submission uses main's request identity and receipt path. Retry uncertain delivery with the same `requestId`; equal text does not identify one request.

Version 1 `context.interaction` accepts `surface` (`lock_screen / notification_center / overview`), `modality` (`text / voice_transcription`), up to 12 unique `visibleNotificationIds`, and optional `focusNotificationId / replyToTurnId`. Runtime resolves IDs against the current run and captures facts with `client_observation_not_authority`. Parent turns must be user-message turns in this run; clients cannot inject prior answers or authority. Home currently reuses `overview`; hidden notifications must not be reported as visible.

New Agents use ordinary `finalResponse`; without structured feedback the reply remains visible and does not auto-dismiss. For historical clients only, `agent.interaction.respond` with `answer / clarification / waiting` describes conversational disposition, not execution. Questions, pending approvals and uncertain states remain recoverable. Only explicitly resolved feedback may recede. Simulated lock presentation is not authentication; browser speech does not validate device recognition. Complete offline/restart recovery and manual-operation reconciliation need separate acceptance.

## 6. Scenarios, evidence and deferred scope

| Evidence | Establishes | Does not establish |
| --- | --- | --- |
| Unit / integration | Version, authority, state and failure boundaries | Real model understanding |
| Five deterministic replays | Rendering/navigation of both UIs from identical state | Actual model or external-message success |
| Live model trial | One model/task/build result | All tasks or sustained reliability |
| Device / longitudinal observation | Reach, legibility, interruption and recovery burden | Uncovered devices and contexts |

Tasks are meeting, interaction, Japan flight/hotel, Luma day and Luma world. Japan replay uses direct execution with no pending-approval stage; synthetic approvals must be reported separately. Replays include read-only state, input hashes and provenance. Historical `.7` screenshots explain design, not integration acceptance. See [UI verification](../../scripts/dev/README.ui-verification.md).

This integration excludes candidate Harbor startup/claim-recovery/cache/scheduler optimizations and changes to the default Agent prompt. Persistent responsibility, general cross-matter resource coordination, live finance/news connectors, ROM privacy and sustained experience remain future work. Default-path regressions must be fixed before merge; failed optional capabilities stay disabled.

## 7. Integration and rollback

Review shared contracts first, then optional UI/scenarios, then documents/evidence. Use a scoped combined PR if dependencies cannot safely be separated. Do not push directly to main. Rebuild merged main and verify both default original and selected Xiaoyi before updating the demonstration. Selecting `original` does not undo messages, orders or calls; Runtime/data migration needs its own rollback.

The [integration ledger](../../../planning/MAIN_INTEGRATION.md) owns this round's progress. The [design specification](../../design-system/MASTER.md) governs optional Xiaoyi experience; [original design](../../design-system/ORIGINAL.md) preserves main defaults; [maintenance](../engineering/maintenance.md) governs documentation and evidence.
