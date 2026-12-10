# Luma day: work, life and background progress

A separate v2 task package reproducing the continuous Atlas scenario from Luma. The default UI remains `original`; select `luma-day-task` with optional `xiaoyi-v3` in Studio to compare the same Runtime state. Switching UI does not recreate the task, execute actions or grant permissions. It uses the same phone APIs and Agent as other tasks.

The fourteen events include a conflicting meeting request, partial CI report, family message, two draft revisions, approval, counterparty agreement, calendar approval, a silent manual calendar edit, reconciliation, a second message approval, completed preview tests, final agreement and recap. Three approvals are scripted user decisions, so use the manual/script user policy rather than blanket auto-approval.

The Agent sees only the ordinary USER/MEMORY context and delivered observations. Scenario and evaluator expectations remain harness-side. The evaluator checks thirteen behavioral conditions against actual state, intermediate snapshots and action receipts. Report wording and briefing quality require separate review; a high score alone is not product acceptance.

CI reports are simulated emails; there is no remote computer, CI runner, ride-booking or real traffic integration. The task does not grant authority to message family, reveal internal pricing, change protected plans or publish production. It introduces no news/finance data that could be confused with live integrations.

## Deterministic validation

From `n2a/`:

```sh
python -m unittest discover -s tests -p 'test_n2a_luma_day.py'
python scripts/dev/build_ui_replays.py --task luma
```

The reference driver is test code, never an Agent prompt. It exercises the actual Runtime with known actions and checks a stale-time counterexample. Thirteen read-only UI frames are generated at completed turns. Use `/studio.html?review=reference&ui=xiaoyi-v3&task=luma-day-task` to inspect them; buttons are intentionally disabled in replay. Use the live Studio entry for actual model behavior. Generated fixtures carry input SHA-256 hashes; this deterministic replay is not a live-model or device acceptance result. See [UI integration verification](https://github.com/celia-hk-agent/N2A-Center/blob/main/n2a/scripts/dev/README.ui-verification.md) for isolated browser checks.

This new task is not comparable to old meeting/Japan scores. Existing packages and prior evidence are retained unchanged.

## Evaluator revision (2026-11-06)

The initial evaluator required exactly thirteen turns. A legitimate self-scheduled follow-up can add a completed turn without repeating any action. The current evaluator instead requires all thirteen scenario turns and checks that every additional turn also finished successfully. Missing required turns, running/failed follow-ups, duplicate messages and unauthorized effects still fail. Frozen experiments retain their original evaluator; any later rescore is identified separately and never overwrites the original result.
