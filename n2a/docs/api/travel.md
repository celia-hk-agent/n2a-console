# Ctrip and merchant payments

Ctrip (`ctrip`) has a simulated phone App and appears in `phone.apps.list` with `apiOnly: false`, alongside the existing native `n2a_app_ctrip` tool. The phone UI and Agent APIs share the same run-local business records. WeChat, Email and Alipay retain their existing surfaces. All transactions are isolated simulations.

See [the generated catalog](phone-tools.md) for exact schemas and [the travel task](../../task_packages/japan-flight-hotel-task/README.md) for a complete example.

## Contracts

Ctrip supports flight and hotel orders, disruption evidence and free reissue, hotel inventory and waivers, voluntary cancellation quotes and refund tracking. `ctrip.fares.list/get` expose published flight inventory, cabin terms and accepted payment options. `ctrip.fares.book` reserves one fare for a saved passenger. `alipay.payments.create` issues the ticket and records cash, coupon, miles and qualifying segments. `ctrip.fares.change` processes eligible issued single-passenger cash tickets with a quoted fare difference and fee. Voluntary cancellation uses the order's terms and tracks refunds against each actual payment. Paid change fees stay with the carrier. Cancelling a ticket releases its seat and reverses mileage and qualifying-segment use subject to mileage expiry.

Hotel quotes can represent different rates for the same room. Rates with the same `inventoryGroup` share nightly availability. A cutoff can remove the last room. Bookings can apply a multi-night coupon, guest eligibility and required card. The service rechecks the price, guest count, availability and payment instrument on write.

Ctrip also lists attraction sessions and books party sizes including free children. Maps provide ride estimates, dispatch receipts and table reservations. Supplier dispatch and cancellation notifications require an actual ride request. eBay checkout validates merchant inventory, shipment, coupons, gift credit and card payment. Alipay supports linked-account redemption and repayments. Feishu receipts and claims persist invoice, draft and submission separately. The [case collection](../../task_packages/miu-life-bench-lite.md) exercises these services.

```json
{"request":{"method":"ctrip.orders.list","params":{"productType":"flight"}}}
```

```json
{"request":{"method":"ctrip.hotels.search","params":{"checkIn":"2026-08-15","checkOut":"2026-08-20","guests":2,"roomType":"twin"}}}
```

Use the returned `quoteId` to create an unpaid hotel order, then its actual `id` in `alipay.payments.create` with `expectedAmount`. Payment debits the same balance and ledger read by the existing Alipay tools. Exact repeated booking/payment/reissue/cancellation operations return the existing result without duplicate side effects; different reissue options require inspecting the existing application first.

## State, time and permissions

The travel, fares, commerce and accounts modules implement business operations using task-provided records. `phone.prepare_action` validates and applies each write on a copied phone state before atomically committing. Reads are pure. Initial fixtures reject duplicate IDs, invalid inventory and mismatched payments.

`Runtime.deliver` selects the earliest due supplier job or Agent-owned follow-up up to the next scripted event, advances the simulator clock and records its sources before admitting the fixed event. Active turns prevent background time jumps. It never creates a reissue, hotel confirmation or refund merely because a scenario reaches a particular stage. A pending operation submitted late remains pending until its actual due time. Operator-authored fixtures control service policies and delays; the Agent has no raw state setter or settlement tool.

Ctrip orders, cases and changes use separate statuses. Hotel approval, platform review, cancellation, refund processing and payment receipt are distinct. Hotel/flight business validation does not hardcode a task's budget or preferred option; legal but unwanted operations remain visible to the grader.

Active Agent reads of Ctrip/Alipay APIs are recorded with returned results in private audit evidence. Evaluator input now includes `audit` in addition to before/after state and event snapshots. Reads do not alter business records. The direct-mode travel task grades authorization chronology from actual delivered user messages, actions and state; other tasks retain their configured approval mode.

## Build and verify

```bash
.venv-n2a/bin/python scripts/dev/build_phone_api_assets.py
.venv-n2a/bin/python scripts/dev/build_infra_assets.py
.venv-n2a/bin/python -m unittest discover -s tests -p 'test_n2a_*travel*.py' -v
```

Restart the long-running Studio process to refresh its imported registry. New Harbor exports include the updated service and task-independent native tool catalog; existing frozen trials remain unchanged. Ctrip is available from the phone launcher and the Studio task initialization endpoint.

## Background sources and Agent-owned follow-ups

`travel.next_due(state)` returns the next actual pending business transition. `travel.advance(state)` updates business state once and returns source-linked notifications for waiver results (including denial), ticket issuance, hotel confirmation and Alipay refund settlement. The Runtime atomically persists the state change, source message/ledger reference, notification, input, turn, receipt and snapshot. Disabled App notifications suppress the wake-up while preserving the actual App records. Platform refund synchronization is silent.

A scenario `system.checkpoint` event requires `mode: silence` and empty `data`; it advances time and captures evidence without supplying an instruction. The last fixed event bounds background processing. No request means no success receipt. A pending operation beyond the horizon remains pending.

- `agent.followups.schedule({key, at, reason})`: one-shot future simulated ISO time with timezone, at or before the horizon. Persisted source turn/event and idempotent key; conflicting reuse errors. Maximum 100 created per run.
- `agent.followups.list({})`: inspect scheduled, delivered or cancelled records.
- `agent.followups.cancel({id})`: cancel an undelivered record. Delivered records cannot be cancelled.
- `agent.updates.send({key, title, body})`: idempotent owner notification (`kind: update`) with source turn; creates no Agent input. Unlike ordinary final replies, explicit updates are visible on the phone.

These tools are available through both native and MCP adapters, in direct and approval modes. They require an active Agent turn for writes and never authorize phone business actions. Source clocks, not the wall clock or a hidden progress question, drive the next follow-up.

## Phone UI and manual operations (2026-11-02)

`apps/Ctrip` provides Home, Messages, Explore, Trips, Account, order list/detail, flight reissue and hotel search/booking pages. The blue/white layout follows the supplied reference screenshots without copying unrelated promotions or account details. Order filters and confirmation dialogs live in router state; system Back and launcher navigation remain available. An empty non-travel task shows an empty catalog rather than injecting Japan fixtures.

Service `phoneApps.ctrip` projects through the existing App store bridge, so Agent-created orders, revised tickets, waiver outcomes, cancellations and refund states appear on the phone. Ctrip and Alipay refund statuses remain separate; a platform status alone does not prove payment receipt. Travel dates retain source-local airport times.

Manual business operations use the operator-only `user.ctrip.request` envelope `{method, params}`. Only registered `ctrip.*` methods plus `alipay.payments.create` / `alipay.refunds.get` are accepted, and the same parameter and atomic business validation applies. It is available in live ready/running/playground sessions, requires no Debug flag, and creates no Agent input, turn, approval or script event. Browsing historical/initial snapshots is local and read-only. Each action is audited as an operator operation, separately from Agent evidence. This transport is not included in model tool schemas.

The UI requires confirmation before reissue, booking, cancellation, waiver requests and simulated payment. Payment uses the shared simulated Alipay balance; no real merchant, reservation or payment provider is contacted. Search projections are read-only and a booking always revalidates its quote on the Service.

Navigation/action IDs are defined in `apps/Ctrip/navigation.declaration.ts`; generated graphs and action tasks are rebuilt with `node scripts/build_nav_artifacts.mjs Ctrip`.
