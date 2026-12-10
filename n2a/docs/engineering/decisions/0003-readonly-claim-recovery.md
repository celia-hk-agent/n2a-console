# ADR 0003: recover a committed turn claim by read-only correlation

Status: accepted and implemented; fault-injection tests cover the boundary. A full live-model run after this fix is still pending.

## Context

Luma experiment `studio-95f71114ef4f` completed ten model turns, then the `agent.turn.next` response timed out. The durable audit records the next claim before the adapter stopped. Repeating a mutating call or beginning another turn would hide an unknown outcome. The failed trial remains failed.

## Decision

The Hermes control adapter supplies a random `requestId` for one claim. Runtime stores it on the claimed turn within the same transaction. On a transport failure, the adapter makes bounded **read-only** `agent.turn.recover` requests for that exact ID. It never retries `agent.turn.next` automatically.

Recovery reads committed state without ticking the scheduler, modifying evidence, extending deadlines or executing actions. It returns the same active turn descriptor, or no matching claim. Closed, finished or expired turns cannot be resumed. Mock/external worker ownership remains enforced. Requests authenticate through the existing run token; the correlation ID is not a credential or a new authorization.

The recovery window is 15 seconds, with read requests capped at 5 seconds. If the outcome stays unknown or recovery is unsupported, stop with an explicit failure. Recovery is limited to a lost claim response before the model starts that turn. It does not replay model execution, resume after an arbitrary worker crash or retry phone writes.

## Alternatives and consequences

Blind claim retries were rejected. Raising every HTTP timeout does not resolve ambiguous outcomes. A durable job queue may eventually replace the JSON bundle, but is a separate migration.

Legacy callers can continue claiming without a request ID. Frozen experiments retain their original adapter/service and cannot gain this behavior in place. New deployments require both versions together. No existing state field is required; `claimRequestId` is additive. Recovery latency and storage contention still need measurement under load.

## Evidence

`tests/test_n2a_claim_recovery.py` injects response loss after the real Runtime commits, verifies the exact turn is recovered with a single claim write, and verifies unknown/expired/closed outcomes stop without replay. The existing event lifecycle suite covers legacy claims and concurrent single ownership. See the [delivery record](../../../../planning/2026-11-06/Celia-v2与Luma剧本实施记录.md) for the failed live run and remaining gate.
