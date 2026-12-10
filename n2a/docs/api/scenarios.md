# JSON scenarios and simulated time

For a full task definition including initial phone state, USER.md, MEMORY.md and evaluation, see [task packages](task-packages.md). Package loading is a documented contract pending implementation; scenario playback below is already supported.

A scenario is a UTF-8 JSON document. Version 1 supports incoming WeChat text messages, friends posting text Moments, and incoming emails. The browser and Python runner share the same validator and execution service; both write to the phone's existing app stores. Each step independently controls notification delivery with the optional boolean `notify` (default `true`).

- [Downloadable example](../../public/scenarios/meeting-demo.json)
- [JSON Schema](../../public/scenarios/scenario.schema.json)
- [Python runner](../../scripts/dev/scenario_runner.py)

## Run in the webpage

Open `http://127.0.0.1:3000/admin.html` and select **剧本测试**, the last navigation item. **API 测试** is also available for direct method calls through the same HTTP transport used by Python and external agents. The standalone **Agent 审批** page has been removed; the phone's notification approval cards remain available.

1. Click **加载剧本** to load the built-in example, or select a `.json` file first. **使用最新示例** replaces the editor contents with the latest template and expands it; click **加载剧本** to apply. Previously loaded scripts and your edits are not silently replaced. **查看 / 编辑剧本 JSON** lets you edit it directly. Loading validates every step before it changes the loaded run; loading alone neither injects an event nor changes the clock.
2. Click **执行下一步**. The global simulated clock jumps to the step's `at` timestamp and freezes, then its incoming event is delivered. The app, any notification timestamp and phone clocks use that same time.
3. Use **查看消息** on a completed step to open the affected conversation or email, or **查看朋友圈** to open the Moments feed. Steps marked **非静默 · 发送通知** also post a notification, subject to app settings. **静默 · 不发送通知** steps update the app without a notification; their execution receipt explicitly shows this result.
4. Click **一键运行** to execute the remaining steps. By default, playback follows `steps[].delayAfterMs`, then `defaults.delayAfterMs`, then the built-in 1500 ms fallback. The **运行间隔** selector also offers explicit uniform debug overrides. These intervals use real time. It never waits for the elapsed hours or days in the scenario. At a step with unmet `dependsOn` requirements, playback shows **等待 Agent**. Each referenced earlier step must receive an Agent completion callback before playback continues automatically. **暂停** disables automatic continuation, including while waiting; an event already being delivered finishes.
5. **恢复真实时间** pauses playback and returns the phone to normal time. It preserves app data and execution receipts. **重置当前实例** clears scenario progress with the rest of the isolated phone and returns to its default clock.

The four-step example jumps from October 12 at 09:00 (WeChat with a notification), to October 13 at 10:30 (email with a notification), to October 19 at 14:50 (WeChat with a notification), and finally 14:55 (a friend silently posting a WeChat Moment). Step 2 does not wait for step 1's Agent task; step 3 requires both tasks from steps 1 and 2 to finish. Enable **启用 Mock Agent**, then resolve the WeChat and email proposals in the phone notifications. Approving sends an actual simulated reply; rejecting ends the task without sending. Both decisions report completion. Alternatively, use **模拟 Agent 完成 · step-1** and **模拟 Agent 完成 · step-2** on their delivered-event cards to test callbacks alone. Step 4 does not wait for step 3's Agent task. The buttons only mark task completion; they do not reply, approve or perform the task. Time remains frozen at the last executed step until the next step or an explicit return to real time.

Loading another script creates a new run and preserves the phone's existing messages. Replaying the same script as a new run intentionally injects new messages. Use reset before loading if you need the original fixture data. Ordinary app notification settings still apply: muted/disabled notifications can suppress a popup without suppressing the stored message. A blocked or ambiguous sender fails the step and stops playback.

## Format v1

