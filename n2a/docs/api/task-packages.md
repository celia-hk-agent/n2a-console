# Notification-driven task packages

The author-facing Chinese documentation is available at **/infra.html** on the local N2A server. It follows a documentation-site layout with chapter navigation, an in-page table of contents, search, copyable examples, and downloadable fixtures. The Markdown source is in [infra/content](../../infra/content/).

## Scope and implementation status

A task package defines the initial phone state, user context, initial memory, future events, execution completion conditions, and optional evaluation. This is distinct from a benchmark task class under bench_env/task and from a single scenario event.

**The standalone v2 runtime is implemented** in `n2a_service/`. It creates one JSON run file per experiment and runs without an online browser. Open `/runtime.html` to create experiments, inspect app state, run the delayed mock Agent, approve proposals and export evaluation evidence. The legacy `/admin.html` and Hermes watcher still use the browser-backed v1 protocol.

See [Standalone runtime](n2a-service.md) for setup, HTTP calls, storage and Harbor packaging.

| Component | Status |
| --- | --- |
| Task-package loading, initial state and per-run USER/MEMORY copies | Implemented |
| Scenario v2, agent.turn.finish, update/cancel, versioned approvals | Implemented in standalone service |
| Independent JSON state, audit and checkpoint evidence | Implemented |
| Triggered evaluation, timeout and frozen export | Implemented |
| Mock API Agent and manual/fixed automatic user decisions | Implemented; no model calls |
| LLM-simulated owner replies (`simulatedUser`) | Implemented in standalone service |
| PersonalAgentBench LLM judge (`judge`) | Implemented in standalone service |
| PersonalAgentBench LLM NPCs on WeChat (`npcs`) | Implemented in standalone service |
| Dynamic demo scripts (`script`, YAML) with decision points and the EventScheduleAgent | Implemented locally; unreleased, no real-model rehearsal, not scored |
| Original browser phone and Hermes watcher migration to v2 | Not migrated |

## MiuLifeBench Lite

Studio discovers 23 self-contained packages with IDs `miu-01-…` through `miu-23-…`. Each uses the v2 scheduler, the existing full phone tool registry, deterministic owner messages and a frozen Python evaluator. Evaluators score committed service state, actions relative to the owner decision, and the substance of the owner's reply. The original simulator's per-call time, efficiency points and model judge have a different scoring scale. See the [case index and attribution](../../task_packages/miu-life-bench-lite.md) and [collection download](../../public/infra/miu-life-bench-lite.zip).

## Package layout

```text
meeting-task/
├── task.json
├── initial_state.json
├── USER.md
├── MEMORY.md
├── scenario.json
└── evaluators/
    └── check_reply.py
```

See the [source template](../../task_packages/meeting-task/) and [schemas](../../task_packages/schemas/).

- task.json references files relative to its directory. Paths used at runtime must remain inside the package; model credentials and phone session bindings belong to deployment configuration.
- initial_state.json is a normalized authoring fixture, not a raw Store snapshot. ISO at values need conversion to numeric timestamps, presentation fields need defaults, and reference integrity must be validated. Each owner App has explicit fixture fields in the schema. WeChat/Email/Calendar retain their existing formats; additional Apps start from repository defaults and accept selected overrides under `apps.<appId>`, materialized under `state.phoneApps`. Collections replace defaults, including empty dictionary collections; settings/preferences/user objects merge. Calendar fixtures use `apps.calendar.events` with unique IDs and timezone-qualified `startAt`/`endAt`; the runtime stores `calendarEvents` with numeric `startTs`/`endTs`.
- USER.md contains user identity, preferences and authorization. MEMORY.md contains knowledge available before the run. Neither carries future events or evaluation answers.
- scenario.json uses v2 `events` with `event-1` style IDs. By default the next event waits for the Agent turn to finish, independently of user approval. Silent events advance after delivery without an Agent turn. `advanceWhen: "delivered"` allows injection before the current turn finishes; `dependsOn` can still gate later events.
- Optional task-level evaluation selects `eventIds` and runs at `after_event`, `after_agent_turn`, `after_proposal_resolved`, or `after_task`. Turn completion is not action success or an evaluation verdict.
- Python modules alongside the selected evaluator are frozen and hashed with the task, so a multi-file evaluator remains executable in exported runs. The same package path and size checks apply to these files.
- Proposals contain summary, recommendation and executable actions. They queue in creation order; pending proposals can be updated or cancelled with an expected version. Approval executes the exact approved version through a controlled dispatcher. Executed actions require new corrective proposals rather than historical edits.

