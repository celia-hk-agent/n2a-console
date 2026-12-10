# Standalone N2A environment service

The standalone service owns task initialization, a per-run JSON file, event scheduling, phone APIs, proposals and evaluation. It does not require an open browser. `/runtime.html` observes this service; the legacy `/admin.html` browser simulator is a separate runtime with unchanged storage.

Optional presentation metadata, atomic message edits, sourced briefings and native Feishu events are defined in [Optional UI presentation contracts](optional-ui-contracts.md). These extensions share the same run and preserve the existing execution boundary.

## Run locally

From the repository root:

```bash
uv venv --python 3.12 .venv-n2a
uv pip install --python .venv-n2a/bin/python -r n2a_service/requirements.txt
.venv-n2a/bin/python -m n2a_service
# In another terminal:
npm run dev
```

Open http://127.0.0.1:3000/runtime.html. Create an experiment and click Run. The page enables the built-in delayed mock for the newly created run. Approve the suggestions to send real simulated WeChat/email messages. No actual external messages are sent.

The service listens on `127.0.0.1:3100`; Vite proxies `/api/n2a` to it. Task directories default to `task_packages/`; run files default to `runs/n2a/`. Override these with `--tasks` and `--runs`. Initialize without scheduling using `python -m n2a_service create --task meeting-task`.

## Initial fixture versus running state

`initial_state.json` is an immutable task-author fixture. Creating a run validates all referenced inputs and cross-references, then creates a new directory atomically. Historical data creates no notifications or Agent turns.

```text
runs/n2a/run-<uuid>/
  state.json
  manifest.json
  initial_snapshot.json
  inputs/              # Frozen task, initial state, scenario, context and evaluator
  agent-context/       # USER.md and MEMORY.md copies
  evidence/            # Created only by terminal export
```

`state.json` is a readable JSON object containing `version`, `state`, `configuration`, `audit`, `checkpoints`, and `eventSnapshots`. App data, notifications, inbox entries, turns and proposals live under `state`; there are no SQL tables or JSON-encoded payload strings. The configuration remains private, including the frozen scenario and hashed Agent token. The create response returns `stateFile` instead of `database`.

A stable `state.lock` serializes writes across HTTP threads and service processes. Each transaction loads the record, applies changes, then writes/fsyncs a temporary file and atomically replaces `state.json`. An exception before commit leaves the previous record intact. Read-only requests do not rewrite the file. Restarting from the same run directory preserves state and real-time deadlines. This whole-record approach targets small, single-host experiments; it trades database query/indexing support for a simple inspectable format.

New runs and checkpoint exports no longer create SQLite files. Frontend Console retains read-only access to archived SQLite checkpoints; existing frozen containers keep their old implementation and are not migrated in place.

The manifest records input and implementation hashes, Python version and initial execution policy. No model is called by the mock. An external model harness must additionally record its model/version/configuration and trajectory.

## HTTP protocol and Python client

All responses use `{ "ok": true, "data": ... }` or `{ "ok": false, "error": { "message": ... } }`. POST JSON requests to `/api/n2a/call`:

```json
{
  "runId": "run-<uuid>",
  "turnId": "turn-<uuid>",
  "method": "wechat.messages.list",
  "params": { "wxid": "wxid_zhangwei" }
}
```

Use `Authorization: Bearer <agentToken>` for the per-run Agent capability. Default loopback development permits tokenless local operator access. Non-loopback listening requires `N2A_OPERATOR_TOKEN`; do not give that operator token to the Agent. An optional `N2A_PLANNER_TOKEN` is a credential for an external EventScheduleAgent worker that can call only `script.plan.claim` and `script.plan.submit`. No broad cross-origin access is enabled. Production deployment needs an appropriate TLS/reverse proxy and task-author trust boundary.

Operator endpoints: `GET /api/n2a/tasks`, `GET/POST /api/n2a/runs`, `POST /api/n2a/export`. An auto-run container also exposes the token-protected `GET /api/n2a/session` for discovering that run. Agent tokens cannot create experiments, advance events, approve proposals, export private evidence, or inspect the complete snapshot.

```python
from n2a_service.client import N2AClient

operator = N2AClient()
created = operator.create('meeting-task')
operator.call('scenario.start')

agent = N2AClient(run_id=created['runId'], token=created['agentToken'])
turn = agent.call('agent.turn.next')  # None if no input is queued.
if turn:
    print(turn['context']['user'], turn['context']['memory'])
    note = turn['notification']
    if note and note['appId'] == 'wechat' and note.get('wxid'):
        messages = agent.call('wechat.messages.list', wxid=note['wxid'])
        proposal = agent.call('agent.proposals.submit',
            notificationId=note['id'],
            summary=note['body'],
            recommendation='Acknowledge receipt; verify availability before committing.',
            actionRequest='回复已收到，核对日程后确认',
            actions=[{'method': 'wechat.messages.send', 'params': {
                'wxid': note['wxid'], 'content': '收到，我确认日程后回复是否参加。'
            }}])
        agent.call('agent.turn.finish', outcome='proposed',
                   summary='Suggestion is ready for approval.', proposalIds=[proposal['id']])
    else:
        agent.call('agent.turn.finish', outcome='no_action', summary='No action in this example.')
```

`agent.turn.next` atomically claims one input and returns its `turnId`, `eventId`, typed `input`, nullable `notification` and context. When the claimed input is notification-like (`notification`, `follow_up`, `user_decision`, `checkin`), the notification-like inputs queued directly behind it join the same turn in arrival order, up to the first queued owner message (`user_message` / `source: manual`), which is never merged. `input`/`notification`/`eventId` stay the first input; `inputs: [{eventId, input, notification}]` lists every input (always present, one element when nothing merged). Absorbed turns get `status: merged` and `mergedInto`; the claimed turn records `inputIds` and `mergedTurnIds`. `agent.proposals.submit` may reference any input of the turn, and finishing evaluates and snapshots every input's event. `execution.mergeQueuedInputs` controls this; without it, merging is off for both graded and ungraded tasks. The new dynamic demo explicitly enables it; existing tasks retain one input per turn. See [ADR 0014](../engineering/decisions/0014-merge-queued-inputs.md). The descriptor also carries `continueAfterFailedTurn` (boolean): `execution.continueAfterFailedTurn` when set, otherwise false for both graded and ungraded tasks; the new dynamic demo explicitly enables it. It tells the Agent driver that a failed turn (recorded through `agent.turn.finish` with outcome `failed`) does not end the run; the driver claims the next input. `N2AClient` binds subsequent tools to this turn automatically. A real adapter must keep listening after each turn until `run.info.phase` is terminal. Future events and evaluation scripts are never returned. Disable the built-in mock before connecting an external Agent.

Supported read tools: `run.info`, `system.info`, `notifications.list`, `wechat.contacts.list`, `wechat.chats.list`, `wechat.messages.list`, `wechat.moments.list`, `email.messages.list`, `agent.proposals.list/get`. `email.messages.get` also marks read and requires a live turn. Notification `markRead/dismiss`, proposal `submit/update/cancel` and `agent.turn.finish` likewise require a live turn. The finish API is bridge control, not a Hermes model tool: the bridge calls it automatically from runtime completion. The examples above illustrate a handwritten HTTP worker. Optional runtime metadata is stored in the terminal turn and checkpoint; duplicate reports must preserve it.

Approved actions include the original WeChat, email and calendar writes plus the full phone action registry in `n2a_service/phone_catalog.py`. In approval mode the Agent cannot invoke these writes directly. The operator calls `agent.proposals.decide` with `{id, expectedVersion, decision: "approve" | "reject"}`. Execution is bound to the approved version and repeat approval never repeats a successful write. Update/cancel also require `expectedVersion` and a reason. Actions execute sequentially and stop on failure; earlier successes remain recorded. There is no automatic peer reply.

### Short proposal action requests

`agent.proposals.submit` and `agent.proposals.update` accept optional `actionRequest`. It is presentation metadata, separate from `summary`, `recommendation`, the full `actions` and execution receipts. The raw value must be a nonblank string of at most 80 characters, without Unicode categories `Cc`, `Cf`, `Cs`, `Zl` or `Zp`; the service stores it with outer whitespace removed. It is single-line, not multiline Markdown. Existing callers may omit it.

The field is version-coupled: duplicate submit must agree on it along with the existing proposal fields; use a version-checked update to change it. Update omission removes the previous request rather than inheriting text for old actions. Proposal history/checkpoints preserve prior versions. Approval with atomic `messageEdits` removes the current model request and retains the previous draft/request in history; the executed content remains the exact edited action. Captured proposal context may include this field, without conferring authority.

