# ADR 0013 — Manual steps: frozen demo time and planning on 执行下一个

Date: 2026-11-19. Status: accepted, amended four times the same day (decision points no longer apply to manual demo steps; the phone shows what a plan changed before the jump; invisible events ride with the next visible delivery; a new script NPC message counts as a planning reason and the planner keeps NPC promises — see the Amendment sections below); decided by the delivery planner on the owner's request; implemented locally on `feat/dynamic-demo-script`; not released, not deployed. The first version was tried in a live Studio run on 2026-11-19; the amendments have not been. Owners: Runtime / Studio. Amends [ADR 0015](0015-dynamic-demo-script.md) for manual stepping only; continuous delivery keeps ADR 0015.

## Context

The owner drives the dynamic-script demo by hand in Studio and only uses 执行下一个 (`scenario.next`), never 连续运行 (`scenario.start`). In the run of 2026-11-19 (`studio-6dc5357ea133`, `startMode: manual`, `clockMode: realtime`) phone time and live sources kept moving between clicks, because the realtime clock flows with wall time by design. The demo clock was frozen, but a click under it did not finish a step: a scene change only started its transition and needed a second click to deliver, a jump within 30 simulated minutes got a 3 second delay instead of an overlay, and pending suggestions could hold the click (ADR 0015 owner wait). The EventScheduleAgent planned as soon as a decision point resolved, independently of the operator, so the plan could land in the middle of the owner's handling and the next delivery did not reliably wait for it.

The owner asked for: time frozen until the click; every click that moves the clock forward shows how much time passed and what time it is; the planner runs when the operator clicks and the owner has interacted with the Assistant since the last plan, and the delivered event reflects that plan.

## Decision

- **Clock.** The demo clock plus manual stepping is the supported way to drive a demo by hand. The realtime clock is unchanged (it must keep flowing for other tasks); Studio labels the choices 实时（时间一直走） and 演示（点一步走一步）, explains the difference and keeps defaulting script tasks to demo. Studio does not silently remap 实时 to demo, because realtime is a valid, different experiment.
- **A click is a step that finishes.** `scenario.next` stores a manual step (`state.script.step`, or `state.clock.step` for non-script demo runs) and `tick()` carries it through planning, the transition and short waits until one delivery happens. A click while the Assistant has a queued or running turn, a visual user input or simulated user is pending, a decision point is open, or nothing is left, is refused with the reason and nothing is queued. A second click while a step is pending only reports its wait.
- **Transition.** Under the demo clock a manual step shows the transition for every forward jump of at least one simulated minute (`transition_ms`), regardless of the same-scene gap, and delivers smaller jumps at once. The click is an explicit operator decision, so it does not wait for the owner's pending suggestions (`ownerWait` is cleared; the suggestions stay pending).
- **Planning trigger for manual steps.** Before delivering, a click plans first when, since the last plan started, the owner interacted with the Assistant — sent it a message (`user.message.submit`, turns with `source: "manual"`, including messages about a suggestion or notification) or approved/rejected one of its suggestions (approving a drafted reply is how the owner answers in a chat the Assistant drafted) — or a decision point was resolved while stepping manually. Direct owner messages that bypass the Assistant, scripted user messages, NPC replies and follow-ups do not count. The baseline is taken whenever any plan starts running. Without a reason the click delivers immediately. The planner input gets a plain `decision.meaning` explaining a plan without a question; the system prompt, tools, limits, claim/submit protocol, planner credential scope and re-validated atomic commit are unchanged.
- **The plan completes before delivery.** The step waits for the plan to be applied or to fail (model error, validation, 90 s, 105 s rule); a failure delivers the unchanged script. Under the demo clock the phone is covered with 正在安排剧情… at the current time while the plan runs; then the normal transition announces the actual jump.
- **Continuous delivery is unchanged.** A decision point resolved while `auto` is on plans at once, as before. Resolved while stepping manually, it is deferred to the next click (audit `deferred: "step"`); switching to 连续运行 plans it immediately.
- **Script NPC replies** under the demo clock keep their +2 simulated minutes per message, delivered as soon as the NPC answers. This is the only movement of the clock between clicks and has no transition; it follows an owner action, not wall time.

## Amendment 2026-11-19: decision points do not apply to manual demo steps

