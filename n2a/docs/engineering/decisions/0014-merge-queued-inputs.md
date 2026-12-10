# ADR 0014: merge queued notification-like inputs into one Assistant turn

Date: 2026-11-20. Status: accepted and implemented locally (branch `merge-queued-inputs`, based on `feat/dynamic-demo-script`); deterministic tests only. Original branch verification was deterministic only. Integration amendment (2026-11-20): both graded and ungraded tasks now default off; demo-wang-meeting explicitly opts in. Integration delivery and model evidence are recorded in the current status ledger.

## Context

`Runtime.enqueue` creates one inbox entry and one turn per input: an App notification, an NPC reply that arrives as a notification, a due follow-up, decision feedback, a check-in, an owner message. The Agent handles turns strictly one at a time (`agent.turn.next` → work → `agent.turn.finish`). A real Assistant turn makes several model calls and takes 15–50 s. Inputs that arrive while 小艺 is busy each became their own queued turn, processed back to back; in one profiled real run 3 of 28 turns started while another input was already queued behind them. Each extra turn repeats the context reads and pays the full turn latency, and the model sees related inputs separately.

## Decision

When a worker claims the next turn (`agent.turn.next`, with or without `requestId`), the first queued turn is claimed as before. If its input is *mergeable*, every following queued turn whose input is also mergeable joins it, in arrival order, until the first queued turn that is not mergeable.

- Mergeable input kinds: `notification`, `follow_up`, `user_decision`, `checkin`. Owner chat (`user_message`, including messages from the phone's notification/board context, simulated-user replies and visual input) and any turn marked `source: "manual"` are never merged, neither as the claimed turn nor as an absorbed one. Stopping at the first non-mergeable queued turn keeps arrival order: a notification queued after an owner message is never answered before it.
- The claimed turn keeps its own `id`, `eventId`, `inputId`, `notificationId`, `claimRequestId`, `startedAt` and deadline. When it absorbed others it also records `inputIds` (all inputs, arrival order) and `mergedTurnIds`.
- Each absorbed turn keeps its record and gets `status: "merged"`, `mergedInto: <turnId>`, `mergedAt` and the claiming `worker`. `merged` is terminal for that record; its handling state is the state of the turn in `mergedInto` (`Runtime.turn_status`). Receipts, follow-ups and notifications keep pointing at the turn created for their event.
- Turn descriptor (`agent.turn.next` / `agent.turn.recover`): `turnId`, `eventId`, `input` and `notification` still describe the primary (first) input. New `inputs: [{eventId, input, notification}]` lists every input of the turn in arrival order; it is always present (one element for an unmerged turn). `deadlineAt` is unchanged: the primary's claim time plus `agentTurnTimeoutMs`, bounded by the run deadline. The absorbed inputs waited before the claim, and the run deadline already bounds queue waiting.
- Tool writes need the primary `turnId`; an absorbed turn ID is not an active turn. `agent.proposals.submit` may reference any input or notification of the turn; the proposal's `eventId`, `sourceInputId` and `sourceNotificationId` come from that input. A proposal update whose actions all address the recipient of one input's incoming notification is attributed to that input (`updatedByEventId`, `sourceNotificationId`); otherwise to the primary as before. `agent.turn.finish` with `proposed` accepts proposals of any event in the turn.
- On finish, every input's event is evaluated (`after_agent_turn`, the primary's `turn:` checkpoint is the `before` for all) and gets its own `after_turn` snapshot, in arrival order. Timeout, abort, runtime-error, simulated-user and NPC failure paths write `after_timeout` / `after_failure` for every event of the turn.
- Delivery dependencies (`dependsOn`, `advanceWhen: agent_turn_finished`) treat an event whose turn is `merged` as terminal only when its handling turn is terminal. Busy checks (`queued`/`running`: planner quiet, rollback/fork, completion, manual-step waits) need no change, because the handling turn is `running` while the merged inputs are worked on.
- The Hermes observation (`integrations/n2a_hermes/prompt.py`, also used by the ACP connector) adds `inputs` and a generic `responsePolicy.mergedInputs` instruction only when a turn has more than one input; a single-input observation is byte-identical to before. No scenario-specific text.
- The built-in mock handles every merged notification, then finishes once.
- Studio: the activity panel shows the absorbed input inside the handling turn (no separate empty group) and labels it “N 条输入一起处理”; the event list shows a merged event with its handling turn's state.
- Option: `execution.mergeQueuedInputs` (boolean). An explicit value wins. Without it, merging is off for both graded and ungraded tasks. The dynamic demo explicitly enables it; existing Luma streams retain one input per turn. Existing evaluators attribute actions, replies and completion to one input per turn (`all(turn.status == 'finished')`, an event's turn carrying the `finalResponse`, an action's origin read from the turn's single `inputId`); with merging on, the Japan travel evaluator's deterministic replay changed verdicts (P03 `FAIL` and R05 `BLOCKED` became `UNOBSERVABLE`). A graded task opts in only after its evaluator understands `merged` turns and `inputIds`.

## Alternatives

- Merge at enqueue time (append to a queued turn). Rejected: receipts, before-event snapshots and rollback points are written per event at delivery; mutating a queued turn would also merge inputs that a later claim could have handled separately with the same latency.
- Merge owner messages too. Rejected: owner chat has reply/interaction semantics (`agent.interaction.respond`, reply-to, simulated-user replies, manual-step planning reasons) bound to exactly one message.
- Skip over an owner message to merge notifications behind it. Rejected: it reorders inputs.
- Extend the deadline per merged input. Not adopted: one turn's work is bounded by the same per-turn budget; the change can be revisited with live measurements.

## Consequences and compatibility

- Fewer turns when inputs pile up. The model must handle several inputs in one turn; whether it does so well is not yet measured with a real model.
- `merged` is a new turn status. Consumers that treat “not queued/running and not finished/failed/timeout” as unknown must resolve it through `mergedInto`. Older states without the new fields load unchanged: `turn_members` falls back to the turn itself, and `inputs` is derived on read.
- Existing runs without an explicit option retain one input per turn, including ungraded runs. Only tasks opting in merge on their next claim. Frozen experiments keep their original service code.
- Scenario forks record an absorbed input in the rollback history with an empty reply and `repliedWithInputId` naming the input whose turn answered it.

## Affected contracts

[Service API](../../api/n2a-service.md), [Harbor/Hermes API](../../api/harbor-hermes.md), [harbor.md](../../../infra/content/harbor.md) 「排队输入合并成一轮」, `task_packages/schemas/task.schema.json` (`execution.mergeQueuedInputs`).

## Verification

`tests/test_n2a_merged_turns.py` (deterministic, no model): two notifications queued behind a running turn become one turn with both inputs and a `merged` record; owner messages are never merged and keep order; every event is evaluated and snapshotted on finish and on abort; proposals for a later input belong to its event; `agent.turn.recover` returns the same merged descriptor; the mock worker; the Hermes observation; the option off and both graded/ungraded defaults. `tests/test_n2a_followups.py` (ungraded travel copy) now expects two supplier notifications that arrive together in one turn. Studio `tests/studioTraces.test.ts`. The original branch had no live verification. Integration on 2026-11-20 observed one absorbed input with its handling turn completed in an ungraded fictional Studio demo; see the status ledger and integration evidence. This does not establish general model quality on merged inputs.
