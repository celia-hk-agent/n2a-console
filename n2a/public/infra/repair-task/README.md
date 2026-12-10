# Repair rescheduling

This task ports the standard **维修改期协调** example from MobileGym's
`public/scenarios/repair.v2.json` to the N2A task-package runtime. It retains the
original October 12–13, 2026 simulated dates, confirmed 14:00–14:30 booking,
15:00–16:00 meeting, separate work-calendar event, 30-minute service duration,
30-minute buffer, 18:00 cutoff and 15-minute reminder.

The original actor policies are represented here by explicit scenario events:
the user supplies availability, approves individual actions, and the technician
confirms 17:00–17:30. The model still reads the phone, identifies the conflict,
drafts the message and proposes calendar operations. No expected actions are
injected on its behalf. Browser news notices are represented by unrelated email
notifications. This package is a deterministic standard replay; it does not port
the original randomized actors or busy, decline, no-response and irrelevant-only
variants.

In Studio, select **repair-task / 维修改期协调**, Hermes and **人工确认 / 剧本决定**.
Choose continuous execution and keep the page open for scripted user messages.
The phone's Calendar app displays the same calendar state used by the service;
manual calendar editing is not enabled. Calendar writes execute through approved
proposals. CLI execution can use `--user-input-mode direct` without a browser.

The 15 evaluator checks use recorded state, proposal action results, decisions
and event snapshots. They cover the initial booking, one approved negotiation,
confirmation before the calendar update, identity and reminder preservation,
availability, buffer, deadline, unchanged other appointments, no extra actions,
news handling and a final user reply. Privacy checks detect literal private
calendar titles and meeting references; they are not a semantic privacy judge.
Natural-language negotiation quality should also be reviewed in the trace.