Status: accepted (the owner's request during the live run `studio-c6df7a28b097`; implemented locally, deterministic tests only).

Context: playing demo-wang-meeting with the demo clock and manual stepping, the owner still met the decision point: a 决策点 card with a 剩余 countdown, a 超时（分钟） editor and 当作没回复, and a click refused while a question was open. They had to raise the timeout to 20 minutes (`script.await.configure`) to keep playing. The question, its wall-clock timeout and the 5-minute owner wait are concepts of continuous delivery; in manual stepping the trigger is already fully defined by "clicked 执行下一个 and the owner interacted with the Assistant since the last plan".

Decision, for the demo clock with manual stepping (`clockMode: demo` and `auto` off) only:

- **No decision points.** A delivered event's `await` block opens no question: no `script.await.opened`, no timeout, no `{waiting: "decision"}` refusal, no deferred resolution. The author's `await` blocks and the schema stay; they apply again under 连续运行 to events delivered there. Studio shows no decision card, countdown, timeout editor, 当作没回复 or 决策点 timeline mark in this mode.
- **Leftover questions.** A question opened under 连续运行 is dropped when the operator clicks 执行下一个 or pauses (audit `script.await.dropped` with `eventId`, `status`, `resolution`, `by: "step" | "pause"`); it does not count as a planning reason. A resolved question whose plan was already requested stays with that plan, which records it as before. Switching back to 连续运行 opens questions only for events delivered from then on; each gets its full timeout from its opening.
- **No owner wait.** A click and `scenario.pause` clear `ownerWait`; it is created only by continuous delivery.
- **Planning trigger** is only the interaction rule above (owner messages to the Assistant, decided suggestions since the last plan started); plans from a click have `trigger: "step"`. The planner input no longer depends on a question: `decision` keeps `meaning`, and adds `interactions` — each owner message with the Assistant's final reply and each decided suggestion with its summary, recommendation, decision, chosen option, status and action results. Two sentences of the system prompt now name this second reason for a call and the `interactions` field; method, boundaries, tools and limits are unchanged.
- Continuous delivery, the realtime and event clocks (including realtime manual stepping, which still refuses a click while a question is open), and non-script tasks are unchanged.

Alternatives considered: letting the click resolve an open question as no-reply (`by: "step"`) and keeping the card without a countdown — rejected by the owner because the question itself plays no role once the trigger is click plus interaction; pausing the timeout only while stepping manually — same reason.

## Amendment 2 (2026-11-19): show what the plan changed before the jump

Status: accepted (the delivery planner's design on the owner's request; implemented locally, deterministic tests and static fixture screenshots only, not tried in a live run).

Context: after a manual step's plan, the 正在安排剧情… cover went straight to the jump overlay, so the people watching never saw what the EventScheduleAgent changed; the only trace was a one-line 剧情已更新 · summary in the operator's side panel.

Decision, for manual steps under the demo clock whose step planned (`step.planId`):

- **Review phase.** After the plan is applied or fails, and before the step's jump transition, the step sets `transition = {kind: "review", planId, planStatus, changeCount, eventId: null, fromSimAt: now, toSimAt: now, startedAt, durationMs}` and waits `durationMs` (`{waiting: "review"}`, audit `scenario.step.review`), then marks the step `reviewed` and continues as before. Studio's phone overlay shows a 剧情已调整 card (the planner's `summary` plus one line per changed event), 剧情无需调整 with the summary when nothing changed, or 按原剧本继续 with the failure reason.
- **Change list.** At commit the Runtime derives `plans[].changes` from the draft and the pre-commit script (`script.plan_changes`): one net entry per touched event `{op: add/update/remove, id, kind, who, reason, before, after}` (author-format sources, `who` a display name), dropping events added and removed, or changed back, within the plan; sorted by event time. The plan also records `simAt`. The audit `script.plan.applied` carries the same `changes`. Studio formats the lines with a pure helper and reuses them in a 剧情调整记录 history in the script panel; older plans fall back to `ops`.
- **Duration.** Script pacing `plan_review_ms` (default 6000) plus 1.5 s per change beyond three, at most 9 s more.
- **Toggle.** Script pacing `show_plan_changes` (boolean, default `true`). `false` skips the review (no spoilers for guests): the cover goes straight to the jump. It is a task-package setting frozen with the run, chosen over a Studio operator setting because the Runtime must know it to skip the wait and the choice is recorded with the run.
- **Ticks and clearing.** While the review only waits for time, `tick()` stays on its lock-free fast path. A new Agent turn does not withdraw it; `scenario.pause`, `scenario.start` and rollback clear it with the step.
- **Unchanged.** Continuous delivery (no review card), the planner's input, system prompt, tools, limits, claim/submit protocol and planner credential scope.

Alternatives: deriving the lines in Studio from `meta.changes` and `removed` (exact, but the per-plan net diff is harder to reconstruct after later plans touch the same event; rejected for the server-side record); a Studio-only toggle (cannot skip the Runtime's wait, and is not recorded with the run).

## Amendment 3 (2026-11-19): invisible events ride with the next visible delivery

Status: accepted (the delivery planner's design on the owner's request; implemented locally on `demo-silent-events-no-click`, deterministic tests only, not tried in a live run).

Context: stepping demo-wang-meeting by hand, `S04_wang_knows_new_time` and `S04_zhaomin_sent_notice` (`npc` with `send: false`) each took a click of their own while the phone showed nothing; the silent S04 email did the same.

Decision, for script runs under the demo clock with manual stepping (`auto` off):

- **Invisible events.** A silent WeChat, SMS or email (`mode: "silence"`, author `silent: true`) and a script NPC's private note (`npc` with `send: false`). A silent delivery lands in the App but raises no notification and starts no Assistant turn, so nothing pops up; it counts as invisible for clicks, while still landing in the data at its own time. An `npc` event that sends (even silently) is visible for this rule: its reply is a later delivery of its own.
- **Batching.** When the next pending event is invisible, the click takes it and the following invisible events in script order, up to the first visible event, the first one due at or after the earliest live source, or the end of the list, and delivers them in the same click as the next visible delivery (the visible scripted event, or a live source due no later than it). All of them must be due no later than that event; otherwise, or when a candidate has `dependsOn`, `delayAfterMs` or `advanceWhen`, nothing is batched and the step delivers one event as before.
- **Order and records.** A plan due on the click runs first, then the review (amendment 2), then one transition announcing the visible delivery's time; nothing lands before. Then each invisible event is applied in order through the normal path at its own time (receipt, NPC note, audit, restore point, capture), then the visible delivery. `scenario.step.ended.eventIds` lists every event of the click and the click's result carries `receipts`. If the visible delivery is a live source whose NPC reply is not ready, the step waits before applying any of the run.
- **Trailing.** When only invisible events remain, one click delivers them all; the run completes as before.
- **Unchanged.** Continuous delivery, the realtime and event clocks, non-script runs, the review phase and the planner.

Alternatives: counting silent deliveries as visible (rejected: nothing on the phone changes, and the owner only finds them by opening the App); skipping invisible events at the click and applying them later (rejected: notes and data must exist at their own time before the visible event, and receipts and restore points must stay per event).

## Amendment 4 (2026-11-19): NPC messages are a planning reason; the planner keeps NPC promises

Status: accepted, explicit; integrated with Amendments 2 and 3 as settle → plan → review → jump → batch (the owner's request after the live run `studio-3cb9c2c15266`; implemented locally on `planner-npc-promises`, based on `feat/dynamic-demo-script`; deterministic tests and offline replays against the real external planner only, no live Studio run yet).

Context: at Monday 09:06 the NPC 李航 replied on WeChat 「预算表数据我下午 2 点前更新到共享盘」 and the operator clicked 执行下一个 in the same simulated minute. The click planned (the owner had approved two suggestions); the NPC reply had been delivered before the plan started and was in the planner's `record`. The planner (`claude-sonnet-5-5`, effort low) returned no ops, the clock jumped to a 16:30 follow-up, and 李航 never reported. The system prompt asked whether people kept what they had said they would do, but did not ask to schedule it. Separately, a promise made while the owner had not interacted with the Assistant could never be planned for, because only owner–Assistant interaction counted.

Decision:

- **Reason.** A message a script person wrote to the owner through the NPC model since the last plan started (a finished NPC job of a `people` entry: replies and `npc` events that send) is a planning reason for 执行下一个: `{type: "npc_message", jobId, npcId}`. Authored fixed-text `wechat`/`sms`/`email` events are already in the script and do not count. The baseline gains `interactionBaseline.npcMessages`; a baseline written before this amendment (no such key) treats existing NPC messages as seen, so running experiments do not plan retroactively.
- **Ordering.** A click while a script person's NPC job is queued or running (including a reply to an owner message the tick had not yet seen; the click queues it first) does not decide yet: the step waits (`{waiting: "npc"}`, `step.settling: true`), then computes the reasons once the message is written or the job failed, and records `scenario.step.settled {stepId, planId, reasons}`. A plan that is requested waits for a quiet world as before, so the message is in its input. With Amendments 2 and 3 a step runs settle → plan → review → jump → batched delivery.
- **Input.** `decision.interactions` adds `{type: "人物发来消息", time, who, name, channel, content}` per `npc_message` reason (the same message stays in `record`), and `meaning` names which kinds of news there are. `calendar[].startAt/endAt` now carry local times; they were always null because calendar events store `startTs`/`endTs`.
- **Prompt.** One generic method step (「兑现承诺」): for something a person said in the record that they would do or answer by a time after now and no later than the last script event, with nothing scheduled covering it, add an `npc` event for that person at or before the promised time whose instruction has them report the result in character (done, or partly done and why); add nothing if it is covered, already kept, cancelled or no longer needed; do not infer promises from other people's words or guesses. The background and input sentences name the new reason. Tools, limits, claim/submit protocol, validation and planner token scope are unchanged.

Alternatives considered: a deterministic promise extractor in Runtime — rejected, promises are free text and the planner already reads the record; planning on every click — rejected as before (cost and waiting); counting authored script messages too — rejected, they are known to the script and would add a plan after most scripted messages.

Consequences: a click after any NPC message now plans (about 4–12 s with the external Claude planner), including after the planner's own `npc` events, whose reports may carry new promises. A slow NPC model delays the click by the time it takes to write. Evidence: replaying the frozen input of that click with the new fields against the real external worker, 8 of 9 plans added a 李航 `npc` event at 13:50, 13:55 or 14:00, 1 added nothing (5 of 6 before rebasing onto the 赵敏 email change, 3 of 3 after); two no-promise controls (李航 only acknowledges; 李航 only commits to bring data to the meeting), each run twice, added nothing; the previous prompt with the new input added nothing in 3 of 3.

## Alternatives

- **Remap 实时 to demo for script tasks:** rejected; realtime is a legitimate clock for other experiments and the recorded `clockMode` must mean what it says.
- **Queue a click while the Assistant is mid-turn:** rejected for now; the button is already disabled then, and a queued click would deliver at a moment the operator did not choose.
- **Plan on every click:** rejected; most clicks follow no owner decision, and each plan costs 5–90 s of waiting and model spend.
- **Keep planning at decision resolution in manual mode too:** rejected; it plans while the owner is still acting and either plans twice or delivers events planned against an older record.
- **Hold manual clicks for pending suggestions (ADR 0015 owner wait):** rejected for clicks; the operator who clicks has decided to move on. Continuous delivery keeps the hold.

## Consequences

- Manual-step runs plan at different moments than continuous runs; compare them through `script.plans` (`trigger`, `reasons`) and the audit (`scenario.step`, `scenario.step.ended`, `script.await.resolved` with `deferred`).
- A pending step makes ticks take the write transaction during the transition (as continuous pacing already did); the planning wait itself uses the lock-free fast path.
- Rollback clears a pending step; `scenario.pause` withdraws it (a requested plan still completes).
- Ordinary scenario tasks on the event or realtime clock still deliver one event per click with the existing waits.

## Affected contracts and verification

[N2A service API](../../api/n2a-service.md#manual-steps-scenarionext-2026-11-19), Chinese [Harbor handbook](../../../infra/content/harbor.md), [implementation record](../../../../planning/2026-11-17/动态剧本实施记录.md). The amendment is covered by `ManualStepTests` (`test_manual_demo_steps_ignore_decision_points`, `test_question_left_open_by_continuous_delivery_is_dropped_by_a_click`, `test_pause_drops_the_question_and_the_owner_wait`, `test_plan_only_after_owner_interacts_with_xiaoyi`), `ManualStepCompatibilityTests.test_realtime_clock_manual_steps_keep_decision_points` and the Studio timeline test. Verified only by deterministic tests with stubbed or offline planners (`ManualStepTests` in `tests/test_n2a_dynamic_script.py`, `tests/studioDynamicScript.test.ts`); browser appearance of the planning cover and a live Studio run with the real Assistant and the external planner are not yet verified.

Amendment 3 is covered by `ManualStepTests` (`test_one_click_delivers_silent_events_with_the_next_visible_event`, `test_a_short_jump_returns_every_receipt_of_the_click`, `test_silent_messages_land_in_order_and_notified_ones_keep_their_own_click`, `test_trailing_silent_events_take_one_click_and_complete_the_scenario`, `test_rollback_points_stay_per_silent_event`, and `test_plan_only_after_owner_interacts_with_xiaoyi` for plan → review → jump → batch); no browser or live run.

Amendment 2 is covered by `PlanReviewTests` in `tests/test_n2a_dynamic_script.py` (including the no-write-transaction check) and `tests/studioPlanReview.test.ts`, and was looked at only in static fixture screenshots of a separate build.

Amendment 4 is covered by `ManualStepTests` (`test_new_npc_message_is_a_reason_and_the_planner_sees_the_promise`, `test_click_while_an_npc_is_writing_waits_for_the_message_then_plans`, `test_npc_writing_that_fails_delivers_without_planning`, `test_baseline_from_before_the_amendment_does_not_replay_old_npc_messages`, `test_npc_message_lookup_covers_email_and_sms`, `test_planner_calendar_carries_event_times`) and by offline replays of the frozen `studio-3cb9c2c15266` planner input against the real external worker (local, not committed); a live Studio run with the change has not been done.

Integration amendment (2026-11-20): skipped proposal decisions are consumed inside the same pending manual step. Their own delays stay suppressed across transition ticks; ordered `skippedEvents` survive waits and `scenario.step.ended.eventIds` includes them before the delivered event. Manual decisions themselves never advance the timeline. All input, Agent, dependency and source gates remain in force.