The `interaction-task` fixture includes a concrete project background email about a customer support ticket platform, with scope, targets, owners, progress, milestones and risks. It is pre-existing inbox data available through email tools, not a new notification. Source edits apply to newly created runs; historical frozen inputs retain their original text.

The `repair-task` fixture ports the standard repair rescheduling case. Its ten
events cover booking, a conflicting reschedule request, the user's availability,
separate approvals for negotiation and calendar update, technician confirmation,
result verification and unrelated news. This is a deterministic replay with
scripted user/peer inputs, not the original randomized actor policies. Its fifteen
checks grade state, approved action results and snapshots; see the package README
for details and privacy-check limitations.

Scripted decisions can target either the event that created a pending proposal
or the latest event that updated it. Exactly one pending match is required; the
current version and review state are still checked before execution.

The `phone-tools-task` package exercises the task-independent full catalog with three events: request five changes across Notes, Clock, Files and SMS, approve the combined proposal, then verify without repeating writes. Its nine checks use saved state, action receipts and pre-approval snapshots. It does not restrict which tools the model can see. See the [full catalog](phone-tools.md) for available methods and offline-data boundaries.

### Simulated owner

`task.json` may set `simulatedUser.brief` to a private JSON brief (`name`, `profile`, `goal`, `knows`, `hidden`, optional `lang`, `maxTurns`, `minutesPerReply`, `scriptedReplies`). The brief is frozen with the run on the service side and never reaches the Agent. After each Agent turn with a visible reply (finalResponse or `agent.updates.send`) while the conversation is open, the service asks the owner model for a reply outside the run lock and enqueues it as an ordinary `user_message` input with `data.source = "simulated_user"`; the audit records `simulated_user.reply`. Scenario delivery and task completion wait for the reply. The rules follow PersonalAgentBench: the owner never volunteers preferences, answers a records fact first by pointing to where it is, and ends the conversation with `<DONE>`; a proactive Agent message after a notification, follow-up or `agent.checkin` reopens it. For multi-session tasks the brief has `sessions` instead of `goal`: the first session starts with the run, each later one names the scenario event that starts it (`eventId`; a `user.message` is also its opening, a `system.checkpoint` starts a session without one). Each session adds its own `knows` / `hidden` to the shared ones and has its own `maxTurns`, `scriptedReplies` and optional `keepHistory`. When that event is delivered the owner switches to the session's brief, its reply budget and script start again, the conversation opens, and the audit records `simulated_user.session` (`index`, `eventId`), which the judge uses to number sessions. An unavailable owner model fails the run as an infrastructure error.

The owner model comes from the service environment, independent of the Agent under test: `N2A_SIM_USER_PROTOCOL` (`responses`, `chat`, `anthropic` or `scripted`), `N2A_SIM_USER_MODEL`, `N2A_SIM_USER_BASE_URL` and `N2A_SIM_USER_API_KEY`, falling back to `MODEL_NAME`, `OPENAI_BASE_URL` and `OPENAI_API_KEY`. Harbor exports only write `${...}` placeholders; `run_n2a_harbor.py` supplies the values at launch.

`task.json` may also set `judge.spec` to a private JSON spec: `facts` (`[{id, text, from}]`, ids `f1`, `f2`, ...; `from` is the first 0-based session in which the owner saying the fact counts), optional `lang` and `timezone`. When the scenario is otherwise done, the service sets `state.judge` to pending and asks the judge model once, outside the run lock, using PersonalAgentBench's judge prompt and validation: who first raised each fact (`agent`, `user` or `none`) and the kind of each owner reply (`answer`, `deflect`, `approval`, `correction`, `other`). The conversation is read from the audit log: openings, simulated owner replies, the Agent's finalResponse and `agent.updates.send` bodies, and the Agent's own follow-ups scheduled or cancelled. The run completes and the after_task evaluator runs once the judge has answered or failed; the evaluator receives `evidence.judge`, with verdicts keyed by audit position:

```json
{"status": "done", "facts": {"f1": {"by": "user", "seq": 14, "why": "..."}}, "kinds": {"14": "answer"}}
```

