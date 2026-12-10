# Engineering decision records

Create an ADR when changing cross-component ownership, authority, persistence, compatibility or evaluation semantics. Routine styling and bug fixes use a change note. `accepted` approves a decision, not a claim that implementation passed.

| ID | Status | Decision |
| --- | --- | --- |
| [0001](0001-document-and-evidence-lifecycle.md) | accepted | Canonical docs, current status, immutable historical context and separately versioned evidence |
| [0002](0002-source-linked-briefings.md) | accepted | Source-linked briefings remain distinct from execution authority and receipts |

New records state date, status (`proposed`, `accepted`, `superseded`, `rejected`), context, alternatives, decision, consequences, affected contracts and verification. A successor links to its predecessor; preserve both. Product architecture in the [personal-center RFC](../../api/personal-center-evolution.md) and [Celia v2 audit](../../../../planning/2026-11-06/Luma到Celia体验审计与重构方案.md) remains proposed, not retroactively accepted by this process decision.
- [0003 — Read-only claim recovery](0003-readonly-claim-recovery.md): recover a correlated committed claim without repeating the write; active, with fault-injection evidence and live-run follow-up pending.
- [0004 — Fixture observations and Xiaoyi V3](0004-fixture-observations-and-xiaoyi-v3.md): keep the new observation/news/portfolio and simulated Feishu inputs fixture-backed and approval-gated; V3 is available in the normal selector; full product acceptance remains pending.
- [0005 — In-place commands](0005-in-place-command-context.md): keep UI observations and reply disposition separate from execution authority; preserve exact delivery identity and unresolved interactions.

- [0006 — Visible batch approval](0006-visible-batch-approval.md): bind Now approval to the reviewed versions and drafts, disclose hidden/complex scope, stop on partial failure without expanding Runtime authority.
- [0007 — Short action requests](0007-action-request-approvals.md): show a concise action intent with complete editable text on demand; bind requests to proposal versions and retain batch scope/failure guarantees.

- [0008: Mobile UI/mainline compatibility](0008-mobile-ui-mainline-compatibility.md): accepted compatibility boundary for the local merge candidate; publishing choices remain in its review.

- [0009: Optional UI and native Feishu state](0009-optional-ui-native-state.md): accepted for latest-main synchronization, native state ownership and local feature preservation.

- [0010 — Live phone clock](0010-live-phone-clock.md): separate continuously flowing phone time from manual scenario admission, preserving event alignment and frozen evidence.
- [0011: Follow-up registration and run lifetime](0011-followup-registration-lifetime.md): accept future registrations beyond scenario end while keeping the experiment lifetime and delivery semantics unchanged.
- [0012: Inactive users and scripted decisions](0012-inactive-user-decisions.md): preserve unattended proposals, skip redundant scripted decisions after manual choices, and retain event receipts without extra Agent input.
- [0013 — Manual steps and planning on 执行下一个](0013-manual-step-planning.md): under the demo clock a `scenario.next` click is a step that finishes (plan, transition, delivery) with time frozen between clicks; any forward jump of a simulated minute is announced; the EventScheduleAgent plans on the click when the owner interacted with 小艺, an NPC wrote a new message, or a question resolved since the last plan; continuous delivery keeps ADR 0015. Verification and remaining model/device limits are recorded in the [status ledger](../../../../planning/STATUS.md).
- [0014 — Merge queued inputs into one turn](0014-merge-queued-inputs.md): on claim, notification-like inputs queued behind the claimed one join its turn in arrival order (`inputs`, absorbed turns `merged`); owner messages never merge; every event is still evaluated and snapshotted; off by default; the new dynamic demo explicitly opts in. Verification and remaining model/device limits are recorded in the [status ledger](../../../../planning/STATUS.md).
- [0015 — Dynamic demo scripts](0015-dynamic-demo-script.md): YAML-authored scripts compile to scenario v2; `state.script` owns the remaining timeline; decision points pause delivery; the EventScheduleAgent may only change future events through a re-validated atomic commit; adds the demo clock. Integration verification, model evidence and delivery are recorded in the [status ledger](../../../../planning/STATUS.md).
