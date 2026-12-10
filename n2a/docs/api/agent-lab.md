# N2A Agent Lab: event injection and application APIs

N2A Agent Lab is a local frontend prototype for scenario-driven mobile agents. It embeds a real MobileGym phone and exposes its application actions through HTTP. The debug forms and Python clients call the same dispatcher; they do not maintain a second copy of chat or mail data.

## Run

```sh
npm install
npm run dev -- --host 127.0.0.1
```

Open **http://127.0.0.1:3000/admin.html** and wait for the green connection indicator. The simulator is embedded on the right. Keep this tab open while Python or an agent calls the API.

The build also supports the debug page and API when served by Vite preview:

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
# http://127.0.0.1:4173/admin.html
```

A generic static file server can serve the UI but does not supply the HTTP bridge. Normal `/` simulator and benchmark sessions remain unchanged; the controller loads only with `?agentSession=<session>`.

## Verify in the browser

1. In **通知测试**, enter a WeChat name and message and click **注入信息**. An exact name/alias match reuses the contact; a new name creates one. The incoming message is saved and produces a phone heads-up notification and notification-center entry.
2. Click the phone notification to open the corresponding WeChat conversation. Open **微信操作**, select the contact and send a reply. The outgoing bubble appears in that conversation.
3. Publish a moment, click **在手机查看**, and like/comment on it. Both API likes and the phone's like button use the same persisted `likedBy` list. Setting `liked: true` twice produces only one like.
4. Switch the event form to **电子邮件** and enter a sender name, address, subject and body. The notification opens the new **Mail** app. Read it, reply on the phone, and verify the reply in **已发送**. The HTTP API also supports listing, reading and replying to emails.
5. Use **剧本测试** (the last navigation item) to import a JSON scenario, execute it step by step or run it with instant simulated-time jumps. See [Scenario format and runner](scenarios.md).
   Steps can use `dependsOn` to require completion of specific earlier Agent tasks. Report completion through `scenario.agent.complete` (`runId`, `stepId`, optional `summary`) or use the scenario page's simulation button. Delivery receipts and Agent completion records are separate.
6. Use **API 测试** to select a method, edit its JSON object parameters and click **执行调用**. Expand **查看接口使用说明** below the method selector for that API's behavior, required/optional parameters, defaults, result description and HTTP/Python examples using the current session. Help is collapsed by default and collapses again when switching methods; viewing help never calls the API. Replace example ID placeholders with IDs from the documented lookup methods. Results appear in **调用记录**. This uses the same HTTP bridge as Python and external agents. The standalone **Agent 审批** page has been removed; reply approval cards remain below their source notifications on the phone.
6. Reload the admin tab. Chat messages, moments, likes, comments and emails remain. Ordinary notifications clear on reload; pending approval cards are restored from persisted proposals.
7. To start over, click **重置当前实例** in the top-right header and confirm. This restores all apps and OS settings in the current phone to their default state, removes injected data and notifications, and clears the admin call log. The phone reloads and reconnects using the same HTTP session ID. Other isolated phone tabs are unaffected. This is different from an ordinary page refresh, which preserves app data. The reset button requires tab-isolated storage and is disabled while another UI command is running.

## HTTP protocol

`GET /api/agent/sessions` returns `{ "ok": true, "data": ["lab_..."] }`. Every admin tab gets an explicit session ID, shown under its phone's connection details. Commands must identify the phone; the server never picks an arbitrary tab. Do not open two phone frames with the same session ID.

`POST /api/agent/call`, with `Content-Type: application/json`:

```json
{
  "session": "lab_<copy-from-session-list>",
  "method": "scenario.wechat.receive",
  "params": { "name": "张伟", "content": "明天下午三点开会，请回复是否参加" }
}
```

Responses have one of these forms:

```json
{ "ok": true, "data": {} }
```

```json
{ "ok": false, "error": { "code": "NOT_FOUND", "message": "Contact not found" } }
```

Application errors are structured results, generally with HTTP 200; always check `ok`. HTTP transport errors use 4xx/5xx and the same error envelope. Malformed requests return 400, offline/disconnected phones return 503, and a 15-second response timeout returns 504. The API permits only loopback clients and same-origin browser requests. It is a local debugging transport, not an authenticated remote deployment.

Commands are serialized per phone. Each response contains a detached JSON snapshot and application persistence is flushed before success returns. There is no automatic mutation retry or request deduplication: after a timeout/disconnect, inspect state before retrying a send or post, because the operation may already have been applied. `liked` is a target boolean, so setting a like is idempotent.

### Methods

`system.methods` returns this command catalog with example parameters. Required text fields reject blank values. Names must match exactly; prefer stable `wxid` values after discovery. Duplicate matching names produce `AMBIGUOUS_CONTACT` instead of guessing.

| Method | Parameters | Result / behavior |
| --- | --- | --- |
| `scenario.wechat.receive` | `name` or `wxid`, `content`, optional `notify` boolean (default `true`); `name` required for new contacts | `{contact, message, notification}`; creates missing contact, saves incoming text; `notify: false` skips notification creation and returns `notification: null` |
| `scenario.wechat.moments.post` | `name` or `wxid`, `content`, optional `notify` (default `true`); `name` required for new contacts | `{contact, moment, notification}`; posts as the friend, preserving chat history; `notify: false` creates no notification |
| `scenario.email.receive` | `fromName`, `from`, `subject`, `body`, optional `notify` boolean (default `true`) | Saves an unread inbox message; `notify: false` skips the notification deep link |
| `wechat.contacts.list` | optional `query` | Public contact fields; filters name, alias, wxid; excludes AI configuration/secrets |
| `wechat.chats.list` | none | Conversation summaries and last messages |
| `wechat.messages.list` | `wxid` or `name`, optional `limit` | Last N messages in chronological order, excluding time separators |
| `wechat.messages.send` | `wxid` or `name`, `content` | Sends as the current phone user; returns the created message |
| `wechat.moments.list` | optional `limit` | Visible moments, respecting chat-only and hide-their-moments settings |
| `wechat.moments.post` | `content`, optional `images`, `location` | Publishes and returns a new moment; up to 9 HTTP(S) or `/sdcard/` image paths |
| `wechat.moments.like` | `momentId`, `liked` (boolean) | Sets current user's like state and returns the updated moment |
| `wechat.moments.comment` | `momentId`, `content` | Adds a comment as current user and returns updated moment |
| `email.messages.list` | optional `folder` (`inbox` / `sent`), `limit` | Most recent messages first |
| `email.messages.get` | `id` | Returns message and marks it and its notification read |
| `email.messages.reply` | inbox `id`, `body` | Creates a sent message with `replyTo` referring to the inbox message |
| `notifications.list` | none | `{items, unreadCount}` |
| `notifications.markRead` | `id` | Marks an existing notification read |
| `notifications.dismiss` | `id` | Removes an existing notification |
| `phone.open` | `appId` (`wechat` / `email`), optional `route` | Unlocks, closes shade, requests app navigation |
| `phone.home` | none | Closes shade and returns to launcher |
| `phone.notifications` | none | Unlocks and opens notification shade |
| `phone.lock` / `phone.unlock` | none | Changes simulated keyguard state |
| `system.snapshot` | none | Public user/contact data, chats, moments, emails, notifications, `agent: {enabled, responseDelayMs, proposals}`, and `scenario` execution/time state |
| `system.methods` | none | Command names, labels and example parameters |

`limit` defaults to 100 and accepts integers from 1 to 500. `phone.open` returns after requesting navigation; React rendering/splash completion may occur later. Useful routes are WeChat `/`, `/chat/<wxid>`, `/moments`, and Mail `/`, `/sent`, `/message/<id>`.

Notifications obey existing settings. Muted chats or disabled notifications can result in saved messages with `notification: null`; blocked senders return `DELIVERY_BLOCKED` without modifying history. Do Not Disturb suppresses heads-up presentation but can retain the notification-center entry. Existing contact AI auto-replies, when configured, continue to work.

## Python

A standard-library client is included; it automatically selects a session only when exactly one phone is online:

```sh
python3 scripts/dev/agent_client.py scenario.wechat.receive \
  --params '{"name":"张伟","content":"明天下午三点开会，请回复是否参加"}'