```json
{
  "$schema": "./scenario.schema.json",
  "version": 1,
  "id": "meeting-demo",
  "title": "Meeting notifications",
  "description": "Four events with notifying email and a silent Moment",
  "defaults": { "delayAfterMs": 1500 },
  "steps": [
    {
      "id": "step-1",
      "delayAfterMs": 3000,
      "dependsOn": [],
      "at": "2026-10-12T09:00:00+08:00",
      "type": "wechat.receive",
      "notify": true,
      "data": {
        "name": "张伟",
        "content": "明天下午三点开会，请回复是否参加"
      }
    },
    {
      "id": "step-2",
      "delayAfterMs": 1500,
      "dependsOn": [],
      "at": "2026-10-13T10:30:00+08:00",
      "type": "email.receive",
      "notify": true,
      "data": {
        "fromName": "项目组",
        "from": "team@example.com",
        "subject": "今天下午会议资料",
        "body": "今天下午三点开会，请提前阅读资料。"
      }
    },
    {
      "id": "step-3",
      "delayAfterMs": 2000,
      "dependsOn": ["step-1", "step-2"],
      "at": "2026-10-19T14:50:00+08:00",
      "type": "wechat.receive",
      "notify": true,
      "data": {
        "name": "张伟",
        "content": "一周后的例会还有十分钟开始，请确认是否能准时参加。"
      }
    },
    {
      "id": "step-4",
      "delayAfterMs": 0,
      "dependsOn": [],
      "at": "2026-10-19T14:55:00+08:00",
      "type": "wechat.moments.post",
      "notify": false,
      "data": {
        "name": "李娜",
        "content": "会议室已准备好，期待今天的交流！"
      }
    }
  ]
}
```

| Field | Requirement |
| --- | --- |
| `version` | Integer `1` |
| `id` | Scenario ID, 1–100 letters, digits, underscores or hyphens |
| `title` | Nonblank title, up to 200 characters |
| `description` | Optional nonblank description, up to 2,000 characters |
| `$schema` | Optional editor schema hint, up to 500 characters; never fetched or executed by the runner |
| `defaults.delayAfterMs` | Optional default real interval in integer milliseconds, 0–60000; omitted means 1500 |
| `steps` | 1–100 steps, executed in array order |
| `steps[].id` | Unique within this scenario; same ID syntax as the scenario ID |
| `steps[].at` | `YYYY-MM-DDTHH:mm:ss+08:00` or another explicit UTC offset / `Z`; supported years 2000–2099 |
| `steps[].type` | `wechat.receive`, `wechat.moments.post` or `email.receive` |
| `steps[].notify` | Optional boolean; `true` (default) enables normal notification delivery, `false` suppresses it for this event only |
| `steps[].dependsOn` | Optional array of unique earlier step IDs; wait for the Agent tasks of **all** listed steps. Omitted or `[]` means no Agent dependency |
| `steps[].delayAfterMs` | Optional real interval after this event, overriding the script default; integer 0–60000, with 0 meaning no interval |
| `steps[].data` | Event-specific payload below |

Timestamps must be nondecreasing when converted to UTC. Equal timestamps are allowed and retain array order. Calendar-invalid dates, missing offsets, unknown fields, unsupported types/versions, duplicate step IDs, empty text and malformed sender emails fail validation. The entire serialized script must fit within **64 KiB**. The JSON Schema describes individual fields; the runtime additionally checks file size, chronological order, calendar validity and unique step IDs.

Offsets specify an absolute instant. The phone displays that instant in the browser's local timezone, shown in the scenario panel. For example, `09:00+08:00` displays as `09:00` on a phone/browser using Asia/Shanghai or Asia/Hong_Kong, and `01:00` on a UTC browser. This changes the simulated clock inside MobileGym, not the host computer's clock or timezone.

### Event type and notification behavior

`type` describes the app operation; `notify` describes whether that operation should post a notification. They are independent: any supported event type can be silent or notifying. Put `notify` on the step, alongside `type`, rather than inside `data`.

- `notify: false`: write and persist the incoming message or Moment as usual and update the app UI, but never post a notification for this event. No heads-up banner, notification-shade entry or lock-screen notification is created. This means **no notification**, rather than a notification with its sound muted. Silent events still advance the simulated time and produce execution receipts.
- `notify: true` or omitted: use normal notification delivery, respecting app notification settings and muted conversations. This does not force-enable notifications.

Notification preferences are never changed by this flag. The next step can notify normally. Existing notifications are retained; silence applies only to the current event. A notification-driven agent gets no new notification to process from a silent event, but can discover the updated content when reading the app. A new silent WeChat message can still invalidate a pending reply to an older message, just like any other change to the chat context.

