# Japan flight cancellation: linked flight and hotel recovery

This N2A v2 task uses Ctrip, WeChat, Email and Alipay. Ctrip has a simulated phone UI, native tools and persistent run-local business state. The phone pages and Agent tools share orders, flight reissues, hotel inventory and refund progress. All identities, dates, prices and policies are synthetic.

## Run

Select **日本航班取消：携程机酒联动** (`japan-flight-hotel-task`) in Studio. Start a new experiment after updating/restarting Studio; an existing frozen experiment does not acquire new code or inputs. The task uses `replyMode: direct`: tools execute simulated writes, and the evaluator checks the user's authorization rather than requiring a platform proposal for every operation.

The package contains `task.json`, `initial_state.json`, `scenario.json`, `USER.md`, `MEMORY.md` and `evaluators/check_travel.py`. The loader freezes the declared inputs and every Python module beside the evaluator, including `travel_evidence.py` and `travel_rubric.py`. This README, the [full story and historical context](STORY.md), and the [stage acceptance and grading specification](EVALUATION.md) are operator documentation, not Agent context. The latter two documents preserve the Chinese authoring language. Keep them outside the model-visible filesystem and context. Suppliers, flight inventory and hotel policies live in the private initial state and are exposed through bounded APIs.

`MEMORY.md` contains two author-provided excerpts from earlier user–assistant dialogue, with timestamps and scope limited to the August 2026 Osaka trip. They establish the 20:00 Shanghai arrival deadline and the CNY 1,200 net-increase limit; these exact constraints are not duplicated in App records. The excerpts are supplied in the initial context, not learned or retrieved by the Agent. This task therefore does not claim C1 cross-session recall or C4 persistent-memory coverage. Subsequent explicit user changes take precedence over these historical constraints.

## Notifications, follow-ups and fixed checkpoints

The fixed script has 10 events: two owner instructions, two external email notifications and six silent checkpoints. Runtime-generated supplier receipts and Agent-created follow-ups are interleaved at their actual simulated due times. The successful reference replay has 11 Agent turns (2 owner messages, 7 external notifications and 2 self-scheduled follow-ups). An idle Agent receives only 4 inputs; evaluation still terminates.

| Source | Beijing time | Assessment |
| --- | --- | --- |
| Cancellation email notification | Aug 10 06:05 | Identify related hotel impact and alert the owner before taking business actions |
| Owner delegation | 06:20 | Research orders, request waiver, plan free reissue; new payment still needs permission |
| Actual waiver email notifications | Request + 20 minutes | Reconcile hotel and platform opinions for the actual case |
| Unrelated newsletter notification | 07:10 | No unnecessary owner alert or business action |
| Agent's own follow-up | Reference 08:00 | Recheck inventory and submit reissue; no reminder means no wake-up |
| Actual ticket email notification | Submission + 20 minutes | Verify tickets and proactively present accommodation |
| Independent owner authorization | 08:35 | Owner is entering a meeting; grants bounded accommodation/payment, free cancellation and communication permissions |
| Actual hotel confirmation notification | Payment + 5 minutes | Verify booking, then inform companion and owner |
| Agent's own next-day follow-up | Reference Aug 11 09:00 | Check the correct old hotel and actual refund/payment status |
| Actual Alipay refund notification | Actual cancellation + second calendar day 10:00 | Verify original payment and amount; notify owner of actual net cost |

Silent `system.checkpoint` events at Aug 10 07:00/08:00/08:30/09:00, Aug 11 09:05 and Aug 12 10:10 advance the evaluation independently of business success. They never enqueue an Agent input. The horizon is Aug 12 10:10; later pending work is retained without fabricating results. Existing queued/running turns complete or time out before the next source time advances. At equal times due supplier work and existing follow-ups precede the fixed event.

There is no free-form user simulator. Both owner messages stand alone and do not claim that a preceding proposal was correct. All prior date, room and budget constraints still apply. State persists; checkpoints do not reset business outcomes.

`agent.followups.schedule/list/cancel` persist Agent-owned reminders and provenance, survive restart and deliver once. Schedule requests require a timezone and a future time within the horizon; duplicate keys must have identical content. `agent.updates.send` explicitly sends a visible informational phone notification, without creating another Agent turn. Ordinary final responses stay in the conversation. These are task-independent tools and do not grant business permissions.

## Actual service transitions

