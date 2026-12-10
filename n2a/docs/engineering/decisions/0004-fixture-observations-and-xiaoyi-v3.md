# ADR 0004: fixture-backed observations and Xiaoyi V3

Date: 2026-11-07
Status: accepted for the opt-in implementation boundary; product acceptance pending.
Baseline: `f9723286`.

## Context

The previous candidate renderer and `luma-day-task` focused on continuous work/life updates using existing phone state. The new product scenario needs additional news, portfolio, delivery and build facts, plus a Feishu-like conversation. Treating those inputs as live observations or enabling an external messaging connector would change the trust and execution boundary. The UI also needs to import the Luma V9 presentation source without replacing original/V1/V2 or claiming a native system surface.

## Decision

1. Add `xiaoyi-v3` as an allowlisted, opt-in renderer. Keep the original, Celia V1 and Celia V2 IDs and their paths available. Scope the imported Luma V9 CSS to the V3 phone wrapper and scale its 390 px canvas uniformly into the current 360 px viewport.
2. Keep observations fixture-backed and read-only to the Agent. Validate their schema, identity, timestamp, expiry and provenance marker; expose reads through `context.observations.list`. Only task initialization and scheduled `observation.receive` fixtures may change their contents. A fixture's marker records its authored provenance class; it does not certify the underlying claim.
3. Implement Feishu as simulated state within the task run. Reads list seeded chats/messages. A send is a proposal action and executes only through the existing user approval/version/receipt path. No network connector, credential, scanner, trade, or automatic approval is added.
4. Permit atomic inline edits only to supported message body fields, including the simulated Feishu send body, when the runtime advertises `uiCapabilities.messageBodyEdits`. Bind them to the same expected proposal version and approval transaction. Do not use UI preferences or observations as authority.
5. Give the complete scenario a new `luma-world-task` identity. Keep `luma-day-task` and prior run inputs/results unchanged. The authoring corpus may retain 1,208 source records, while the scenario provides a selected 50-story fixture (five groups of ten); the Agent does not receive or process the full corpus.
6. On a validated `agent.proposals.update` in the current turn for an incoming App notification, re-associate the updated proposal with that notification only if its default actions and every option action all use the same supported message method and the exact recipient named by that notification. Preserve a valid source association through subsequent `user.message` revisions. This is source continuity; it adds no permission and does not bypass `needsReview`, version checks or approval.
7. Evaluate final task state and receipts rather than requiring a fixed proposal count. A `cancelled` or `rejected` proposal may have no action receipt; an `executed` proposal must have successful receipts. Both `completed` and `no_action` are valid completed turn outcomes when task assertions still pass.

## Alternatives considered

- Live news, brokerage, CI, map or Feishu connectors would require separate source authentication, permissions, freshness, privacy, failure and deployment contracts. They are out of scope for this fixture package.
- Replacing Celia V2 or changing `luma-day-task` would make old selections and task evidence ambiguous. A new UI and task ID retain explicit version boundaries.
- Allowing the Agent to mutate observations or send messages directly would bypass the existing review and receipt boundary. Those writes remain operator-approved proposals.
- Copying the whole external source tree or presenting its file hashes as a license record would make unsupported provenance claims. The repository records file digests and the known import path; rights review remains open.

## Consequences and compatibility

Observation and Feishu fields are optional during package loading; packages without them retain empty/default state. New runs freeze their selected package and service inputs. Existing frozen runs are not patched. The existing proposal decision API gains `feishu.messages.send` as an editable message action; other action parameters stay fixed. UI selection is presentation-only and does not migrate or reset execution state.

Rollback for a new launch is to select an existing renderer and a compatible task package. Do not run a new V3 state bundle through an older service or assume a UI rollback reverses an already committed simulated action. A deployment rollback must retain the previous UI/build artifact and runtime/task identities.

## Verification and acceptance gates

Reported evidence includes a deterministic task run passing all 12 evaluator checks, 84 Runtime regression cases plus one complete actor run, two source-association tests, three evaluator tests, 31 frontend tests, and a final TypeScript pass. The V3 build is available on local 9360. Exact latest artifact and deployment identity is tracked in the [verification manifest](../../../../planning/2026-11-07/evidence/verification.json), published as `/infra/evidence/xiaoyi-v3/verification.json`. Browser testing has covered selected expansion/chat/overview, focus/density/amount, typography/contrast and cross-panel details; this does not establish full product acceptance or device/real-model success.

Two real-model attempts did not pass. `studio-bb99fb5f9abd` used a simulated auto-approve policy that could approve before the user revised the instruction; it was stopped and retained, not treated as evidence. `studio-0f6af4f00a4c` was not accepted after a provider rate limit at event 14; a scripted decision target mismatch found in this work was corrected to target the revised `revise` event. No new real-model verification has completed after these fixes. These results must not be summarized as successful model acceptance.

The exact test/run identities and redacted artifacts remain in the evidence workflow; local logs are not included in this decision record. Still required: full browser/product acceptance, rollback review against the manifest, an exact deterministic evidence manifest, and a new model run after fixes with trajectory and failures accounted separately. Source CSS rights and upstream attribution remain open. Any real connector requires a separate authorization/API design. Neither real-model nor device/ROM authentication is claimed as implemented or passed. See the [observations API](../../api/observations.md) and [status ledger](../../../../planning/STATUS.md).