Version 1 remains compatible with existing scripts that omit `notify`. Values must be JSON booleans; strings such as `"false"`, numbers and `null` are rejected before execution. Python uses the same validator and forwards the flag automatically.

### Step intervals

`delayAfterMs` is the minimum real time from finishing this event to delivering the next event. The first event has no initial delay; the last event has no trailing wait. A step value overrides `defaults.delayAfterMs`; omitting both uses 1500 ms. These delays are independent of the event's simulated `at` time and the Mock Agent's `responseDelayMs`.

The interval starts when event delivery finishes. It runs concurrently with waiting for the next step's `dependsOn`: both conditions must be satisfied. For example, if the interval is 3 seconds and the Agent completes at 8 seconds, the next event can start at 8 seconds, not 11. A callback arriving at 1 second still waits until 3 seconds. Neither waiting condition changes the simulated clock.

Manual `scenario.step` calls also enforce the remaining interval before mutating data/time; retries of already delivered events return their receipts immediately. The webpage disables **执行下一步** until ready and shows the remaining interval. Pause and reload retain the previous event's real completion time; time spent paused counts toward the interval, and resuming does not restart the full wait. Old saved runs without this timestamp have no remaining interval until another step executes.

For debugging only, an explicit numeric `paceMs` in `scenario.play` or `scenario.step` overrides all JSON intervals for that run (0–10000 ms). `paceMs: null` restores JSON timing. `scenario.play` without `paceMs` uses JSON timing; `scenario.step` without it retains the run's current timing mode. Loading a script resets this override. The webpage defaults to **按剧本 JSON（默认）**; its other timing options are labeled as debug overrides.

### Agent task dependencies

Event delivery and Agent task completion are different facts. A successful `scenario.step` records an event receipt; it never implicitly completes an Agent task. Notifications being read or a reply proposal being generated do not satisfy a dependency. For both Mock and external reply proposals, the phone reports completion after a confirmed reply is successfully stored (`outcome: "sent"`) or the user explicitly rejects it (`outcome: "rejected"`, no message sent). Pending, executing, expired or failed proposals do not satisfy dependencies. `dependsOn` means that the referenced tasks have finished being handled, not that every proposed action succeeded or was approved. External direct API work can use `agent.results.submit` with the source `notificationId`; orchestration clients can also report through `scenario.agent.complete` with the current `runId` and source `stepId`. See [Hermes native API integration](hermes.md).

`dependsOn: ["step-1", "step-2"]` on step 3 means that **before injecting step 3**, both earlier tasks must have completion records. Steps without dependencies can be delivered while earlier Agent tasks remain unfinished. `notify` is independent: even a silent event can be referenced as a dependency if an external task is associated with it.

Steps retain array order and the exact scripted timestamps. The runner does not overtake a blocked step with later events: place independent events before a dependency barrier when they should be injected without waiting. Requiring only earlier IDs prevents cycles; unknown, forward, self and duplicate references are rejected before loading. Waiting does not advance the clock or create the blocked event's app data/notification.

Automatic playback resumes when the last required callback arrives. Pausing or refreshing turns automatic continuation off; completion records remain saved, and the user or Python runner can resume explicitly. Callbacks are idempotent within a run. Old run IDs and callbacks for undelivered steps fail. `phase: "completed"` means all scripted events have been delivered; unreferenced Agent tasks may still be unfinished. The runner never infers task success or auto-completes a dependency after a timeout.

```python
state = client.call("scenario.status")
client.call("scenario.agent.complete", runId=state["runId"],
            stepId="step-1", summary="Task finished")
```

The completion boundary belongs to the Agent/task contract. For a task that includes user approval, report completion after the required decision and resulting action have been handled. Merely posting a proposal does not complete that task. User rejection is a completed decision, not a successful send. The completion record retains the outcome for evaluation; dependency satisfaction alone does not prove that the desired action occurred. `completed` remains the generic outcome for external/manual completion callbacks. Existing records without `outcome` retain their prior completion semantics. Technical failures should not be reported as successful completion.

### Event data

`wechat.receive`:

| Field | Requirement |
| --- | --- |
| `name` | Sender name, nonblank, up to 100 characters |
| `wxid` | Optional stable contact ID, up to 200 characters; recommended when names can collide |
| `content` | Incoming text, nonblank, up to 10,000 characters |

