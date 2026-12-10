# 0016 — Module ownership and transactional composition

Status: implemented source-module extraction; not a distributed-service release.

## Decision

Five independently owned source modules are exported and assembled with content-verified manifests. The integration repository owns common contracts, fixtures and assembly. See the [module guide](../../../../modules/README.md) for exact ownership, public interfaces and reproducible commands.

Scheduling policy lives in `n2a_orchestrator.scenario` and consumes `SchedulerHost` / `WorldOperations`. The service retains transaction ownership and delegates through this interface. The host passes committed-world transactions rather than transferring shared mutable state between network services. Existing native session admission, failure fencing, approval authority and rollback stay unchanged. The external planner and its supervisor are in the orchestrator module; old Python module paths remain compatibility entrypoints.

Phone code no longer imports console source. Shared types and transport resources live under `shared`. Console presentation uses the public `@n2a/phone` SDK. Dedicated console builds resolve the compiled SDK, while development/test maps to the same public source entry. The public interface intentionally permits versioned package dependencies; a repository is not synonymous with a server process.

## Alternatives and consequences

A five-microservice rewrite was rejected for this migration: splitting event, receipt, snapshot and approval writes into separate network commits would weaken existing atomic rollback. A remote world port requires a separately reviewed transaction/idempotency protocol; the current port does not claim remote serializability.

Moving directories alone was insufficient. The migration also extracts the Agent loop, scenario policy, planner lifecycle, protocol client, public service/launcher interfaces, phone SDK, source export and frontend assembly. Some domain helpers remain service-owned and are injected into policy as operations; the orchestrator does not duplicate those implementations.

## Compatibility, acceptance and rollback

The branch starts from main `1a236ab0`; the first extraction checkpoint is `8692c4a0`. Existing CLI, HTTP routes, task format and combined frontend build remain supported. Old client imports preserve exception identity. Source and asset assembly reject unreviewed differences. No deployed run is modified, no remote repository is created and no GitHub push is implied.

Verification distinguishes deterministic backend/frontend/browser regression from live model runs. Test evidence and remaining limits are recorded in the current status ledger. Independent deployment on different hosts is outside this implemented source split. Reverting this branch or retaining the prior immutable assembled build is the rollback path.

## Miu business-time extension

The service supplies `commerce_next_ride`, `commerce_advance_rides`, `accounts_next_settlement` and `accounts_settle` through `WorldOperations`. Scenario policy selects the next due time and invokes these operations inside the existing host transaction. Business rules and storage remain service-owned; no additional network boundary is introduced. The integration repository owns the 23 benchmark fixtures and their deterministic evaluators.
