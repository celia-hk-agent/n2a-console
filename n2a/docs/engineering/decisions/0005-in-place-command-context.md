# ADR 0005 — In-place interaction context and conversational feedback

Date: 2026-11-07. Status: accepted; model-tool exposure revised on 2026-11-13. Device acceptance remains pending.

## Context

The lock/notification dock previously opened a separate assistant page. No runtime evidence identified the user's visible objects or continuation turn. Treating the latest notification as the target creates wrong-recipient risk. Hermes runtime completion cannot distinguish an answer from a clarification question, so an automatic dismissal timer based on turn completion loses unresolved conversations.

## Decision

Reuse operator-only `user.message.submit`, request-id idempotency and input/turn receipts. Add an optional versioned interaction envelope of bounded object IDs, surface, modality and parent user turn. Resolve source objects in the server transaction, preserve the original context on retry, and label UI observations as non-authoritative. Preserve old clients and proposal-specific revision semantics.

Original 2026-11-07 decision (tool exposure superseded below): add `agent.interaction.respond` for model-declared `answer / clarification / waiting` text on the active user-message turn. It cannot approve, execute, notify or schedule. Runtime errors and pending proposals override any `answer` for presentation. No UI keyword parsing turns prose into execution or permission. Unknown kinds retain feedback rather than silently disappearing.

The dock and full chat share the same user input/turn history. Local per-run presentation state keeps drafts and exact pending sends across surface navigation. It is not durable business state or cross-process persistence. IME and permission hosts remain trusted system overlays outside the locked App `inert` subtree; the browser lock style creates no new device authentication claim.

## 2026-11-13 revision: ordinary replies, legacy feedback only

Live Hermes evidence showed avoidable calls to the user-message-only feedback tool on notification/decision turns. Normal final responses already reach the conversation without this tool. Remove it from flat/native/MCP model catalogs and Debug choices for all four Agents, while retaining the guarded HTTP handler and historical rendering. Do not broaden its valid turns, disguise errors as success, or rewrite frozen trials. The bridge remains responsible for turn completion and finalResponse. Without explicit legacy metadata, inline feedback remains visible; no keyword classification or inferred auto-dismiss is introduced.

## Alternatives

- Route every request to chat: breaks the user's current task and reading position.
- Guess the topic from the top notification: confuses visibility with intent and permission.
- Parse “?” or “done” from finalResponse: unreliable across languages and mixed outcomes.
- Build a second assistant endpoint/history: duplicates delivery and authorization logic.

## Consequences and verification

Extra schema/tool surface must remain independently reviewable from CSS. New tools change catalog/prompt identity for new runs; frozen trials retain their old containers. Existing workers without the tool still return finalResponse; UI does not auto-dismiss it. The capability gates rich input on new runs instead of silently omitting context on old ones.

[Contract and limitations](../../api/inline-command.md), [product rationale](../../../../planning/2026-11-07/原地小艺交互与上下文架构.md) and [delivery status](../../../../planning/STATUS.md) define current implementation and evidence. Tests cover exact identity, replay, invalid/foreign IDs, no implied approval, structured clarification, pointer cancellation and lost receipts. They do not prove model semantic accuracy, browser microphone availability or device security.