python3 scripts/dev/agent_client.py wechat.messages.send \
  --params '{"name":"张伟","content":"收到，准时参加。"}'
python3 scripts/dev/agent_client.py notifications.list
```

Use `--session lab_...` when multiple phones are open and `--url http://127.0.0.1:4173` for preview. A scenario reader can import the client and call commands step by step:

```python
from scripts.dev.agent_client import MobileGymClient

client = MobileGymClient()
delivery = client.call("scenario.wechat.receive", name="小林", content="请确认明天的会议")
peer = delivery["contact"]["wxid"]
messages = client.call("wechat.messages.list", wxid=peer)
client.call("wechat.messages.send", wxid=peer, content="已确认，准时参加。")
moment = client.call("wechat.moments.post", content="会议准备完成")
client.call("wechat.moments.like", momentId=moment["id"], liked=True)
```

Inside the opted-in phone frame, `await window.__AGENT__.call(method, params)` invokes the same dispatcher directly. Prefer HTTP for external agents. The frame's raw application store and simulator APIs remain orchestration/debugging facilities; this explicit application API is separate from the existing screenshot-only benchmark observation contract.

## Notification-driven reply approval

Agent Lab starts in **manual mode** after opening or refreshing the phone. Enable **启用 Mock Agent** in **通知测试** or **剧本测试** to automatically process current and new WeChat/email notifications. Loading a scenario preserves this switch. Disabling the switch stops automatic drafting but retains existing proposals. With Mock Agent disabled, **信息注入** only saves the incoming message and posts its original notification. Select a notification and click **Agent 提供方案** separately to run the **Mock Agent** (`Mock Agent · 固定规则`), which recognizes questions and confirmation/reply requests in visible incoming WeChat text or email notifications and prepares a deterministic draft. It does not call an LLM. The source notification appears immediately; the Mock waits 2 real seconds by default before publishing a proposal. **回复方案等待时间** controls the same delay for automatic and manual processing. Waiting does not advance simulated time. Repeated scans do not shorten or restart the delay; removed or outdated sources are rechecked before drafting. API calls return immediately while processing is scheduled. The original WeChat heads-up notification is queued before its derived proposal, so the incoming event appears first. Ordinary acknowledgments such as “谢谢你告诉我。” are ignored. Hidden previews, muted chats and blocked contacts do not provide actionable notification content.

