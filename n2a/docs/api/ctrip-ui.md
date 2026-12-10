# Ctrip phone UI integration

The existing checkout includes remote main `9ecbc143` (Japan flight/hotel benchmark). Local telephony, NPC and audio changes were restored and merged into the same working tree; the recovery stash `before-japan-upstream-2026-11-02` remains available. No separate project was created.

## Implemented screens and interactions

Home uses the reference screenshots’ blue/white palette, colored service entries, rounded flight search card and five-item bottom navigation. Messages summarizes actual disruption, reissue, waiver and refund records. Explore lists the scenario’s hotels. Trips shows active orders; Account summarizes order counts. Order list supports flight/hotel filters and text search. Detail shows source-local flight times, actual passengers/guests, payment references and separate Ctrip/Alipay refund states. Flight search supports free disrupted-ticket reissue; hotel search respects every night’s inventory and produces an unpaid booking. Explicit confirmation precedes simulated payment, cancellation and waiver requests/review.

No real booking or payment integration is used. Empty tasks remain empty. Existing task policies and grader contracts are preserved. Ordinary browsing stays local to the snapshot, and manual writes use the existing business engine without waking the Agent.

## File responsibilities

- `apps/Ctrip/navigation.declaration.ts` declares nine routes, confirmation/filter URL states, 15 transitions and 11 actions.
- `apps/Ctrip/navigation.ts` implements declaration-driven navigation using the repository’s existing App pattern.
- `apps/Ctrip/navigation.types.ts` provides the same per-App navigation type contract as existing Apps.
- `apps/Ctrip/CtripApp.tsx` registers routes and handles Android Back, including returning from a main tab to Home.
- `apps/Ctrip/manifest.ts` registers the launcher identity, aliases and blue plane icon.
- `apps/Ctrip/types.ts` defines UI business record types.
- `apps/Ctrip/state.ts` registers the existing shared App store projection.
- `apps/Ctrip/data/defaults.json` supplies empty, replaceable travel data.
- `apps/Ctrip/data/index.ts` exports typed default configuration.
- `apps/Ctrip/hooks/useCtripGestures.ts` binds navigation and Back through standard gesture hooks.
- `apps/Ctrip/hooks/useCtripStrings.ts` selects localized resources.
- `apps/Ctrip/res/strings.ts` supplies Chinese UI copy.
- `apps/Ctrip/res/strings.en.ts` supplies English UI copy.
- `apps/Ctrip/res/icons.tsx` defines the App’s icon aliases.
- `apps/Ctrip/pages/components.tsx` provides shared page, card, segment, status and confirmation surfaces.
- `apps/Ctrip/pages/MainPages.tsx` implements Home, Messages, Explore, Trips and Account.
- `apps/Ctrip/pages/OrderPages.tsx` implements order filtering/detail, payment, cancellation and waiver handling.
- `apps/Ctrip/pages/SearchPages.tsx` implements flight options and hotel search/booking.
- `apps/Ctrip/services/presentation.ts` projects price, inventory, cancellation fees and source-local timestamps from a snapshot.
- `apps/Ctrip/services/transport.ts` accepts a configured Service transport without coupling App pages to Studio.
- `apps/Ctrip/style.css` styles the blue/white pages with shared glass surfaces and motion/transparency fallbacks.
- `phone/mobile/main.tsx` initializes the store/transport and permits Ctrip’s own tagged controls.
- `phone/mobile/bridge.ts` carries the typed operation result and checks live user access.
- `studio/MobileGymView.tsx` validates and forwards the iframe’s Ctrip user operation.
- `studio/main.tsx` proxies the operation through the Studio API.
- `n2a_studio/__main__.py` exposes the operator envelope in Studio’s control registry.
- `n2a_service/runtime.py` validates and audits the operator request, reusing business APIs without creating Agent inputs.
- `n2a_service/phone_catalog.py` marks Ctrip as a GUI App, preserving its 14 Agent method contracts.
- `scripts/dev/build_infra_assets.py` includes Japan and both local parking task packages in generated downloads.
- `task_packages/schemas/scenario.schema.json` merges upstream checkpoint events with local NPC events.
- `n2a_service/phone.py` merges upstream travel dispatch with local call-session reads and actions.
- `tests/ctripPresentation.test.ts` verifies quote prices, missing nights, seat expiry and cancellation waiver expiry.
- `tests/test_n2a_ctrip_ui.py` verifies manual booking/payment, no Agent wake-up, role/method/phase boundaries and atomic payment errors.
- `docs/api/travel.md` documents the shared GUI/API and manual transport.
- `infra/content/harbor.md` records the merge and UI/data boundaries in Chinese.
- `task_packages/japan-flight-hotel-task/README.md` updates the App availability description.
- `task_packages/japan-flight-hotel-task/STORY.md` updates the formerly API-only capability description.
- `docs/api/phone-tools.md`, `public/infra/*` and `public/ctrip_*` are regenerated contracts, task downloads and navigation artifacts.

## Transition IDs

`tab.home`, `tab.messages`, `tab.explore`, `tab.trips`, `tab.me`, `orders.open`, `orders.all`, `orders.flights`, `orders.hotels`, `order.open`, `flights.open`, `hotels.open`, `flight.confirm`, `hotel.confirm`, `order.confirm`.

## Action IDs

`ctrip.orders.query`, `ctrip.flight.order`, `ctrip.flight.submit`, `ctrip.hotel.dates`, `ctrip.hotel.guests`, `ctrip.hotel.search`, `ctrip.hotel.book`, `ctrip.order.pay`, `ctrip.order.cancel`, `ctrip.order.waiver`, `ctrip.order.review`.

## Validation (2026-11-02)

- Navigation generation: 9 routes, 15 transitions, 11 actions; no warnings/errors; every action reachable.
- TypeScript check and N2A production build passed; the existing large-chunk build warning remains.
- 31 targeted frontend tests passed.
- 150 affected backend tests passed across the travel/follow-up, operator control, NPC/call-channel, native tool, Hermes and Studio suites. One upstream test imports a bare sibling module and was rerun with `PYTHONPATH=tests`; its direct/visual reference replays passed.
- Actual browser test in isolated Debug experiment `studio-06c6b693cc0a`: selected 2026-08-15 through 2026-08-20, created a ¥4,050 hotel order and paid from simulated Alipay. Service confirmed the order as `paid_pending_confirmation`, balance ¥3,950, zero Agent turns/inputs, script index 0. This is a UI integration test, not an LLM benchmark score.

The phone and task preview are available at `http://127.0.0.1:3200/studio.html?task=japan-flight-hotel-task`. Start a fresh experiment to use the merged frozen Service and schemas. Existing experiment evidence stays unchanged.