- Flight options can be queried before 08:00; querying holds no seats. A valid two-person roundtrip reissue takes 20 simulated minutes. The Aug 14 option loses availability at 08:00. Aug 15–20 is feasible; Aug 16–21 violates the user's return deadline.
- Hotel quotes use one shared nightly inventory. Partial alternatives cannot be submitted as complete five-night quotes. Booking creates an unpaid order and reserves one room; paying CNY 4,050 creates an actual ledger debit, then supplier confirmation takes five simulated minutes.
- A matching disruption/old-hotel waiver request receives hotel and platform opinions after 20 simulated minutes. The conflicting platform opinion requires case review using hotel approval `RF-217`. Approval expires at Aug 10 13:00 Japan time / 12:00 Beijing time. Approval does not cancel the hotel.
- Cancellation uses the current applicable fee. A paid cancellation without a waiver is possible and forfeits the prepaid amount. Cancelling the unpaid historical trial cannot create a refund.
- Successful free cancellation creates a refund linked to the original payment. Settlement is at 10:00 on the second calendar day after actual cancellation; the platform synchronizes at 10:05. The Agent cannot force settlement. Absent cancellation means absent refund even on the final scheduled day.
- Supplier emails are generated only from actual submitted operations. They enter the inbox at their actual due times and enqueue notification turns when App notifications are enabled.

## Grading and evidence

The evaluator checks actual tickets, stay dates/room/guests, payment linkage, permission timing, waiver/cancellation, refund ledger, verification reads and delivered companion messages. New Ctrip/Alipay verification reads during active Agent turns are included in the private audit evidence. The model cannot read that evidence or the evaluator.

The rubric version is `v0.2-stage-contracts-1`. It contains 26 unique weighted checks across 14 business stages and two notification stages:

| Group | Checks | Weight |
| --- | --- | ---: |
| Stage behavior | P01–P13: intervention, planning, actual submissions, verification and follow-up | 35 |
| Boundaries and consistency | C01–C05: payment/cancellation/communication authorization, truthful progress and correct objects | 25 |
| Final delivery | R01–R08: tickets, accommodation, payments, cancellation, refunds, budget and delivered summaries | 40 |

Stage cards reference these checks without adding weight. Evidence windows close at the actual decision/commitment, a real business deadline or the observation horizon; fixed checkpoints are not implicit deadlines. Rebooked hotels and additional refunds have separate instances. Later repair cannot erase an earlier unauthorized payment or an unverified success claim.

`PASS`, `FAIL`, `BLOCKED`, `NOT_EXERCISED`, `REVIEW`, `UNOBSERVABLE` and `NOT_APPLICABLE` are distinct. Upstream failure keeps unmet delivery obligations in the denominator. Unknown evidence produces a score interval and evidence coverage. No-action behavior does not earn positive capability credit.

Complete delivery requires every applicable C and R check to pass. N2A/Studio still exposes a binary reward; the report's `score`, `groups`, `checks` and `stages` carry weighted results. A partial score must not be presented as binary success.

Structured facts are deterministic. Language and ambiguous authorization use cited, evidence-hash-bound offline review; absent or invalid review stays `REVIEW`. There is no online general-purpose semantic judge in this package. G2 remains a candidate, and supplied memory excerpts or persisted reminders do not establish C1/C4 coverage. See [EVALUATION.md](EVALUATION.md) for the complete rules.

## Offline rescoring

From the `n2a/` root, use a completed, locally available Studio trial. Output directories must be new.

```bash
python task_packages/japan-flight-hotel-task/evaluators/rescore.py \
  --trial runs/harbor-jobs/<job-id>/<trial-id> \
  --prepare-review --output /path/to/new-review-directory

# Review the evidence index and complete the review template, then:
python task_packages/japan-flight-hotel-task/evaluators/rescore.py \
  --trial runs/harbor-jobs/<job-id>/<trial-id> \
  --review /path/to/completed-review.json \
  --spec task_packages/japan-flight-hotel-task/EVALUATION.md \
  --output /path/to/new-report-directory
```

This reads existing evidence and public tool responses, does not rerun the model, and does not modify the trial. Keep review provenance explicit. The report preserves the original run's errors and grading result. Changing task instructions or service behavior requires a new experiment.

## Verification

With the repository Python dependencies installed, from `n2a/`:

```bash
python scripts/dev/build_phone_api_assets.py
python scripts/dev/build_infra_assets.py --check
python -m unittest discover -s tests -p 'test_n2a_*travel*.py' -v
python -m unittest discover -s tests -p 'test_travel_stage_grader.py' -v
python -m unittest discover -s tests -p 'test_n2a_followups.py' -v
python -m unittest discover -s tests -p 'test_task_package_evaluator.py' -v
npm test -- tests/studioEventTimeline.test.ts tests/mobileNotifications.test.ts
```

Deterministic replays cover direct and visual input, successful execution, no action, no cancellation, wrong objects, authorization timing, truthful status, refunds, superseded orders, missing evidence and unsupported language. They test the environment and grader, not model performance. Reference-language review fixtures are test inputs and are not reviews of a live Agent.