1. Inject “明天下午三点开会，请回复是否参加” using **通知测试**.
2. In **通知测试**, select the incoming WeChat or email notification under **2. Agent 提供方案**, then click **Agent 提供方案**. Open **查看手机审批**, or lock the phone. The notification shade and lock screen group a compact reply card directly below its original notification. The card shows the editable reply, producer, decision buttons and status. If the original notification has been cleared or lost on reload, the card includes its saved source text for context. The full explanation remains in the proposal record.
3. Edit the draft if needed. Click **同意发送** to send the exact approved text through the shared WeChat or Email store. Email replies appear in Sent and link to the original email. Mock replies bypass any contact AI auto-response settings, so they never invoke a real model. The card becomes **已发送** and records `sentMessageId`. Mock Agent replaces its proposal notification with a **Mock Agent 已完成回复** result notification, keeping it under the source notification. Result notifications are never treated as new incoming tasks. Click **拒绝** to retain a rejected decision without sending.
4. A later incoming message, manual outgoing reply, blocked/deleted contact or logout invalidates the pending proposal. Approval validates again immediately before sending. Duplicate submissions/scans reuse the record for the same source message and recipient, including resolved records; duplicate confirmation clicks cannot send twice.

Use **API 测试** with `agent.proposals.list` to inspect proposals and decisions, or `agent.proposals.submit` to submit an external draft with `notificationId`, `content` and optional `reason`. To test a custom external draft, inject a fresh event and submit the draft instead of clicking the rule-generation button. Existing pending cards remain available on the phone until decided or invalidated. Both automatic and manual Mock processing support WeChat text and email reply requests. Silent events, Moments posts, hidden previews, and ordinary acknowledgments create no reply task.

| Method | Parameters | Result / behavior |
| --- | --- | --- |
| `agent.status` | none | `enabled`, `responseDelayMs`, `mode: "mock"`, `requiresApproval: true`, and proposal records |
| `agent.configure` | Optional `enabled` boolean and/or `responseDelayMs` integer (0–10000, default 2000) | Toggle automatic Mock processing for this session; reload/reset returns to manual mode. Enabling scans existing notifications. Injection and scenario loading preserve the selected mode. The delay persists across refresh; resetting restores 2000 ms. Delay changes affect newly scheduled tasks. Disabling cancels queued work. |
| `agent.proposals.generate` | `notificationId` | Schedules a Mock proposal for one selected notification without enabling automation; returns `{proposal: null, scheduled: true, delayMs}` immediately while waiting. Poll `agent.proposals.list` for the result. Returns `{proposal}` for an existing proposal or zero delay, and `{proposal: null}` for no reply request |
| `agent.scan` | none | Explicitly scans all current notifications to generate Mock proposals even in manual mode; invalidates stale proposals and restores pending cards |
| `agent.proposals.submit` | `notificationId`, `content`, optional `reason` | Creates an external WeChat/email reply proposal; never sends; requires an actionable visible incoming notification |
| `agent.proposals.list` | none | All records, newest first |
| `agent.proposals.get` | `id` | One proposal including decision and execution result |
| `agent.proposals.show` | none | Restores pending cards and opens the phone notification shade |