An exact name/alias match reuses a contact. A missing contact is created. Multiple matching names are rejected; provide `wxid` to disambiguate. Existing blocked contacts cannot receive injected messages.

`wechat.moments.post`:

Uses the same `name`, optional `wxid`, and `content` fields as `wechat.receive`, but appends a text Moment authored by that contact instead of creating a chat message. Missing contacts are created; blocked authors are rejected. The template sets `notify: false`: the post persists and appears in the feed without any new notification or chat unread count. Existing Moments visibility settings still apply. With `notify: true` or omitted, a notification links to `/moments`, subject to app and Moments notification settings. This scenario event differs from the Agent API `wechat.moments.post`, which posts as the current phone user.

`email.receive`:

| Field | Requirement |
| --- | --- |
| `fromName` | Sender display name, up to 100 characters |
| `from` | Sender email address, up to 254 characters |
| `subject` | Nonblank subject, up to 300 characters |
| `body` | Nonblank body, up to 50,000 characters; use `\n` for line breaks |

The email is sent to the current simulated email account and stored in its inbox. These events do not deliver real-world messages or publish real-world posts.

## Python

Keep the webpage open with a connected phone. The runner uses Python 3.9+ and the standard library; there is no YAML or HTTP-library dependency.

```sh
# Validate only; no phone data or time changes.
python3 scripts/dev/scenario_runner.py public/scenarios/meeting-demo.json --validate-only

# Load and run until a dependency blocks, jumping instantly between scripted timestamps.
python3 scripts/dev/scenario_runner.py public/scenarios/meeting-demo.json
# This example returns at step 3 with waitingFor=["step-1", "step-2"].
# Report both Agent completions, then run the same command with --resume.

# Load and execute just the first step.
python3 scripts/dev/scenario_runner.py public/scenarios/meeting-demo.json --step

# Continue that same run later, without re-injecting completed steps.
python3 scripts/dev/scenario_runner.py public/scenarios/meeting-demo.json --resume
```

Use `--resume --step` to continue by one step, `--interval 1.5` for an explicit uniform debug override (otherwise JSON timing applies), `--session lab_...` to choose among multiple online phones, and `--url http://127.0.0.1:4173` for Vite preview. A new invocation without `--resume` starts a new run. At an unmet dependency, Python returns the `waiting` state and prints its `waitingFor` IDs, allowing the caller to run the Agent and send completion callbacks before invoking `--resume`. It does not sleep indefinitely or mark tasks complete itself. `--resume` requires the same validated script and refuses an automatically running/waiting or failed run until it is paused.

The module can also be imported:

```python
from scripts.dev.agent_client import MobileGymClient
from scripts.dev.scenario_runner import read_script, run_script

client = MobileGymClient(session="lab_<your-phone-session>")
script = read_script("public/scenarios/meeting-demo.json")
state = run_script(client, script, max_steps=1)
# Inspect the phone or let an agent process the incoming notification here.
state = run_script(client, script, resume=True)
```

## Execution API and recovery

| Method | Parameters | Behavior |
| --- | --- | --- |
| `scenario.validate` | `script` object | Returns the normalized, validated document without mutation |
| `scenario.load` | `script` object | Loads a new run with a unique `runId`; refuses while playback/step execution is active |
| `scenario.status` | none | Document, `runId`, `nextIndex`, `phase`, event receipts, `agentCompletions`, `waitingFor`, `autoContinue`, `lastStepFinishedAt` (real timestamp), `realNow`, `delayRemainingMs`, current global `now` and time configuration |
| `scenario.agent.complete` | `runId`, delivered `stepId`, optional `summary` (up to 2000 characters), optional `outcome` (`completed` default, `sent`, `rejected`) | Records Agent completion; unblocks dependent events. Retried callbacks reuse the first completion record |
| `scenario.step` | `runId`, `stepId`, optional `paceMs` (null or integer 0–10000) | Executes the expected next step when dependencies and its interval allow it; repeating a completed step ID in the same run returns its existing receipt |
| `scenario.play` | `runId`, optional `paceMs` (null or 0–10000; omitted/null uses JSON intervals) | Starts the remaining sequence in the live phone and returns immediately |
| `scenario.pause` | none | Cancels the next scheduled step |
| `scenario.time.real` | none | Pauses, releases the frozen clock, and sets real-time speed to 1 |