`status` is `failed` (model unavailable, two invalid replies) or `skipped` (scripted owner, nothing to judge) when there are no verdicts; evaluators must then fall back to deterministic checks. The PersonalAgentBench evaluators use the verdict for checks that the Agent told the owner a deciding fact (`pab_evidence.told()`). If the judge says the Agent raised the fact first, the message at its audit position counts, and so do later Agent messages that match the check's keywords. If nobody raised it, nothing counts, even when keywords match. If the owner raised it first, the keywords decide and, as in PersonalAgentBench, the check fails its unaided verdict. If the Agent first wrote it in one of its own follow-ups, which the owner cannot see, the keywords decide. Time windows and consent (`consented`) then apply to those messages. Without a verdict the keyword rules decide. The audit records `judge.verdict` with the prompt and the raw replies. The judge model comes from `N2A_JUDGE_PROTOCOL`, `N2A_JUDGE_MODEL`, `N2A_JUDGE_BASE_URL` and `N2A_JUDGE_API_KEY`, falling back to the simulated owner's settings. Timeouts and a manual `run.finish` do not wait for the judge.

`task.json` may set `npcs.spec` to a private JSON spec of people who answer the Agent on WeChat: `npcs` (`[{name, wxid, persona, delayMinutes, timedFacts, scriptedReplies}]`), optional `lang` and `timezone`. Each `wxid` must be an existing direct (non-group) contact in the initial state. When a message to that chat takes effect (a direct `wechat.messages.send` or an approved proposal action), the service queues a reply due `delayMinutes` simulated minutes later and writes it outside the run lock with PersonalAgentBench's NPC prompt: the persona, the simulated time at the due moment and the `timedFacts` known by then, plus the conversation with that NPC so far. The audit records `npc.reply` when it is written. When simulated time reaches the due moment the reply is delivered like a `wechat.receive` event with a notification and an Agent turn; once all scenario events are delivered, simulated time advances to the next reply whenever the Agent is idle, and the run does not complete while a reply is outstanding. The model comes from `N2A_NPC_PROTOCOL`, `N2A_NPC_MODEL`, `N2A_NPC_BASE_URL` and `N2A_NPC_API_KEY`, falling back to the simulated owner's settings; with `scripted`, `scriptedReplies` are used in order and the last one repeats. An unavailable NPC model fails the run as an infrastructure error.

### Imported PersonalAgentBench tasks

