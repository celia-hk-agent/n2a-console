# ADR 0009: Optional UI and native Feishu state

Status: accepted for local integration on 2026-11-12.

## Context

Local source b8809828 contains unified calendars, official DeepSeek routing, native event restore, real-phone controls and reliability fixes. Upstream main b6d2973c improves optional presentation but does not contain all those local contracts. The previous UI merge supported root fixture Feishu alongside the phone App, requiring projections with two possible write owners.

## Decision

Merge optional UI isolation, atomic lazy activation, switch guards, Runtime-clock freshness, reduced motion and static resource manifests. Keep the existing local default task, model/transport authority, restore fences, claim recovery, observation cache and 300-second evidence collector. The default Agent prompt does not globally require briefing writes.

New runs have one Feishu authority in phoneApps.feishu. Events, paged tools, approvals, phone UI and replays use it. At new package import, migrate legacy root seeds once, preserving IDs and rejecting future history, duplicate identifiers and simultaneous native/root sources. Reject incoming owner identity by both name and ID. Preserve original input bytes in the frozen package; do not rewrite historical runs or evidence. Historical renderer URLs resolve to original in the active runtime; archived source/builds remain available.

## Consequences and verification

The UI selector changes presentation only, preserving the run, iframe, drafts, versioned proposals and receipts. Native data reduces ambiguity, but migration and failure behavior require regression coverage. Keep current contracts in [UI variants](../../api/ui-variants.md) and [observations](../../api/observations.md). Validation and limits are recorded in the [integration record](../../../../planning/2026-11-12/同步主线UI与保留本地功能.md). Unit/replay/static HTTP checks do not establish browser geometry, live models, PSTN, home-server deployment or real-device acceptance. Unrelated experiment edits remain uncommitted after backed-up reconciliation.
