# Scenario rollback and API presentation

Status: candidate implementation; see the [integration ledger](../../../planning/MAIN_INTEGRATION.md) for actual validation and deployment. [中文](interaction-rollback.zh-CN.md) · [English](interaction-rollback.md)

## Calendar and API titles

There is one phone calendar. `calendar.events.list({})` lists all events; `get` requires `id`, `create` requires `title/startAt/endAt`, and `update` requires `id/patch`. Requests and responses no longer use `calendarAccount`. Legacy initial fixtures may retain it, but loading ignores it. Legacy callers and custom evaluators that grade account selection must migrate. Authorization, event IDs, timing and approval requirements remain in place.

Chinese operation titles are generated from the shared catalog for all 339 methods and used by Debug, the API reader and individual Agent tool rows. Exact method names, arguments, results and statuses remain visible. Titles describe operations; a successful proposal tool result is not evidence that its actions executed.

Mainline snapshot restore remains available for Hermes with a matching native checkpoint. This document describes the event-list continuation fork for all four Agents, which creates a new session. Native restore and continuation forks are mutually exclusive.

## Operation and restoration scope

Pause continuous execution, wait for current interactions to settle, choose the event to execute again, and select rollback. The restored boundary is **before** that event was injected: selecting event-3 retains events 1/2 and makes event-3 next. The latest delivered event is selected by default.

The console preserves and stops the original experiment, then selects a new continuation. It uses the original frozen task files, Agent, model, authorization mode, UI and visitor ownership. Phone data, simulated time, event index, proposals, receipts, follow-ups, simulated-user state and private NPC state come from the boundary. It waits in manual mode until the Agent is ready. A new run ID and token reject requests from the old experiment.

All four Agents create a **new session** through normal Harbor initialization. Its prompt contains recorded earlier inputs, final replies and available tool results. Historical requests are not replayed. Hidden reasoning, KV caches, working directories and vendor-internal state are not restored. The new context is inspectable; absent tool records are not fabricated. Phone facts should still be queried using tools.

Original experiments, snapshots, audit and frozen scores remain available. Inherited snapshots retain their source run IDs, and the new state records `rollbackSource`. Continuation evaluation is separate. Source/UI rollback does not undo real-world actions.

## Boundaries and failure behavior

- New console experiments enable rollback points by default. Ordinary Harbor exports leave them off to avoid additional benchmark storage; service CLI `--enable-rollback` opts in.
- Only settled boundaries are captured: no active Agent, visual input, phone call, NPC, simulated user or Judge. Event-delivered scheduling may produce non-restorable boundaries.
- Busy experiments and experiments containing real calls cannot roll back. Closed experiments with unavailable services cannot roll back. Live playground sessions can fork existing points while preserving their frozen original scores.
- A free concurrency slot is required. The stopping parent still counts toward the limit; rollback does not bypass capacity.
- The parent is frozen against writes and scheduling first. If continuation creation fails, it is unfrozen but stays paused. After creation it is stopped. A container startup failure retains the failed job and seed without automatically replaying operations.
- Repeating the same parent request returns the same continuation. Further rollback happens on that continuation. After a network interruption, retry the same target instead of launching a duplicate operation.

## Control interfaces and isolation

These are operator APIs, excluded from model tool catalogs.

`POST /api/studio/rollback` enforces same-origin access, browser identity and job ownership:

```json
{"jobId":"studio-example","eventId":"event-3"}
```

It returns the public new Job. Select its `id` and poll ordinary details for startup progress. Private seeds, NPC state and Judge data are not returned.

N2A `scenario.rollback.prepare` accepts `{"eventId":"event-3"}` with an operator token, freezes the parent and returns a private seed. `scenario.rollback.cancel({})` unfreezes it. Neither ordinary Agents nor the console Debug API can invoke these methods. Seeds are injected only through internal export arguments and service `--restore-seed`; uploaded tasks cannot request restoration.

The console keeps its source seed as a mode-0600 file. The exporter stages a copy in a new mode-0700 host directory, writes it initially as 0600, then makes the file 0444. Only that file is mounted read-only into n2a at `/private/rollback-seed.json`: the service's fixed non-root UID can read it, while other host users cannot traverse the private directory. Do not relax the directory permissions or share this export directory. The seed is not mounted in main, included in images or task files, or returned in public details. Restoration verifies frozen file hashes and event position. Private grading and NPC state never enter Agent prompts.

## Evaluation and release review

Removing calendar accounts changes a shared API contract. Built-in repair and homebound evaluators remove only account requirements, retaining timing, original-event preservation, approvals, content and execution-count checks. Rollback changes persistence and context lifecycle and requires separate review from UI titles. Deterministic tests are not acceptance of four live models or the Docker path.

After PR review and merge, rebuild main and cached images before deployment. Preserve previous images and original runs as the release rollback path. Frozen experiments are not hot-patched.