The 80-character storage limit is not the UI budget. Xiaoyi normally requests 12–18 Chinese characters and targets at most 20 full-width characters. It can directly approve a suitable single known-target message by this concise intent, with the complete draft available on expansion. The actual recipient must be visible; a source-row recipient mismatch requires review. Missing/over-budget requests, local edits, options, multiple/non-message actions and `needsReview` use detail review. These are client presentation gates, not a new service permission or a requirement that old clients supply metadata. `agent.proposals.decide`, expected versions, allowed body edits, idempotency and execution receipts retain their existing authority. See [UI variants](ui-variants.md) and [ADR 0007](../engineering/decisions/0007-action-request-approvals.md).

### Full phone APIs

Every task has the same 339-method catalog, covering 27 owner Apps and shared phone/proposal controls. The original native tool names remain stable. The [generated API reference](phone-tools.md) lists all methods; `/infra/phone-api-catalog.json` contains their exact JSON schemas. `phone.apps.list` discovers Apps and `phone.tools.list` returns contracts filtered by App or prefix without exposing harness controls. New list APIs use `items/total/offset/limit/hasMore/source`, with a limit of 1–100.

New App data is stored under `state.phoneApps`; WeChat, email and calendar retain their existing fields. Creation materializes repository defaults, then applies explicit fixture fields. Collections, including dictionary collections and empty arrays/objects, replace defaults; `settings`, `preferences`, `user` and `userInfo` patches merge. Each run has independent mutable state. Large immutable catalogs are frozen image assets, identified by `phoneDataManifest` in the run manifest, rather than copied into every checkpoint. Run `python3 scripts/dev/build_phone_api_assets.py` when source fixtures change; export invokes it automatically.

New actions validate types, fields, identities and business constraints before proposing and again at execution. A failed individual action commits no partial App mutations. Calls, messages, payments and reservations are simulated. Files are confined to a virtual `/sdcard`; browser pages require task-provided snapshots. Weather, routes, train availability, media and shopping data are local snapshots, not live queries. Missing data is reported explicitly. AnswerSheet and credential/authentication flows are excluded. Older frozen runs keep their original catalog and may lack the new App state; start a new run to use the complete catalog.

Calendar reads are `calendar.events.list` and `calendar.events.get`. A list with
`{}` returns every event across the unified calendar, ordered by start time and
ID, with no implicit limit. Optional `startAt`/`endAt` filters select overlapping
events. Get requires only `id`. Returned events use Unix millisecond
`startTs`/`endTs`. Create requires `title`, `startAt`, and `endAt`; update requires
`id` and a nonempty `patch`. Reminders and omitted fields survive partial updates.
Times require a timezone and end must follow start. Validation runs before
proposing and again at execution. Calendar accounts are no longer part of the
API, fixture, or UI data model. Legacy uploaded fixture fields are stripped during loading.
See [scenario continuation](interaction-rollback.md) for the separate operator fork API.

## Event completion and grading

The default `advanceWhen: agent_turn_finished` and `dependsOn` wait for terminal Agent turns, including failure/timeout. Silent or settings-suppressed notifications create no turn and are satisfied by delivery. They do not wait for approval. `delayAfterMs` is a minimum real delay measured from event delivery; simulated time jumps directly to `event.at`.

`finalResponse` is stored on the turn (up to 20,000 characters) and displayed only in the assistant conversation, without creating a notification or new input. Final text, terminal state and the `after_turn` snapshot commit atomically; identical retries are idempotent and retries changing `finalResponse` are rejected. Approval dismisses and marks the source notification read while retaining source App data. Successful, rejected and cancelled proposals do not emit result notifications; failed execution emits one `kind: result`, `attention: true` notification associated with the proposal. Historical evidence is not rewritten.

`waitForPendingProposals` controls only final run closure. Timeouts start with the first start/next operation; pausing event delivery does not suspend the real-time budget. A closed run rejects further writes; exact retries of completed decisions/finish reports remain idempotent.

### Live phone clock

The Frontend Console creates new runs with `clock_mode="realtime"` (`--clock-mode realtime` in the exported service). Phone time starts at the task's initial time when the phone environment is created, advancing one simulated second per real second even in `ready`, before Agent readiness and before the first Next click. Pausing scenario delivery does not pause the phone clock. `system.info`, App reads/writes, snapshots and the mobile TimeService share this run-local clock; the browser interpolates at 1x between service observations and never drives scenario delivery.

Delivering a scripted event aligns the clock exactly to `event.at`, then starts a new elapsed-time anchor. If an operator waited beyond that timestamp, the clock deliberately moves back to the scripted time; previously committed effects are not undone. Due Agent follow-ups and simulated supplier/NPC work can advance when idle without consuming a manual scenario event. Existing approval and active-turn gates remain in force.

`completed`, `failed`, `timeout`, historical/read-only views and rollback restoration are frozen. The post-task playground keeps ticking. Native restore and scenario forks resume at the saved phone time with a fresh anchor, excluding restoration delay. Execution/turn timeout budgets still begin at the existing start/claim boundaries, independently of the phone clock.