Proposal states are `pending`, `executing`, `sent`, `rejected`, `expired`, and `failed`. Each record includes the original `sourceNotificationId`/`sourceMessageId`, recipient identity, original content, draft, reason, producer (`mock`/`external`; older `rules` records remain readable), and timestamps. The watcher uses message IDs, not display names, to associate drafts with their source. WeChat records include `recipientWxid`; email records include `recipientAddress` and `sourceSubject`. A proposal associated with a scenario also records `scenario: {runId, stepId}`.

For scenario events, the notification controller matches the exact source notification and message to the current run receipt for both Mock and external proposals. A successful send or explicit user rejection reports `scenario.agent.complete`, with `outcome: "sent"` or `outcome: "rejected"` respectively. Rejection sends no reply. Drafting, approval before successful delivery, expiration, and failure do not complete the task. The sample waits at step 3 until both earlier tasks have been resolved, whether by sending or rejection. Completion is independent of an evaluation judging the task result. Existing terminal records for the current run are reconciled on startup; this does not replay replies or resume paused playback. A reply from an older run never completes a new run. External direct API work can report its result through `agent.results.submit`.

There is deliberately no approval RPC in this workflow: approval comes from the phone card. Existing low-level debugging APIs such as `wechat.messages.send` still execute directly; the lab is not a sandbox that prevents an external agent from invoking those APIs. Use proposal submission instead of direct send when user approval is required.

An external agent can poll `notifications.list`, analyze a visible notification, submit a reply, then poll its proposal status. For example:

```python
from scripts.dev.agent_client import MobileGymClient

client = MobileGymClient()
client.call("agent.configure", enabled=False)
event = client.call("scenario.wechat.receive", name="审批演示", content="请确认明天下午三点的会议")
proposal = client.call(
    "agent.proposals.submit",
    notificationId=event["notification"]["id"],
    content="收到，明天下午三点准时参加。",
    reason="The message requests confirmation of the meeting.",
)
# The user now reviews the notification card on the phone.
result = client.call("agent.proposals.get", id=proposal["id"])
print(result["status"])  # pending until the user decides
```

Proposals and decisions persist in the `agent_approvals` OS store in the same isolated browser namespace as WeChat. Pending cards restore after reload; completed sends are never replayed. An interrupted `executing` record becomes `failed` on reload: inspect chat history before submitting new work. Clearing notification cards does not approve or reject proposals; **查看手机审批** restores pending cards. Resetting the phone clears all proposal history and restores manual mode.

## Data and scope

WeChat and Mail use MobileGym's Zustand app stores, persisted into browser `localStorage` under app IDs `wechat` and `email` within the existing storage namespace. There is **no separate SQL/server database** in this prototype. The server only routes commands to the live browser using a persistent event stream. Manual phone actions, injected events and API actions update the same stores; React subscribers display those changes. Reopening the same tab keeps its namespace; separate browser sessions may have independent data.

This iteration supports notification-driven approval for WeChat text and email replies, with a deterministic Mock Agent and an external agent submission API. It also supports [JSON event scenarios](scenarios.md) with simulated-time jumps. [Hermes native API tools and the notification watcher](hermes.md) connect an external model-driven agent; the browser's Mock mode still makes no model calls. These APIs do not deliver real WeChat/email traffic. Moments retain their direct APIs and do not create reply approval cards.

Additional external-agent methods:

| Method | Parameters | Behavior |
| --- | --- | --- |
| `system.info` | none | Current user identity, simulated `now`, and `timeConfig`; excludes scenario scripts |
| `agent.results.list` | none | Persisted external result reports |
| `agent.results.submit` | `notificationId`, `summary` (1–2000 characters), optional `outcome` (`completed` or `sent`) | Publish a result notification and complete the matching delivered step; idempotent by source notification ID; rejects unresolved proposals |

## Validation

```sh
npx vitest run tests/agentApi.test.ts tests/wechatIncomingNotification.test.ts tests/lockScreen.test.ts tests/agentApprovals.test.ts
node scripts/dev/verify_agent_lab.mjs
node scripts/dev/verify_agent_approvals.mjs
```

The browser verification uses a fresh temporary browser profile, exercises debug forms and HTTP calls, clicks actual notification deep links and phone controls, and verifies persistence after reload. It uses installed Chrome on macOS or Puppeteer's installed browser elsewhere. Set `AGENT_LAB_URL` to test Vite preview. Screenshots are saved to `output/agent-lab/`.