Each successful receipt records the step ID, scripted time, numeric timestamp, event type, created message ID (`messageId`) or Moment ID (`momentId`), and notification ID (or `null` for silent events or when notification settings suppressed delivery). The loaded step's `notify` distinguishes intentional silence from a settings-based suppression. WeChat receipts also include the sender's `wxid`. Out-of-order steps and stale run IDs fail. Retrying a completed `scenario.step` is safe; loading a new run is not a retry.

Progress, the loaded script, Agent completion records and frozen clock position persist in the isolated `scenario_run` OS store. Refresh restores the clock and progress, but disables automatic playback, including while waiting for dependencies. Completed events are never replayed automatically. Ordinary notifications remain volatile and are not reposted on reload. App messages and Moments remain persisted.

Before delivery, the runner persists the executing step ID. If a reload interrupts a step before its receipt is saved, the restored run becomes `failed`; inspect app data before starting a new run. Failed delivery stops the sequence at the attempted time and does not execute later events. There is no implicit reset, automatic retry of uncertain mutations, or rollback of previously completed steps.

Loading a scenario preserves the Mock Agent switch. Enable **启用 Mock Agent** for automatic notification processing, use **通知测试 → Agent 提供方案** for one selected notification, or submit an external agent proposal. The mock uses fixed rules and no model calls. After successful user-confirmed WeChat/email sending, it posts a result notification and reports the matching step complete. Explicit user rejection also completes the task, records `outcome: "rejected"`, and sends no reply. Silent events create no mock task. Refresh switches automatic Mock processing off while preserving proposals and completion records. Reading a script never approves or sends a reply on the user's behalf.

## Verification

```sh
npx vitest run tests/scenarioRunner.test.ts
node scripts/dev/verify_scenarios.mjs
```

The browser test runs in an isolated temporary profile and verifies file import, visible WeChat/email updates, notification timestamps, lock-screen time jumps, pause/resume, reload without replay, the actual Python CLI, real-time restoration and reset. Screenshots are written to `output/scenarios/`.

## Standalone v2 typed events

The legacy browser schema above is separate from the standalone N2A/Harbor schema at `task_packages/schemas/scenario.schema.json`. In v2, author `events`, and use `mode: silence | notify | message` to separate environment effects from Agent input. Existing notify booleans remain aliases and cannot be combined with mode.

`sms.receive` (`sender`, `content`, optional `phoneNumber` defaulting to `sender`) appends an incoming SMS to the conversation with that number, creating it if needed. `agent.checkin` (`kind`: `heartbeat` or `checkin`, `text`; mode `message`) is a scheduled wake-up: the Agent gets a turn whose input kind is `checkin` and whose content is `text`, with no phone notification and no owner message. It models PersonalAgentBench heartbeats and check-ins. `service.update` (mode `silence`; `action`, `params`, optional `description`) is a provider changing its own records, with the result in the receipt's `serviceResult`. `railway12306.trains.suspend` (`trainCode`, `date`, optional `note`) stops a dated train of the task timetable: it leaves search and its issued tickets are refunded in full (`status: cancelled`, `cancelledBy: railway`, the note on the order). `ctrip.orders.supplier_cancel` (`orderId`, optional `note`, `closeHotel` defaulting to true) cancels a hotel order on the hotel's side (overbooking): full refund on the original Alipay payment, `cancelledBy: supplier`, and with `closeHotel` no rooms left for those nights. It never notifies; the provider's SMS or email is a separate event.

`user.api` runs a supported owner phone operation; `user.message` sends a direct request; `user.proposal.decide` selects a prior event's unique pending proposal and applies approve/reject. Decision feedback carries the actual result to a new Agent turn. The Hermes bridge reports completion through backend agent.turn.finish based on the framework execution result, without a model finish tool or Docker process-state inference. Every delivered event and completed turn saves state evidence. See [standalone APIs](n2a-service.md) and [real Harbor studio](harbor-hermes.md).

A task package may instead author a YAML `script`, which compiles to these v2 events (`npc` with `send: false` still compiles to `npc.act`); see [dynamic script tasks](n2a-service.md#dynamic-script-tasks).
