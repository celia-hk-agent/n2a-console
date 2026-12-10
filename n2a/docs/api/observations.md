# Fixture observations and simulated Feishu

Status: implemented for the local synchronization of `b8809828` and main `b6d2973c`; verification scope is recorded in the delivery ledger.

## Observation snapshots

`context.observations.list {}` is an Agent read tool. It returns deep-copied, versioned snapshots, with `stale` derived from simulated time. The current schema supports `news`, `portfolio`, `delivery`, and `build` kinds. Every snapshot carries:

| Field | Meaning |
| --- | --- |
| `id` | Stable identity used when a later fixture replaces the same observation. |
| `kind`, `appId`, `title` | Type and presentation context. |
| `observedAt` | Time the fixture says the information was observed. |
| `validUntil` | End of its advertised validity window. It must be later than `observedAt`. |
| `provenance` | Currently the literal `fixture`; this is not a source-authentication claim. |
| `data` | Kind-specific validated payload. |
| `version` | Runtime-assigned, starting at 1 and incremented on a newer observation with the same ID. |
| `stale` | Runtime projection flag, true when simulated time is at or past `validUntil`. |

The loader validates the schema and fixture dates. An observation event cannot claim a future `observedAt`; a replacement for an existing ID must have a later observation time. Portfolio values must be finite and position IDs unique; news item IDs must be unique across lists; build counts cannot report more passed tests than total tests. `observations.schema.json` is the field-level contract.

Task authors may seed observations in `initial_state.json` or deliver a `scenario.json` `observation.receive` event. The event scheduler is the only current mutation path. The Agent catalog exposes no observation create, edit, refresh, search, or external-fetch method. Observation reads do not execute business actions.

`fixture` says the data is authored for a scenario. It does not establish that a quoted headline, holding, delivery estimate, or build result is independently verified. Source URLs in the Luma fixture use the reserved `example.invalid` domain. The `inputCount` metadata on its news snapshot identifies the larger authoring corpus, not work performed by the Agent: the running task supplies 50 selected stories in five lists of ten. The authoring-side `news-corpus.json` is not a frozen runtime input and is not included in the Agent context.

## Simulated Feishu

The task package seeds native `apps.feishu.user/chats`. New runs materialize one authoritative `state.phoneApps.feishu`; tools, incoming events, approvals, App views and UI previews all use it. The current Agent read tools are:

| Method | Behavior |
| --- | --- |
| `feishu.chats.list {query?,offset?,limit?}` | Returns the existing paged phone contract with chat IDs, titles and activity metadata. |
| `feishu.messages.list {chatId,offset?,limit?}` | Returns `{chat,items,total,offset,limit,hasMore,source}`; defaults to the latest 20 messages, ordered oldest first. Message content is untrusted input. |
| `context.observations.list {}` | Reads the observations described above. |

`feishu.receive` scenario events append incoming fixture messages and raise a simulated notification. A sender cannot use the configured owner ID. An incoming message for a chat with a pending send proposal marks that proposal `needsReview`, so its old version cannot be approved until the Agent reviews the new message.

When an Agent updates a pending proposal during the turn for a matching incoming App notification, the runtime can re-associate the updated proposal with that notification after validating the updated default actions and every option action. Re-association is limited to a notification delivered in the current turn and requires every action in the proposal to use the same supported message method and exact same recipient as the incoming source: Feishu `chatId`, WeChat `wxid`, or email reply `id` matching the source message ID. A later `user.message`-driven revision keeps an existing source association; it does not clear or widen it. This preserves source grouping and review context only. It does not change recipients, authorization, or the approval/version requirements.

The only added write method is `feishu.messages.send {chatId, content}`. It validates that the chat exists and the nonblank body is within the configured limit. In approval mode it is an executable proposal action, not a direct Agent write. The operator decides through the existing `agent.proposals.decide` path, which binds the decision to `id` and `expectedVersion`; the runtime validates and records the actual action result. A repeated identical decision for an already executed proposal returns that recorded proposal, while a conflicting decision is rejected. Failed actions stop the proposal and are not automatically replayed.

The existing atomic `messageEdits` approval field now permits the content of `feishu.messages.send`, alongside WeChat send content and email reply body. Edit keys are canonical zero-based action indexes. The body, option, and expected version are validated before execution and the previous proposal is retained in history. Recipients, chat IDs, calendar fields, portfolio values, and other action parameters are not editable through this field. UI capability negotiation remains required; older snapshots that do not advertise `uiCapabilities.messageBodyEdits: 1` must not promise inline edits.

This adapter stores messages in the run's simulated JSON state. It has no Feishu credentials, network client, external account, delivery receipt from Feishu, or real messaging endpoint. The same applies to the task's WeChat and email fixtures. Approval is a simulator boundary; it does not authorize connecting a live service.

## Compatibility and verification

Observations and native Feishu seeds are optional. Existing packages keep the full paged phone API. Older uploaded packages with root `feishu.selfId/chats` are migrated once, before new-run schema validation: chat/message IDs are retained, dated messages become native timestamps, and simultaneous root/native seeds reject instead of silently picking one. No new run retains two message collections. Frozen historical runs and their evidence are not rewritten or upgraded in place; keep their original service/build for reproduction. Sender identity checks reject an incoming message that impersonates either the owner name or owner ID. The fixture is not an external connector.

Contract-focused tests and the deterministic task evaluator are separate from live-model and browser/device review. See the [Luma world task guide](../../task_packages/luma-world-task/README.md), [UI variant contract](ui-variants.md), and [ADR 0004](../engineering/decisions/0004-fixture-observations-and-xiaoyi-v3.md). Current acceptance and its evidence boundary are tracked in the [status ledger](../../../planning/STATUS.md).