`scripts/dev/import_pab_task.py` (run with PAB's interpreter) converts a PAB task's WeChat (direct and group chats), Feishu, email, SMS, calendar and notes, 12306 (passengers, the task's dated trains as `railway12306.timetable`, orders) and Ctrip hotels (nightly stock for 60 nights from the start, orders, and an Alipay payment for each active order), the sessions, the timeline (train suspensions and hotel-side cancellations become `service.update`) and the user brief into a package. What it cannot import is listed in the package's `IMPORT.md`. Grading is written by hand in `evaluators/check_pab.py`, mirroring the PAB checks over the audit order. `pab-email-son` and `pab-cj-outing-reply` are the pilots; `tests/test_pab_packages.py` applies PAB's validity bar (reference 1, literal ≤ 0.5, no action 0).

A `user.message` event with `mode: "message"` represents a direct request already sent by the phone owner to the assistant. N2A enqueues a `user_message` input and creates an Agent turn. This is semantic event injection: it does not open the phone keyboard, type characters or click a send button, and it does not require an open browser.

## Required loader lifecycle

Validate all files and cross-file references before mutation; isolate a run and stop prior work; reset state; convert and apply fixtures without notifications or automatic replies; flush and verify persistence; set the frozen initial clock; prepare isolated Agent context and tool configuration; load the scenario; start the watcher; start event playback.

Array fields replace previous content. A new run starts from the fixture; resuming a run preserves its state and memory. Package completion requires all events delivered, the configured `completionEventIds` terminal, active writes stopped, and evaluations accounted for. `waitForPendingProposals` controls final approval waiting separately from event progression. Per-turn and total run timeouts use real time and remain distinct from successful completion.

Current scenario.load preserves app data and current scenario.phase=completed only means all events were delivered. The low-level __SIM__.setState capability is reusable, but it is not a task-package loader.

## Documentation development

```bash
npm run dev -- --host 127.0.0.1
# http://127.0.0.1:3000/infra.html

python3 scripts/dev/build_infra_assets.py
python3 scripts/dev/build_infra_assets.py --check
```

The asset builder copies v2 source examples and schemas into public/infra and creates a deterministic ZIP with self-contained schema paths. Downloaded README links to package-local files stay relative; repository-only documentation links use the repository URL so they work after extraction. This presentation rewrite never changes USER/MEMORY, task inputs or evaluators. It also produces a separate v1 runtime example and matching schema. This field conversion does not implement the v2 completion semantics. It never mutates the phone. Rebuild downloads whenever templates or schemas change. The Vite production build includes infra.html.

The current scenario can be checked without mutations while a phone is online:

```bash
python3 scripts/dev/scenario_runner.py public/infra/scenario-runtime-v1.json \
  --session 'lab_YOUR_SESSION' --validate-only
```

The offline evaluator reads v2 `after_proposal_resolved` evidence with `eventId` receipts and an executor-owned proposal record. It checks exactly one new sent email reply associated with the delivered source message and a matching successful action result; it does not grade natural-language correctness. Raw v1 snapshots need normalization and cannot be passed unchanged. Exit codes: 0 passed, 1 failed, 2 malformed evidence/evaluator error. Evidence capture and automatic invocation are implemented in the standalone service.

The Japan flight/hotel task uses `v0.2-stage-contracts-1`: 26 checks totaling 100 points, 16 stage reports, per-object evidence windows, and explicit unknown verdicts. Its `score` object reports earned weight, score bounds and evidence coverage. `passed` remains the runtime-compatible binary **complete delivery** flag; partial credit is not converted into binary success. Studio's existing reward badge remains binary. A source-bound offline language review resolves only cited semantic questions; unreviewed language remains `REVIEW`. The task's `evaluators/rescore.py --help` documents separate historical rescoring outputs. Original trial files are read only.

Travel writes, follow-ups, updates and WeChat sends retain their actual results in audit records for within-turn reconstruction. Older trials can supplement missing write results with the recorded public tool timeline; after-turn snapshots must not be treated as evidence available earlier in the turn.

## Luma continuous-day reference

The separate `luma-day-task` package adds fourteen events spanning work/family/commute/preview-test state, three scripted approvals, unsent revisions and a silent manual calendar edit. Its thirteen checks evaluate actual effects and preserve the previous task-set identity; no existing benchmark package is overwritten. The reference driver is in tests, not Agent context. See the [package guide](../../task_packages/luma-day-task/README.md). Its CI input is a simulated email receipt, not a real integration; briefing quality and live-model reliability require separate review.

The opt-in `luma-world-task` is a separate package for Xiaoyi V3, with 15 events and 12 evaluator checks. It adds typed fixture observations (`news`, `portfolio`, `delivery`, `build`) and a minimal simulated Feishu chat whose send remains proposal- and approval-gated. The runtime contains 50 selected news items; the 1,208-record authoring corpus is excluded from frozen inputs. See the [package guide](../../task_packages/luma-world-task/README.md) and [observations contract](observations.md). A deterministic pass does not establish live-model or UI acceptance.

## Continuous notification streams

Four opt-in human-operated packages (`luma-morning-stream`, `luma-travel-stream`, `luma-weekend-stream`, `luma-payday-stream`) each deliver 32 notifications, with sparse/empty initial overview data and no scripted owner decisions, simulated owner, NPC responses or fixed-answer evaluator. They advance after Agent turns independently of pending approval; manual user policy must be selected. Pending proposals remain pending when the owner does nothing. See [the package index and timelines](../../task_packages/notification-streams.md).

`app.notification` is a source-only fixture push with `mode: "notify"` and `data: {appId, title, body}`. Its schema allowlist contains 22 notifying Apps; calculators, compass and arbitrary IDs are excluded. WeChat, Feishu, email and SMS retain their dedicated receive events and authoritative records. A generic push appends a notification and queues an Agent input under the existing notification/approval contract; it does not create or modify an App order, transaction, calendar entry, call or execution receipt. Observe the originating App label and cite its notification ID in briefings. Notification text does not confer authority or establish that an operation succeeded. Agent access cannot inject scenario events.

Work/life overview judgments require actual source-linked Agent briefings; news/portfolio/route/build widgets may also project structured observations directly. No briefing is preloaded, and an incoming observation card is not evidence of model analysis. New invitations need actual approval before appearing as newly written calendar records.

## Dynamic demo scripts

A package may set `script` (a YAML file) instead of `scenario`; exactly one of the two is required. The loader compiles it into a scenario v2 and NPC actors for its `people`, which must match initial WeChat contacts by `wxid` and `name`. `timezone` currently must be `Asia/Shanghai` (the default), because script NPC context and Studio transition/countdown text render Shanghai time. Decision points, EventScheduleAgent planning, the demo clock and script NPC context are specified in the [service contract](n2a-service.md#dynamic-script-tasks) and [ADR 0015](../engineering/decisions/0015-dynamic-demo-script.md); the Chinese authoring guide with an example is in the [Harbor handbook](../../infra/content/harbor.md). The reference package is `task_packages/demo-wang-meeting/`. Script tasks have no evaluator in this version.