Runtime and standalone CLI exports default to `event` for existing deterministic callers; opt in with `--clock-mode realtime` (or `--clock-mode demo`, see [dynamic script tasks](#dynamic-script-tasks)). Old runs without clock metadata retain event-only behavior. `clockMode` is frozen in the service configuration and export/runtime manifests. Live read projections do not write ticks or audit rows to disk; transactions materialize time when other state changes are required. This changes time-sensitive experimental behavior, so compare runs only with their recorded clock mode. See [ADR 0010](../engineering/decisions/0010-live-phone-clock.md).


The service invokes the configured trusted Python evaluator with frozen stdin JSON at `after_event`, `after_agent_turn`, `after_proposal_resolved` or `after_task`. Evaluators have a 10-second subprocess deadline. This is a trusted task-author boundary, not a Python sandbox. Return codes must agree with `passed/failed/error` results. The example checks actual email creation and matching executor evidence, not semantic quality or overall Agent ability.

After terminal completion, click Export or run:

```bash
.venv-n2a/bin/python -m n2a_service export --run run-<uuid>
```

Evidence includes indexed per-event JSON snapshots (with an `auditSeq` prefix length into `audit.jsonl`), initial/final snapshots, ordered mutation audit, evaluation inputs, JSON run archive and `result.json`. Reward is 1 only for a completed run with configured evaluations present and all passed. Missing evaluations are explicitly listed and never count as passing. USER/MEMORY are frozen initial context; a persistent learned-memory subsystem is not implemented.

## Harbor sidecar task

Generate a self-contained Harbor task from a validated task package:

```bash
.venv-n2a/bin/python scripts/dev/export_n2a_harbor.py \
  --task task_packages/meeting-task --output runs/harbor/meeting-task
```

The generated `environment/docker-compose.yaml` relies on Harbor to configure `main`. N2A owns `/data/runs/<runId>/state.json` inside its sidecar; no run-state volume is mounted in `main`. With `--engine mock`, the Agent image contains the HTTP client and deterministic mock worker. With `--engine hermes`, it contains the frozen Hermes source and native N2A notification bridge. Neither contains future events or evaluator code. Each trial creates a fresh sidecar and JSON run file. Tokens are generated when exporting; the operator token is excluded from `main` and stored in local `operator-access.json` for the observer UI. Do not publish generated credentials.

From the N2A repository root with Harbor installed:

```bash
PYTHONPATH="$PWD" harbor run \
  --path runs/harbor/meeting-task \
  --agent integrations.harbor.mock_agent:N2AMockAgent
```

For the adjacent Harbor checkout, use its environment's `harbor` executable. The adapter runs for the complete scenario. The smoke task uses fixed automatic approval. The verifier collects frozen evidence from the N2A sidecar after `main` stops, then grades in a separate verifier environment. If the Agent exits early, collection marks the run failed. This mock integration tests the infrastructure; it is not a real Hermes/model benchmark. For real model inference use the new [Harbor/Hermes bridge](harbor-hermes.md); the legacy browser plugin remains separate.

## Validation

```bash
.venv-n2a/bin/python -m unittest discover -s tests -p 'test_n2a_service.py' -v
.venv-n2a/bin/python -m unittest discover -s tests -p 'test_task_package_evaluator.py' -v
python3 scripts/dev/build_infra_assets.py --check
npx tsc --noEmit
```

The local Harbor/Docker smoke run completed one trial with zero exceptions and reward 1. Its artifacts are under `runs/harbor-jobs/n2a-smoke-01/` (ignored experiment output). This verifies the infrastructure with a deterministic Agent and automatic approval, not real-model performance.

## Typed event input and test studio

Scenario v2 now supports `mode: silence | notify | message` and event types `user.api`, `user.message`, and `user.proposal.decide`, in addition to App receive/post events. Legacy notify is accepted only without mode. The complete schema is task_packages/schemas/scenario.schema.json; interaction-task is the executable eight-event example.

A `user.api` event applies a registered phone operation as the owner. A `user.message` event creates a direct input. A decision event takes `{target:{eventId}, decision, optionId?, comment?}` and selects the unique pending suggestion from that earlier event. Missing/ambiguous/not-actionable outcomes are saved and may be delivered as feedback. It does not require predetermined model output or runtime IDs.

User decision API parameters add optional optionId/comment. An approval without optionId executes the proposal’s default actions, including when alternate options exist. An explicit optionId executes only that option; unknown option IDs are rejected. `execution.decisionFeedback` defaults to true for manual/fixed-policy choices; explicit decision events use mode. Feedback is a new turn, not a duplicate finish of the original turn. Default sequential advancement also waits for queued feedback.

`userPolicy` accepts `manual`, `inactive`, `approve`, and `reject` at creation and through operator-only `run.policy`. `manual` allows manual approvals and scripted decisions. `inactive` (Studio: “无操作（通知堆积）”) disables fixed-policy decisions and skips every scripted `user.proposal.decide`, including silent decisions, while incoming events and Agent processing continue. Pending proposals remain pending and notifications are not dismissed by this policy. Explicit manual decisions remain available and send normal feedback. Scripted `user.message` and `user.api` events retain their existing behavior. `waitForPendingProposals` and the run deadline still govern final closure; this mode does not extend the session or suppress Agent-authorized notification operations.

New decisions record `decisionSource: manual | scenario | policy`. When a script selector has no pending candidate but matches a manually decided proposal (including a failed execution after approval), the script event is skipped instead of sending a misleading `not_found` decision to the Agent. A genuinely unmatched or ambiguous selector retains its existing behavior; a newly pending proposal remains actionable. Skipped events record `outcome: skipped` and `decisionResult.status: skipped`, with reason `already_decided` or `user_inactive`, no `turnId` or `notificationId`, and a normal audit/checkpoint. They satisfy event dependencies and do not duplicate manual feedback or retry actions. On `scenario.next` and automatic delivery, consecutive skipped decisions are consumed in the same transaction, followed by the next real event or existing waiting gate; the response adds ordered `skippedEvents` receipts. Skipped events do not impose their own `delayAfterMs` on the next event, while the delay before the first skip, dependencies, active-turn/input gates, source scheduling and deadlines remain in force. Manual approval itself never advances the scenario. Studio also continues confirmed skip responses from older frozen runtimes, waiting through an explicit `delay` until the next event; changing jobs or cancelling the operation ends this continuation, and uncertain/failed requests are never retried. Existing frozen runtimes keep their original behavior. See [ADR 0012](../engineering/decisions/0012-inactive-user-decisions.md).

Operator-only APIs include scenario.inspect, debug.audit and events.snapshots. A run explicitly created with debug=true additionally accepts debug.api `{method,params}` and debug.event `{event}`. Injected events receive IDs/timestamps and are recorded separately from the frozen scenario. `run.finish` requires all events to have been delivered and all turns/proposals resolved; for a dynamic script task it also rejects while a decision point is open or a plan is waiting or running. `run.abort` can interrupt a run immediately: it records phase failed and aborted=true, fails queued/running turns, disables scheduling and rejects subsequent writes. Repeated abort is safe. It does not stop Docker itself; the Frontend Console host controls trial processes/containers and archives evidence. Agent tokens cannot call these APIs.

`events.snapshots` keeps its default full-list response. Operators can pass `{includeState:false}` to retrieve only checkpoint metadata, or `{seq:3}` to retrieve the full checkpoint with that sequence number as a one-element list (an unknown sequence returns an empty list). These options can be combined. `includeState` must be a boolean and `seq` a positive integer. Studio polls metadata and fetches individual checkpoint bodies on demand; older frozen Services can ignore these options without breaking the host's row filtering.

Studio uses saved final evidence for completed/failed trials when available, avoiding reads from a Service that may be shutting down. An interrupted HTTP response is a transport error, not evidence that the experiment failed. The client rejects incomplete bodies and never automatically replays a write. A temporary browser polling warning clears after the next complete successful refresh; action errors and recorded experiment failures retain their own independent state.

The [Harbor scenario studio](harbor-hermes.md#real-harbor-scenario-studio) launches actual containers and displays live state, inputs, API calls and per-event snapshots. It is separate from the legacy admin.html simulator.


Visual user delivery is optional (`Runtime.create(..., user_input_mode="visual")`; Studio enables it). `user.message.send` is operator-only and takes `{id: interactionId, content: exactFrozenContent}`. `system.snapshot.userMessageInteractions` records pending/sent/cancelled interactions; these are not exposed to the Agent before send. A visual message uses a before_input checkpoint before delivery and after_event only after send. Retries are idempotent, pending interactions gate advancement/completion, and abort/timeout cancels them. Direct mode retains the browser-independent behavior.


## Live phone-owner commands

`user.message.submit` is an operator-only endpoint for text typed in the Xiaoyi conversation, a pending notification suggestion, or the Action Board. It works in **normal and Debug** trials, once the worker is ready and the run is `ready` or `running`. A queued/running Agent turn does not block submission; the existing worker processes inputs serially. Preview and archived/terminal runs remain read-only. A pending scripted visual message must finish sending first.

```json
{"method":"user.message.submit","params":{"requestId":"client-generated-uuid","content":"Please change the reply to tomorrow afternoon.","context":{"source":"notification","proposalId":"proposal-…","expectedVersion":1,"optionId":"optional-choice-id"}}}
```

For standalone commands use `context: {"source":"assistant"}` or `{"source":"board"}`. `content` must be nonblank and at most 10,000 characters (outer whitespace is trimmed); `requestId` is required (up to 128 characters). The response is `{inputId, turnId}`. A retry with the same ID and identical content/context returns the original receipt across restarts; conflicting reuse is rejected. The server validates the referenced proposal/version/option and captures its actual notification and action draft, rather than accepting a client-authored snapshot. A command on a pending suggestion sets `needsReview=true`, blocking approval of the previous draft until the Agent updates or cancels it. For `context.source="notification"`, the same transaction also dismisses the referenced notification and marks the proposal `notificationDismissed=true`. The proposal remains available on the Action Board while the command is processed. At successful turn completion, an updated/new actionable pending proposal clears this flag and produces one fresh `kind="confirmation"` notification with its `proposalId` and `turnId`. Intermediate drafts and unchanged stale drafts awaiting review are not pushed. The original App push retains its stored dismissed/read state, but the phone displays its actual message as context above the latest pending suggestion. This context does not replay a heads-up. Replacement proposals inherit the server-captured original App notification ID, so source grouping survives replacement and repeated commands. Repeated completion/polling does not duplicate delivery; a subsequent card command dismisses the confirmation until its new draft is ready. Approval, rejection or cancellation dismisses the confirmation. Validation/transport failures preserve the visible card and input draft. Submission itself never approves or executes actions.

Each accepted command adds one `user_message` inbox entry and one queued turn, an audit record and an `after_event` snapshot, without advancing the frozen scenario index or creating a push notification. `receipts[].dynamic=true` and `interactiveMessages` in state/export identify runs with extra human input; distinguish these interactive runs from unmodified benchmark replays. `debugActions` stays unchanged. The normal reply remains in Xiaoyi without navigating away from the notification surface. Pending approval is an attention state and creates a confirmation notification when the command turn finishes. Failed or timed-out notification commands create one deduplicated attention notification; ordinary completion without a pending approval remains quiet. User-authored text is not replayed by the typing simulator. Scripted `user.message.send` retains its exact-content contract.

In the model context, these commands use `{kind:"n2a.user_message", content, context}`; only `content` is the owner's instruction. `context` is an observation of the referenced App/suggestion, never additional authorization. Frozen scripted messages without a reference keep their existing plain-text representation. This endpoint is not registered as an Agent tool.

The phone notification projection retains incoming sources during their queued/running notification turns, even if the Agent dismisses them before creating a suggestion. The same source remains above any visible pending suggestion, even if `notifications.dismiss` was called by the Agent or an older proposal sharing that source completed. An in-flight card command still hides its entire group; approval also removes the group. No source body is invented and these display rules do not mutate notification storage.


## Coordinated event-boundary restore

New live Hermes runs expose `before_event` snapshots with a `restorable` flag in
`events.snapshots`. Operator-only `operator.rollback({seq})` freezes admission,
then the resident driver restores the native Hermes transcript before committing
the saved environment. This is an idle-boundary operation, not a tool exposed to
the model. Agent runtime coordination uses `agent.runtime.checkpoint`,
`agent.runtime.restored`, and `agent.runtime.restore_failed`; these methods are
not in the native tool catalog. Failed restores remain fenced in `restoring` and
can retry the same snapshot. Clock budgets are rebased; simulated time is restored.
Pre-restore environment and agent logs are archived separately. Real calls after
a checkpoint prevent rollback. Archived runs and non-Hermes agents support viewing
snapshots, not coordinated restore. Native transcript compaction can invalidate an
older boundary; a mismatch fails explicitly rather than dropping context.

Restore-point storage (2026-11-20). Each restorable boundary saves the environment
(state, configuration, NPC runtime, native checkpoints) as a copy, but not the run's
histories: `audit`, `eventSnapshots` and `scriptPlans` are saved as their length plus
the last entry's `revision`/`seq`/`planId` (`scriptPlans` entries without an outcome
are copied, because they still change), and `checkpoints`/`rollbackPoints` as their
keys plus each value's `auditSeq`/`revision` (values without one are copied). A
restore rebuilds the saved bundle from the current histories; `operator.rollback`
refuses before fencing if they no longer match (`This checkpoint's history is no
longer in the run`). Before, every point copied all earlier history, so the run file
grew with the square of the run length: a demo run reached 38 MB after 21 points and
spent about 2 s per commit (load plus serialize); the same run converted is 6 MB and
0.3 s. Points saved before this change hold full copies and still restore.
## Source-linked overview briefings (2026-11-06)

`agent.briefings.list {}` returns the current presentation subjects. `agent.briefings.upsert` accepts `key`, `expectedVersion` (0 for a new subject), `domain` (`work`, `life`, `travel`, `following`, `finance`), `title`, `conclusion`, `basis`, `next`, `validUntil` (ISO time with timezone), and 1–8 `sources` of `{kind,id}`. Kinds are `notification`, `calendar`, `proposal`, `email`, `observation`; each ID must exist in current state. Optional `followupId` must reference an actual scheduled follow-up. Upserts require an active Agent turn and are audited under the normal write transaction.

A run has at most 48 subjects. Validity must end within seven simulated days. Identical payload retries at the current or immediately previous version are idempotent; changed content requires the current version. Source fingerprints exclude read/dismissed flags; relevant content changes or validity expiry produce `stale:true` on reads/snapshots. Old runs without `briefings` read as empty. No business writes, notification or wake-up is implied. Text remains model interpretation, not a verified outcome. Existing proposal/actionResults contracts are unchanged; no model prose becomes an executable action.

See [ADR 0002](../engineering/decisions/0002-source-linked-briefings.md) for scope and limitations. This is not the proposed full Matter/Agreement coordinator.

## Fixture observations and simulated Feishu

The `luma-world-task` package adds `context.observations.list`, which returns versioned snapshots with observation time, validity expiry, fixture provenance and a runtime-computed stale flag. Schema and mutation boundaries are documented in the [observations API reference](observations.md). Agent reads do not fetch external data or mutate observations. `feishu.chats.list` and `feishu.messages.list` read task-local conversation state. `feishu.messages.send` is a proposal action and requires the existing operator decision with `expectedVersion`; its simulated result is saved in run state and the action receipt.

Atomic proposal `messageEdits` now supports `feishu.messages.send` content in addition to WeChat and email message bodies, subject to advertised UI capability and existing version checks. No chat ID or non-message action field is editable this way. These are optional task fields and methods; existing packages remain readable. The `news-corpus.json` authoring corpus is excluded from frozen runtime inputs; the task provides 50 selected stories despite its authoring metadata referring to 1,208 records. This does not represent Agent processing of the larger corpus.
### Internal turn claim correlation

`agent.turn.next` optionally accepts `requestId` (nonblank string, at most 100 characters). It is stored with a newly claimed turn. Internal `agent.turn.recover({requestId})` reads the exact committed active claim without ticking, writing, extending deadlines or claiming another turn; unknown IDs return null, closed/expired/finished claims reject. Authentication and mock/external ownership remain in force. This is an adapter protocol, not a model-facing tool. See [ADR 0003](../engineering/decisions/0003-readonly-claim-recovery.md).

### In-place interaction context (v1)

`system.snapshot.uiCapabilities.interactionContext = 1` advertises the optional `context.interaction` envelope for `user.message.submit`. It carries a bounded list of visible notification IDs, optional focused ID, surface/modality and parent user-message turn ID. Server-captured objects are observations, not authority. `agent.interaction.respond` is retained only for legacy clients and historical records, excluded from new model tools and Debug. The bridge stores ordinary final replies as `turn.finalResponse`; no feedback tool call is required. Legacy feedback still has no execution or push effects. Full schema, lifecycle, compatibility and limitations: [in-place commands](inline-command.md). Existing proposal-specific version/dismissal rules and operator-only submission remain unchanged. Hermes normal completion alone cannot classify a question as resolved.

## Mainline/UI compatibility (2026-11-11)

The UI merge retains unified calendar queries, native event rollback, real-phone transport and the original full phone API catalog. New observation/briefing fields and UI metadata are additive. Fixture Feishu uses the existing paged phone response; see [observations](observations.md). Read-only snapshot directories retain native boundary/idle metadata so their `restorable` flags match full reads. A pending native restore takes precedence over empty-turn polling, and claim recovery cannot admit work while restoring. The worker still restores native history before committing the saved environment.


## Optional UI synchronization (2026-11-12)

All new Feishu state uses native `phoneApps.feishu`; root fixture seeds are converted once at package import, preserving identifiers and rejecting two authorities. Incoming events and approved sends use the same App state and paged API. The UI is a read-only presentation consumer; switching does not alter task/model/authorization identity. The default Agent prompt no longer globally requires briefing publication. Unified calendars, official DeepSeek routing, native event restore and correlated claim recovery retain their existing contracts. See [ADR 0009](../engineering/decisions/0009-optional-ui-native-state.md).

## Copyable briefing source references (2026-11-13)

New Runtime responses include a `sourceRef` object, already paired as `{kind,id}`, on notifications, calendar events, emails, proposals and fixture observations. This covers turn notifications, list/get responses, proposal writes/decision feedback and source-backed inline-command context. Supported direct calendar/email writes also return their reference. Copy the complete object into `agent.briefings.upsert.sources`; do not derive the kind from an ID prefix. For example, a WeChat message's `id: "message-…"` differs from its associated `sourceRef: {kind:"notification",id:"notification-…"}`.

WeChat history and last-message responses provide a reference only when exactly one actual WeChat notification matches `sourceMessageId`; absent or ambiguous associations are left without a reference. This includes historical or sent messages without notifications. An approved outgoing reply can instead be grounded in the actual proposal reference and its `actionResults`. A pending proposal reference does not prove execution. No message-to-observation alias, guessed ID, automatic retry or silent substitution is introduced.

References are response metadata, not persisted source fields. Original state, audit receipts and fingerprint inputs remain unchanged. Existing exact-ID validation, version checks, expiry, stale-source handling and permissions remain in force. Old consumers may ignore the added field; manually supplied valid `{kind,id}` still works. The shared Agent protocol and native briefing description explain copying references. Frozen experiments keep their original Runtime and Agent; start a new experiment to use this change. Source references reduce avoidable argument errors but do not guarantee model correctness or fact-check a briefing.

## Follow-up registration beyond scenario end (2026-11-13)

`agent.followups.schedule` accepts any representable future simulated ISO time with timezone, including after the last scenario event. It preserves the requested time; it no longer rejects a next-morning follow-up merely because the notification stream ends tonight. Past/current times, missing timezones, conflicting idempotency keys, extra fields and the existing 100-follow-up/run limit retain their checks.

Registration is a saved intent, not delivery or execution. Scheduling does not extend task deadlines or the scenario lifecycle. In-lifecycle due work continues to wake the Agent under the existing scheduler. Work beyond the run may remain `scheduled` in the final state and is not treated as a failed tool call or silently moved earlier. No background worker or post-run delivery guarantee is added. The shared Agent prompt and native tool description explain this distinction.

This applies to newly exported experiments; frozen experiments and historical results keep their original validation. New and old tool-failure counts have different admission rules. Source references, approval, business receipts, scenario events and evaluation inputs are unchanged. See [ADR 0011](../engineering/decisions/0011-followup-registration-lifetime.md).

## Main integration (2026-11-15)

The combined source preserves main `75e85ac1` (voice input, continuous overview/source wallpaper, live phone clock, rollback/fork controls and the legacy feedback-tool removal) and local `10880a82` (notification streams, distinct avatars, source-linked processing/Now, concise live progress with correction history, copyable source references and future follow-up admission). UI identity is `2026.11.15.1`; original presentation remains the compatibility default.

New Agent catalogs continue to exclude `agent.interaction.respond`; the protected legacy HTTP endpoint remains. Ordinary final replies, source briefings and existing business receipts retain their separate roles. In realtime mode a future registration can wake when the run's live clock reaches it; a completed run does not stay alive or advance merely because a follow-up exists. Active voice capture/transcription protects continuous notification following, alongside existing draft/keyboard/user-input checks; explicit manual steps retain their foreground behavior.

Calendar queries still return all accounts together; official DeepSeek routing, native rollback and seeded continuation remain. Follow-up admission is documented as ADR 0011, leaving main's ADR 0010 phone-clock identity intact. Generated catalogs/downloads and document translation hashes are rebuilt from the combined contracts. Frozen experiments and deployed services are not upgraded by this source merge. See the [integration record](../../../planning/2026-11-15/main与本地通知流整合.md) for actual test scope; earlier browser/model evidence remains historical.

## Dynamic script tasks

Status: implemented locally (2026-11-17), unreleased. Deterministic tests use stubbed model responses. Real-model rehearsals so far: the planner and script NPCs on OpenCode Go deepseek-v4.1-flash with the mock Assistant (2026-11-18), the planner on Claude through the external Agent SDK worker with the mock Assistant (one run, 2026-11-19), and three Studio runs with the real Assistant, none of which reached `completed` (see below). Decision record: [ADR 0015](../engineering/decisions/0015-dynamic-demo-script.md). Chinese authoring guide: [Harbor handbook](../../infra/content/harbor.md).

A task whose `task.json` sets `script` (exactly one of `scenario` and `script`) is authored in YAML and compiled at load time into an ordinary scenario v2 plus a frozen `config.script` (people, pacing, author metadata). `scenario.inspect` returns that frozen compiled scenario. The live, plan-edited timeline is `state.script`; delivery, completion and rollback use it. Other tasks have no `script` field and are unchanged.

### Demo clock

`Runtime.create(..., clock_mode="demo")` / `--clock-mode demo` (also accepted by `export_n2a_harbor.py`) stores `state.clock = {mode: "demo"}`. Phone time does not flow; delivering an event moves it to `max(current, event.at)`. From the second event on, delivery is paced in real time after the Assistant is idle (no queued/running turn; idle = later of the last delivery and the last turn's `finishedAt`).

The pacing target is what is actually delivered next (`Runtime.demo_target`): a live source due no later than the next scripted event — an Agent follow-up, a legacy NPC reply or a service notice (`source_time`) — is delivered first, so the target is `{kind: "source", eventId: null, toSimAt: <its time>}`; otherwise `{kind: "event", eventId, toSimAt: event.at}`. Legacy NPC replies after the last scripted event are paced the same way. Script NPC messages are delivered by the NPC runtime, not by this path, and advance time by 2 minutes each.

| Gap from current simulated time to the target | Delivery |
| --- | --- |
| ≤ `same_scene_gap_minutes` (30) | wait `same_scene_delay_ms` (3000) → `{waiting: "delay"}` meanwhile |
| larger (scene change) | 1. **Wait for the owner**: while any proposal is `pending`/`executing` or a script NPC job is queued/running, record `ownerWait` and return `{waiting: "owner", pendingProposals: n, npc: bool}`. 2. Set a transition `{kind, eventId, fromSimAt, toSimAt, startedAt, durationMs}`, wait `transition_ms` (3500) → `{waiting: "transition"}`, clear it, deliver |

The values come from the script's `pacing` or these defaults (`owner_wait_ms` 300000 is the fourth key; the reference `demo-wang-meeting` task sets `transition_ms: 5000`). Two more keys apply only to manual steps that planned (2026-11-19): `plan_review_ms` (6000) and the boolean `show_plan_changes` (`true`); all other keys are non-negative integers. Runs whose frozen `pacing` predates a key use its default. The transition and owner wait are stored in `state.script.{transition, ownerWait}` for script tasks and in `state.clock.{transition, ownerWait}` for non-script demo runs. A transition is withdrawn as soon as a new Agent turn is queued (for example an NPC reply arrives during it) and announced again from the new time once the Assistant is idle; a transition or wait for a different target, or from a different current time, starts afresh.

`ownerWait = {kind, eventId, fromSimAt, toSimAt, since, limitMs, proposalIds, npc, proceeded}`. It ends when nothing is pending (the scene change then starts its transition), when the operator calls `script.pacing.proceed`, or after `limitMs` (`owner_wait_ms`), audited as `script.pacing.proceeded` with `by: "timeout"`. The cap exists because nothing else bounds the wait: the decision timeout only covers an open question, proposals do not expire, and the run's `timeoutMs` (2 hours for the demo task) would end the run as `timeout`. Same-scene deliveries never wait for the owner. Event and realtime clocks and non-script tasks are unchanged. While a recorded wait would only repeat itself (same proposal set and NPC state, same target, below the limit, Assistant idle), `tick()` takes its lock-free fast path instead of a write transaction.

### Manual steps (`scenario.next`, 2026-11-19)

Decision: [ADR 0013](../engineering/decisions/0013-manual-step-planning.md). The operator's 执行下一个 (`scenario.next`) is a **manual step**; 连续运行 (`scenario.start`) keeps the pacing above. Event/realtime runs without a script deliver as before (one `deliver()` call). For script runs (any clock) and demo-clock runs the step is kept in `state.script.step` (script) or `state.clock.step` (non-script demo) as `{id, requestedAt, fromSimAt, planId}` and `tick()` carries it to the delivery, so one click delivers exactly one event or live-source batch without a second click.

1. **Refused without queuing** (the click returns the reason, nothing is stored): visual user input pending (`user_input`), simulated user waiting (`simulated_user`), any queued/running Agent turn (`agent_turn` — never delivered while the Assistant is mid-turn; Studio disables the button then), an open question on a non-demo clock (`decision`: answer it on the phone or use 当作没回复; the demo clock never refuses a click for a question, see below), nothing left to deliver (`events_delivered`). A click while a step is already pending only reports its current wait.
2. **Plan first, if due.** Script runs with pending scripted events plan before delivering when the owner interacted with the Assistant since the last plan started, or a question was resolved while stepping manually. "Interacted" means: a message to the Assistant through `user.message.submit` (turns with `source: "manual"`, including messages about a suggestion or notification), or a suggestion the owner approved or rejected (`proposal.decision`; approving a drafted reply is how the owner answers in a chat the Assistant drafted). Owner messages typed directly into WeChat/SMS without the Assistant, scripted `user.message.send` and Agent follow-ups do not count. Amended 2026-11-19 (ADR 0013 Amendment 4): a message a script person (`people`) wrote to the owner through the NPC model — a finished NPC job of that person, i.e. a reply or an `npc` event that sends — also counts; authored fixed-text `wechat`/`sms`/`email` events do not. The baseline (`state.script.interactionBaseline = {messages: [turnId], decided: [proposalId], npcMessages: [jobId]}`) is taken when any plan starts running (`waiting_quiet → running`); a baseline without `npcMessages` (written before the amendment) treats existing NPC messages as seen. If a script person's NPC job is queued or running at the click (the click first queues replies to owner messages the tick has not seen), the step does not decide yet: it is stored with `settling: true` and returns `{waiting: "npc"}`; once no such job is pending (written or failed) it computes the reasons, requests the plan if any, and audits `scenario.step.settled {stepId, planId, reasons}`. The order of a step is settle → plan → review (Amendment 2) → jump → batched delivery (Amendment 3). The plan's `trigger` is the deferred question's `eventId`, otherwise `"step"`, and `planning.reasons` lists `{type: owner_message, turnId}`, `{type: proposal_decided, proposalId, decision}`, `{type: npc_message, jobId, npcId}` and `{type: decision_resolved, eventId, by}`. The click returns `{waiting: "planning"}`; under the demo clock the phone is covered with `transition = {kind: "planning", eventId: null, fromSimAt: now, toSimAt: now, startedAt, durationMs: null}` (正在安排剧情…), which a new Agent turn does not withdraw. Nothing is delivered until the plan is applied or fails (model error, validation, 90 s, or the 105 s rule); a failed plan delivers the unchanged script. A plan already requested in continuous mode also completes first. With no reasons the click delivers without planning.
2a. **Show what the plan changed (demo clock, amended 2026-11-19, [ADR 0013 amendment 2](../engineering/decisions/0013-manual-step-planning.md#amendment-2-2026-11-19-show-what-the-plan-changed-before-the-jump)).** When the step's plan (`step.planId`) has finished — applied or failed — and before step 3, the step sets `transition = {kind: "review", planId, planStatus: applied/failed, changeCount, eventId: null, fromSimAt: now, toSimAt: now, startedAt, durationMs}` (replacing the planning cover), audits `scenario.step.review {stepId, planId, durationMs}` and returns `{waiting: "review"}` until `durationMs` has passed; then it clears the transition, sets `step.reviewed = true` and continues. `durationMs = plan_review_ms + 1500 × max(0, changes − 3)`, at most 9000 more. Studio's phone overlay shows 剧情已调整 (the plan's `summary` and one line per entry of `plans[].changes`, at most six on the phone), 剧情无需调整 (no changes) or 按原剧本继续 (failed, with the reason). With `show_plan_changes: false` there is no review and the planning cover goes straight to step 3. A new Agent turn does not withdraw the review; `scenario.pause`, `scenario.start` and rollback clear it with the step. While it only waits for time, `tick()` takes the lock-free fast path (`Runtime.step_reviewing`). Continuous delivery has no review.
3. **Pace under the demo clock.** Any forward jump of at least one simulated minute (`STEP_MIN_JUMP_MS`) shows the normal transition for `transition_ms`, regardless of `same_scene_gap_minutes`; smaller jumps deliver at once (no `same_scene_delay_ms`). A manual step never waits for the owner (`ownerWait` is cleared; pending suggestions stay pending). The general `delayAfterMs` gate, dependencies and a new Agent turn (which withdraws an event transition, announced again once idle) still apply and keep the step pending.

**Decision points do not apply to manual demo steps (amended 2026-11-19, [ADR 0013 amendment](../engineering/decisions/0013-manual-step-planning.md#amendment-2026-11-19-decision-points-do-not-apply-to-manual-demo-steps)).** With the demo clock and `auto` off, a delivered event's `await` opens no question (no `script.await.opened`, no timeout, no `decision` refusal, no `deferred` resolution); `world_work_due()` and `script_tick()` ignore `script.await` in this mode. A question left by continuous delivery is set to `null` when the operator clicks 执行下一个 or calls `scenario.pause`, audited as `script.await.dropped` `{eventId, status, resolution, by: "step" | "pause"}`, unless it is resolved and its plan is already requested (that plan records it as before). Both also clear `ownerWait`. Planning on a click is decided only by the interaction rule in step 2, so `trigger` is `"step"`. After `scenario.start` questions open again for events delivered from then on, each with its full `awaitTimeoutMs` from `openedAt`. The `await` schema, `script.await.*` methods (which report "No open decision point" in this mode) and the realtime/event clocks are unchanged.

**Invisible events never take a click of their own (amended 2026-11-19, [ADR 0013 amendment 3](../engineering/decisions/0013-manual-step-planning.md#amendment-3-2026-11-19-invisible-events-ride-with-the-next-visible-delivery)).** In script runs with the demo clock and `auto` off, an *invisible* event is a `wechat.receive`/`sms.receive`/`email.receive` with `mode: "silence"` (author `silent: true`: it lands in the App without a notification and starts no Agent turn) or an `npc.act` whose `meta.source.send` is `false` (a private note). When the next pending event is invisible, the step takes it and the following invisible events in script order, stopping at the first visible event, before the first one due at or after the earliest live source (`source_time`), or at the end of the list. That run is delivered in the same click as the next visible delivery: the visible scripted event, or a live source due no later than it. Pacing (step 3) announces the visible delivery's time (`transition.eventId` is the visible event; for a trailing run with nothing visible left, the last invisible event), and nothing lands before the plan (step 2) is applied or fails, its review (step 2a) ends and the transition ends. Then each invisible event is applied in order through the normal delivery path: phone time moves to its own `at`, its receipt (`silent` / `noted`), NPC private note, `event.delivered` or `npc.noted` audit, restore point (with rollback enabled) and capture are recorded per event; the visible delivery follows. If the visible delivery is a live source whose NPC reply is not ready, the step waits (`npc`) before applying any of the run. The click's result is the visible delivery plus `receipts` listing every receipt of the click in order, and `scenario.step.ended.eventIds` lists all of them. When only invisible events remain, one click delivers them all and the run completes as before. Nothing is batched when a candidate has `dependsOn`, `delayAfterMs` or `advanceWhen`, or is due after the visible event; the step then delivers one event as before. Silent `npc` events that still send (`send` not false) are visible for this rule (their reply is a later delivery of its own). 连续运行, the realtime/event clocks and non-script runs are unchanged.

The step ends when something is delivered (audit `scenario.step` at the click, `scenario.step.ended` with the delivered event ids), or when a wait that needs the operator appears (also `scenario.step.ended`, with the reason). `scenario.pause` withdraws a pending step and its transition (a requested plan still completes); `scenario.start` replaces it with continuous delivery; rollback clears it. A question resolved while stepping manually keeps `await.status = "resolved"` with no plan (audit `script.await.resolved` with `deferred: "step"`); the next click plans it, or `scenario.start`/the next auto tick requests the plan, so continuous mode keeps its plan-after-resolution behavior. Between clicks the demo clock stays frozen: nothing advances it except a delivery and script NPC replies (+2 simulated minutes per message, delivered as soon as the NPC answers the owner, without a transition). The realtime clock is unchanged and keeps flowing (follow-ups and legacy NPC replies arrive by themselves); Studio labels the choices 实时（时间一直走） and 演示（点一步走一步） and defaults script tasks to the demo clock.

### Idle ticks in NPC and script runs (2026-11-19)

`tick()` runs about every 200 ms. NPC and dynamic-script runs used to take its write transaction on every call, re-encoding the whole evidence bundle under the run lock. With a real Assistant the bundle reached 22–28 MB, an idle tick took 1.3–1.6 s, and Agent calls (checkpoint, `agent.turn.next` / `agent.turn.recover`) timed out after 30 s; two Studio runs died that way. The lock-free fast path now also covers these runs. `Runtime.world_work_due()` decides whether NPC or script work needs a write: the NPC runtime is not initialized yet, a new owner message needs an NPC reply, an open question has timed out or has a resolving signal, a plan waits for quiet and no turn or visual input is active, or a running plan is past the stuck limit. "All events delivered and no legacy NPC reply due" counts as nothing to deliver. Completion is not attempted while NPC jobs are queued/running, proposals are pending/executing under `waitForPendingProposals`, or the script is busy. Judge, simulated-user, NPC and scheduler pollers read the cached observation, and `npcs.claim` returns early without a queued or running job. Measured on copies of real bundles: idle tick 1.27 s → 0.008 s (22 MB); tick 1.6 s → 0.008 s and `agent.turn.next` 1.6 s → 0.016 s (27.8 MB). Not fixed: before the last event, ticks during pacing, dependency and transition waits still take the write transaction and remain slow (these last seconds). The demo-clock owner wait, which can last minutes, uses the fast path (`Runtime.demo_owner_held`, 2026-11-19). Tests: `test_idle_ticks_skip_write_transactions_but_still_see_new_work`, `test_idle_ticks_after_the_last_event_skip_write_transactions`, `test_scene_change_waits_for_pending_proposals_without_write_ticks_and_operator_proceeds`.

### Snapshot `script` field

Operator `system.snapshot` returns `state.script` unchanged plus `serverNow` (service wall-clock ms) for countdowns and `people` (display names for the Studio event calendar). Agents cannot read it.

| Field | Meaning |
| --- | --- |
| `events` | Whole timeline (delivered + pending v2 events); `state.index` still counts delivered events |
| `meta[eventId]` | `kind`, author-format `source`, `mustKeep`, `notes`, `await` (`question`, `resolvedWhen` in author format), `origin` (`author` / `event_schedule_agent`), `reason`, `planId`, `changes[{planId, reason, before}]` |
| `removed` | `[{event, meta, planId, reason}]` events removed by a plan |
| `awaitTimeoutMs` | Decision timeout, default 300000 |
| `await` | `null` or `{eventId, question, resolvedWhen, openedAt, openedSimAt, status: open/resolved, baseline, resolution: {by: signal/timeout/skip, signal, at, simAt}}` |
| `planning` | `null` or `{id, status: waiting_quiet/running/applied/failed, trigger, requestedAt, startedAt, finishedAt, summary, rounds, failure: {code: timeout/rounds/model/validation, message}}`; plans requested by a manual step also carry `reasons` (see [Manual steps](#manual-steps-scenarionext-2026-11-19)) |
| `plans` | Finished plans: the planning record plus `ops[{op, id, reason}]`, `await` (a copy of the question it followed), `simAt` (phone time when the plan ended) and `changes` — for applied plans the net change per touched event `{op: add/update/remove, id, kind, who, reason, before, after}` (`before`/`after` are author-format sources or `null`, `who` the sender/actor display name or app id; events added and removed, or changed back, within the plan are left out; sorted by event time), `[]` for failed plans. `simAt` and `changes` are absent before 2026-11-19; the `script.plan.applied` audit carries the same `changes` |
| `transition` | `null` or the current scene transition `{kind, eventId, fromSimAt, toSimAt, startedAt, durationMs}` (`kind`/`durationMs` absent in runs created before 2026-11-19); `kind: "planning"` (with `durationMs: null`) covers a manual step's plan; `kind: "review"` (with `planId`, `planStatus`, `changeCount`) shows the finished plan before the jump |
| `step` | `null` or the pending manual step `{id, requestedAt, fromSimAt, planId}` (absent before 2026-11-19), plus `reviewed: true` once its plan review has been shown or skipped |
| `interactionBaseline` | `null` or `{messages, decided, npcMessages}`: owner interactions and script NPC messages (NPC job ids) already seen by the last plan; `npcMessages` since 2026-11-19 |
| `ownerWait` | `null` or the scene change waiting for the owner (see [Demo clock](#demo-clock)) |
| `nextDynamicId` | Counter for `D01`, `D02`, … |
| `serverNow` | Snapshot-only; real ms at the service |
| `people` | Snapshot-only (2026-11-19): `{personKey: {name}}` derived from the frozen script configuration, not stored in run state; absent in older snapshots and in `final_snapshot.json` |

A delivered event with `await` opens a question (except while stepping manually on the demo clock, see [Manual steps](#manual-steps-scenarionext-2026-11-19)); while open, `scenario.next`/auto delivery returns `{waiting: "decision"}`, and while a plan waits or runs it returns `{waiting: "planning"}`. NPC replies and Agent turns continue. `owner_replied: <person>` resolves on a WeChat/SMS message sent to that person after the question opened; `proposal_decided: <eventId>` resolves when a proposal whose `eventId` or `updatedByEventId` matches is approved or rejected.

### Operator methods

| Method | Parameters | Behavior |
| --- | --- | --- |
| `script.await.configure` | `{timeoutMs: int}`, 30000–3600000 | Sets `awaitTimeoutMs` (used by continuous delivery; manual demo steps open no questions); an open question's deadline becomes `openedAt + timeoutMs` immediately. If that deadline has already passed, the question resolves as `timeout` in the same call. Returns `{awaitTimeoutMs}` |
| `script.await.skip` | `{}` | Resolves the open question as `skip` ("treat as no reply"); error if none is open. Returns the resolved `await` |
| `script.pacing.proceed` | `{}` | Demo clock only (script or non-script run): lets the scene change that is waiting for the owner start now. Marks `ownerWait.proceeded = {by: "operator", at}` and audits `script.pacing.proceeded`; the next delivery starts the transition. Error if nothing is waiting. Returns the wait record |
| `script.plans` | `{}`, read-only | Plan logs from the evidence bundle: input record, each round's tool calls and results, protocol/model/system prompt, final outcome (`applied` / `failed` / `discarded`) |

All require the operator role. The `script.await.*` methods and `script.plans` reject non-script runs; `script.pacing.proceed` rejects runs without the demo clock. Studio forwards the three writes as controls and `script.plans` as a read; its script panel shows "等待陈明处理 N 条建议" with a 跳过等待 button while a scene change waits, and the phone shows a full-screen transition overlay.

### External planner methods

Available only when the service runs with `N2A_SCHEDULER_PROTOCOL=external`, otherwise `400`. Callers: the operator, or the planner credential (`Authorization: Bearer <N2A_PLANNER_TOKEN>`, set in the service environment). The planner credential is refused (`403`) for every other method and every operator endpoint; the Agent token and the mock worker are refused for both methods.

| Method | Parameters | Behavior |
| --- | --- | --- |
| `script.plan.claim` | `{}` | Ticks the run, then returns the frozen claim for the running plan (`{runId, planId, owner, world, draft, nowSim, people, zone, script}`, the same input the in-service thread receives) and records `planning.claimedAt`. Claiming the same running plan again before it has a result returns it again (rebuilt from the current world; the first claim's `claimedAt` and logged input stay), so a worker whose claim response was lost can still plan it (since 2026-11-20; before, it got `null` and the plan ran out the 105 s limit). Returns `null` when no plan is running, the run is not running/playground, or the plan already has a result |
| `script.plan.submit` | `{planId, result}` | `result`: `outcome` `finish` (with the claimed `draft` object, `summary` 1–1000 characters) or `failed` (with `code` `timeout`/`rounds`/`model`/`validation` and `message` ≤2000 characters); optional `rounds` (≤32 objects), `protocol`, `model`, `system`, `metrics` (object ≤20 KB); no other fields; whole result ≤600 KB. Rejects an unknown or unclaimed `planId`, a draft from another plan and a second result. Otherwise passes the result to the same commit as the in-service planner: the whole draft is re-validated in one transaction and applied atomically, or the plan fails and the original script continues. Returns the plan record, or `null` when the plan was already closed (for example by the 105-second rule); that late result is logged as `discarded` |

A running plan records `executor` (`service` or `external`) and `claimedAt`. After 105 s without a result, the failure message says whether nobody claimed the plan (no external worker running) or a claimed plan returned nothing.

### EventScheduleAgent

A plan is requested when a question resolves during continuous delivery, or by a manual step (see [Manual steps](#manual-steps-scenarionext-2026-11-19)); it then waits until the world is quiet (no queued/running turn, pending visual input, simulated-user wait, outstanding or pending NPC work, ringing/connected call), then a scheduler thread runs it outside the run lock. NPC replies to new owner messages are queued before this check, so the message that resolved the question cannot make the world look quiet before its reply exists (fixed 2026-11-18: before, an owner's own message, or an approved proposal with decision feedback off, could start planning without the NPC's reply). Model settings: `simuser.settings('N2A_SCHEDULER', 'N2A_SIM_USER')`, protocols `responses`, `chat`, `anthropic` or offline `scripted` (commits without changes). `N2A_SCHEDULER_SESSION_HEADER` optionally names a header that carries the stable id `<runId>:event-schedule-agent` on every request of the run, for gateways that route and prompt-cache by session; OpenCode Go requires `x-opencode-session` and rejects requests without it (HTTP 400 `MissingSessionID`). Requests send `User-Agent: n2a-service/1.0`. With `chat`, an assistant message's `reasoning_content` (DeepSeek thinking mode) is sent back within the tool loop. With `anthropic` (Claude Messages API, `<base without /v1>/v1/messages`, headers `x-api-key` and `anthropic-version: 2023-06-01`), each round sends `{model, system, messages, tools: [{name, description, input_schema}], max_tokens: 16000}` plus `output_config: {effort}` only when `N2A_SCHEDULER_EFFORT` is set (`low`, `medium`, `high`, `xhigh` or `max`; no fallback to other prefixes; an unsupported value fails the plan as `model` before any request; ignored by the other protocols). No `thinking`, `tool_choice` or sampling field is sent, so current Claude models use their default adaptive thinking; `max_tokens` leaves room for thinking, which counts toward it. The history is append-only: the assistant `content` is sent back unchanged (thinking blocks with their signatures included), followed by one user message of `tool_result` blocks `{type, tool_use_id, content: <JSON result text>}`. This API-key path is kept as a fallback and is covered by stubbed tests only (no real Claude request yet); the chosen Claude setup is the external worker described below (`claude-sonnet-5-5`, effort `low`, host login). Script NPCs stay on their own `N2A_NPC_*` settings. The input's `decision` carries the raw `resolution` plus a plain `meaning` for `signal`, `timeout` and `skip` (for a manual-step plan without a question, `eventId`/`question`/`resolution` are null, `meaning` says that the operator is moving the story on after new owner–Assistant interaction and/or new messages from people, and `interactions` lists each owner message to the Assistant `{type: "主人对小艺说", time, content, reply, proposalIds}`, each decided suggestion `{type: "主人处理了小艺的建议", time, proposalId, summary, recommendation, decision, optionId, status, results[{method, params, status, error}]}` and, since 2026-11-19, each new script NPC message `{type: "人物发来消息", time, who, name, channel, content}` (also present in `record`) from `planning.reasons`). `calendar[]` is `{id, title, startAt, endAt, location}` with local times; before 2026-11-19 `startAt`/`endAt` were always null because calendar events store `startTs`/`endTs`; it states what happened and does not suggest what to change. The system prompt is generic (no hints for a particular script or branch; amended 2026-11-19 so that its background names the second reason for a call — a manual step after new owner–Assistant interaction or new messages from people — and its input description names `interactions`; amended again 2026-11-19 with a generic method step to keep promises: something a person said in the record they would do or answer by a time after now and no later than the last script event, not yet covered by a scheduled event, gets an `npc` event for that person at or before the promised time that reports the result in character, done or partly done; nothing is added when it is covered, kept, cancelled or no longer needed, and promises are not inferred from other people's words or guesses): background, how to read the input, a method (establish the facts, reason about the affected people, keep reactions proportionate, check the remaining events and change only what contradicts the record, leave the rest, send all edits and `script_finish` in one round), boundaries (do not do the Assistant's work or act for or against it, do not decide for the owner or present an undecided arrangement as settled, do not invent, keep the author's key facts unless the record contradicts them, no unprompted persona bottom lines, dates and weekdays relative to each event's own time) and tool usage (an `npc` event always sends, so instructions must not say "otherwise don't send"; no null fields in additions; results are only for catching errors). It was revised in four rounds on 2026-11-18 against defects found in rehearsals and offline replays; see the implementation record. It ends with a request to keep thinking short (no restating the script or record; note only the problems found and the intended edits); on 2026-11-18 deepseek-v4.1-flash ignored API reasoning-budget parameters, while this instruction cut one round from 23–62 s to 12–24 s with no quality loss seen on a small sample. Model-side tool names are `script_event_add`, `script_event_update`, `script_event_remove`, `script_finish`; logs use the dotted names. Tools edit a draft and are validated on every call: pending events only, `must_keep` (from the original meta) cannot be removed, at most 3 additions per plan, events added or changed by this plan must not be earlier than the current simulated minute, people/channels/fields must be valid, and `null` in update `changes` deletes that field. `script_finish` may share a round with edits, but is refused in a round where any earlier call failed (so the summary cannot describe a rejected edit); it triggers one more validation inside the commit transaction, and success replaces all pending events atomically. Limits: 90 s and 8 rounds per plan; a running plan without a result after 105 s fails as `timeout` and a late result is discarded. (The first version used 20 s / 25 s; on 2026-11-18 one deepseek-v4.1-flash round on the demo input took about 20–48 s, so 20 s could not finish a plan.) Failures keep the original remaining script. HTTP model errors are logged as the status code plus the provider error's short `type`/`code` only.

**External worker (`N2A_SCHEDULER_PROTOCOL=external`).** The service starts no planner thread; `n2a_studio/event_schedule_worker.py` runs on the host, outside the service and its container, on the Claude Agent SDK with the host's Claude Code login (it removes `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `CLAUDE_CODE_OAUTH_TOKEN` and `ANTHROPIC_BASE_URL` from its environment). Defaults `--model claude-sonnet-5-5 --effort low`. It polls `script.plan.claim` about once a second for one `--run-id`, handles one plan at a time, retries transient HTTP errors and stops on SIGTERM. Each plan uses the service's `SYSTEM`, tool definitions, `execute`, `Draft` and limits (`max_turns` = 8 rounds, 90 s asyncio timeout); built-in tools are off (`tools=[]`), only the four script tools are allowed, no settings are loaded and the CLI runs in an empty temporary directory. The SDK does not tell a tool handler which turn a call belongs to, so after a failed edit the next `script_finish` is refused once (the in-service loop refuses it within the same round). Results carry `protocol: claude-agent-sdk`, per-turn `rounds` and `metrics` (`effort`, `wallSeconds`, `numTurns`, `totalCostUsd`, `durationApiMs`, `toolCalls`, models used); raw SDK messages and the CLI's init data are never logged. The worker inherits Studio's environment and the CLI needs the host's proxy settings to reach Anthropic: start Studio with the proxy variables kept and `NO_PROXY=127.0.0.1,localhost`; without them the first plan fails with 403 (region). Containers use `N2A_CONTAINER_PROXY` and are unaffected. On 2026-11-19 one Studio run with the real Assistant (Hermes + deepseek-flash, owner driven by a script through the phone UI) reached `completed` with all three plans claimed and applied by the worker; the Harbor trial then failed when freezing `scenario-completion.json` timed out the Agent's checkpoint, which is fixed but not yet re-run. The dependency `claude-agent-sdk` is host-only (`n2a_studio/requirements-event-schedule-worker.txt`), not part of the service image. Usage against a host-run service: `N2A_PLANNER_TOKEN=<token> python -m n2a_studio.event_schedule_worker --base-url http://127.0.0.1:3100 --run-id <runId> [--record plans.jsonl]` (the token is optional for a tokenless loopback service). Studio: `--script-planner external` (or launch parameter `planner: "external"`) generates a per-experiment planner token, passes it with `--script-planner external` to `run_n2a_harbor.py` (which sets `N2A_SCHEDULER_PROTOCOL=external`; Compose interpolates `N2A_PLANNER_TOKEN`), starts the worker once the experiment reports its run id and stops it with the experiment or Studio; `--planner-python`, `--planner-model`, `--planner-effort` override the worker. Its status is the job's `plannerWorker` (`starting`, `running`, `exited`, `failed`, `stopped`); the decision panel says when a running external plan has not been claimed. Since 2026-11-20 its service requests time out after 60 s (was 15 s), and a claim whose response was lost is retried for the same plan (see `script.plan.claim`).

### Script NPCs

People compile to NPC actors with `script: true`. Their prompt contains the persona (author notes excluded), the real WeChat/SMS conversation with the owner (latest 50; the owner's messages carry a `[channel MM-DD HH:MM]` label, the NPC's own messages are plain text so the model has no labelled reply to copy), private notes (newest first) and the current time. A `kind: npc` event always appends its instruction to the private notes; with `send: false` it stops there and the receipt outcome is `noted` (the event still compiles to `npc.act`). The persona and the conversation come first; the changing context (private notes, current time) follows as a final, explicitly non-message input, so the conversation stays a stable prompt-cache prefix. Replies use the `N2A_NPC_*` endpoint: `N2A_NPC_PROTOCOL=chat` calls `chat/completions` (`max_tokens` 800, `reasoning_effort` low), anything else keeps the responses API; `N2A_NPC_SESSION_HEADER` names a header carrying `<runId>:npc:<actorId>`. One copied leading `[微信 …]`/`[短信 …]`/`[邮件 …]` label is stripped from a script NPC reply. Failures record `npc.failed` and fabricate nothing.

**Email channel (2026-11-19).** A script person may list `email` in `channels` with an `email` address (people keys are now `name`, `wxid`, `number`, `email`, `channels`, `persona`, `notes`; older scripts are unchanged). Email NPCs exist only for script people: `npcs.validate` rejects the `email` channel on an `initial_state` NPC without `script: true`, and `npc.act` accepts `channel: "email"` only for such a person. Every mail in the owner's sent folder (`email.messages.send`, `email.messages.reply`, including actions the owner approves in a proposal) whose `to` matches the address (case-insensitive) queues a reply job, exactly like a WeChat/SMS message; it also counts for `owner_replied`. The NPC's context adds that person's mail: the owner's mail as `[邮件 MM-DD HH:MM] 主题：<subject>\n<body>`, the person's own inbox mail as plain body. For the email channel the system prompt gains one sentence after the persona (reply with the body only, greeting and signature allowed, no subject line). The reply is delivered as an ordinary `email.receive` (inbox mail, notification, Agent turn; +2 simulated minutes on the demo clock): `from` is the person's address, `fromName` reuses the name this address last used in the inbox (for example `赵敏（王总助理）`), else the person's name; `subject` is `Re: <subject>` of the owner's mail (no second `Re:`), and the inbox mail gets `replyTo` = the owner's mail id. A proactive `kind: npc, channel: email` event continues the latest exchange with that address (`Re: <its subject>`, no `replyTo`), else uses `来自<name>的邮件`; its receipt type is `email.receive`. An author `kind: email` event may name its sender as a person (`from: <person key>`, which needs the email channel; optional `from_name` overrides the displayed name, `from_address` if given must equal the person's address) or literally with `from_name` and `from_address` as before; the compiled event data are the same. The planner sees each person's `email` and the same field rules in its tool description. There is no NPC-to-NPC messaging: a person who must ask someone else says so and the planner may add a later `npc` event.

Rollback restores the remaining script from the rollback point's saved state and clears `transition` and a pending manual `step`.

Integration amendment (2026-11-20): skipped proposal decisions are consumed inside the same pending manual step. Their own delays stay suppressed across transition ticks; ordered `skippedEvents` survive waits and `scenario.step.ended.eventIds` includes them before the delivered event. Manual decisions themselves never advance the timeline. All input, Agent, dependency and source gates remain in force.

Planner schema integration fix (2026-11-20): add/update tool schemas declare all authored event fields, including NPC `who`, `channel`, `instruction` and nullable update fields. Responses tools explicitly set `strict: false` so kind-specific optional fields stay optional. Runtime still validates each edit and the complete draft; this does not extend planner authority. A real pre-fix run repeatedly omitted NPC fields and exhausted eight rounds; the original timeline was retained. Verification of the correction is recorded separately in the integration evidence.

Script NPC launch configuration inherits the resolved simulated-user/world `MODEL`, `PROTOCOL`, `BASE_URL` and `API_KEY` unless each NPC field is explicitly configured. Ordinary tasks keep their existing NPC fallback. When overriding a provider endpoint, configure its matching model, protocol and credential together; partial overrides can otherwise mix providers. The isolated integration run found a local DeepSeek endpoint paired with a GPT model (HTTP400); that is retained as configuration-failure evidence, not reported as a successful NPC conversation.
