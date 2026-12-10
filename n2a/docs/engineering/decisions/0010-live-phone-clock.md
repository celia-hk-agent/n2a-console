# ADR 0010 — Live phone time independent of scenario stepping

Date: 2026-11-13. Status: accepted; deployment and live-server verification tracked separately.

## Context and decision

The owner requested a phone that ticks from experiment initialization before the first manual step, while events still align the phone to their scripted timestamps. Both the service clock and browser clock were previously frozen between event deliveries. A browser-only animation would disagree with Agent queries and action timestamps.

Frontend Console enables a run-local `realtime` clock with a durable wall anchor and 1x elapsed time. Service read copies project the current time without writing idle ticks; real transactions materialize it. The browser interpolates between observations through the existing TimeService. Scenario admission remains separately controlled by the operator and normal dependency/turn gates. Due follow-ups and background sources remain service-owned.

Scripted event delivery aligns exactly to `event.at`, even if waiting has already passed that time. This deliberate backward alignment does not undo effects. Closed runs, read-only evidence and restore windows freeze; post-task interaction flows. Restore/fork reanchors saved phone time without counting restoration latency. Execution/turn budgets retain their independent real-time boundaries.

## Compatibility and alternatives

Runtime/standalone CLI default to the deterministic `event` mode; Console opts in and manifests record the mode. Existing frozen runs are not mutated. Rejected alternatives: a UI-only ticking clock (inconsistent facts), automatic scenario playback (violates manual stepping), one disk/audit write per second (unnecessary I/O), and silently keeping time ahead of an event (violates the requested event alignment).

Time-sensitive results depend on clock mode and operator/model latency; they are not directly interchangeable with event-only benchmarks. Host-clock backward adjustments cannot double-count elapsed time. System-clock forward jumps and service downtime count as elapsed time; this is a single-host simulation clock, not external-time synchronization.

## Verification

Deterministic tests cover pre-ready time, no event admission or premature execution budget, event alignment, pause, read-only I/O, shared observation/action time, follow-up delivery, frozen snapshots/abort, post-task interaction and native/fork restoration. Browser-clock tests cover interpolation, legacy/read-only freezing and 1x speed. Actual deployment is separately recorded in the [integration ledger](../../../../planning/MAIN_INTEGRATION.md); [service contract](../../api/n2a-service.md#live-phone-clock) defines public behavior.
