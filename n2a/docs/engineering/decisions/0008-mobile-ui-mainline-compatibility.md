# ADR 0008: Preserve mainline service contracts in the mobile UI merge

Status: accepted for local integration. The user delegated all three review choices; the [integration record](../../../../planning/2026-11-11/UI合并与冲突审核.md) records their resolution. Publication remains a separate step.

## Context

The UI branch started before PAB/real-phone integration, unified calendars, official DeepSeek routing and native event rollback. A textual merge alone can drop call controllers, return an empty turn poll instead of a restore command, hide restorable metadata, or read/write an unrelated Feishu dataset. The branch also includes observer caching and native claim-recovery work.

## Decision

Keep current mainline execution authority and API shapes. Add the new renderers, contextual input, versioned message edits, observations and UI identity. Combine state fields and controllers explicitly. Regenerate downloads from merged schemas rather than choosing an old binary archive.

- Calendar has one event collection; new Luma fixtures and calls remove calendarAccount.
- Real phone/audio and busy-safe hangup remain mounted and gated through the original bridge.
- Rollback fences writes and claims, precedes empty-turn polling, retains public boundary metadata and waits for native restore acknowledgement.
- Fixture Feishu retains its recorded state; a projection exposes the established paged phone contract and phone App view. Existing phoneApps Feishu still works. Source-linked edits execute once through the existing approval receipt.
- NPC tasks bypass the new idle polling shortcut so outbound messages are scheduled. No silent provider or transport switch is introduced.

## Alternatives and consequences

Choosing either branch wholesale loses current capabilities. Replacing the full phone API with the fixture's simple array would break existing clients. The projection adds a compatibility boundary that must be tested; it is not a complete storage unification or a real Feishu connector.

Keep the adjacent runtime changes with the UI because the source-linked presentation and receipts depend on their contracts; retain the existing parking task as the default. Integrate the tested UI commit into the local working branch after privately backing up and three-way reconciling concurrent uncommitted work. Preserve that work as uncommitted changes, outside the UI history. Where collection timeout conflicts, retain the existing 300-second collection budget; the verifier remains at 30 seconds. Unit/integration checks do not establish browser geometry, real-device quality or live-model acceptance.
