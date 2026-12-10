# Framework-neutral Agent adapters (proposed)

This document retains the earlier AgentAdapter proposal and records the implemented Harbor interaction-driver boundary. Frontend Console currently supports real Hermes; a deterministic Mock worker remains available for debugging. See [the current implementation](harbor-hermes.md) and the Chinese living guide at `/infra.html?page=harbor`.

## Implemented integration (2026-10-21)

New experiments use Harbor's built-in `--agent hermes`. The modified Harbor checkout exposes a task-level `[interaction]` driver API. MobileGym's `N2ADriver` runs on the host, invokes Harbor's ordinary execution phase for each input, and uses the chosen adapter's `run` then `resume`. `HermesConnector` only configures native tools, initialization and completion evidence. The native Hermes CLI and N2A plugin run in main; N2A owns the scenario and phone JSON state in the sidecar. No custom per-agent Harbor subclass is required for this path.

Other frameworks can reuse the loop but still require a matching native tool/lifecycle connector and resume support. The illustrative AgentAdapter API below is an earlier design proposal, not the implementation to import. See [the implemented lifecycle](harbor-hermes.md).

Task packages must not encode framework function names or require a textual completion password. Adapters translate the same current input, tool surface and task-provided context into their framework's interface. They do not decide what advice to offer or approve proposals on the Agent's behalf.

## Proposed interface

The following is illustrative; no `AgentAdapter` class can currently be imported:

```python
class AgentAdapter:
    async def initialize(self, context, tools):
        ...

    async def execute_turn(self, turn_input, emit):
        ...  # Return TurnResult only after the turn has stopped.

    async def cancel(self, turn_id):
        ...  # Stop execution and confirm that no further writes can occur.

    async def close(self):
        ...
```

- `context`: isolated run context, including USER.md, MEMORY.md and authorization. Files must actually enter the Agent's context, not merely exist on disk.
- `tools`: the permitted N2A native API tools with their schemas and handlers. Scheduling and approval controls are not model tools.
- `turn_input`: runId, turnId, eventId, current notification/message/decision, current phone information and a real-time deadline. No future scenario or evaluator content.
- `emit`: optional auditable progress, tool and result events correlated with this turn. Hidden reasoning is not required.
- `TurnResult`: matching IDs, status (`completed`, `failed`, `cancelled`, `timeout`), final response and native termination reason/error. These are proposed adapter fields, not today's backend completion schema.

The bridge owns queued/running/terminal bookkeeping. A mandatory `get_status()` method is unnecessary: starting the execution and receiving its terminal result establishes the lifecycle. Remote adapters may internally poll a status endpoint. Fine-grained activities such as thinking or tool execution are optional telemetry.

Adapters preserve history within a run and isolate different runs. Hermes accepts `conversation_history`; another framework may retain a session/thread instead. The common protocol must not require Hermes-specific history objects. Recovery must preserve the declared context/history policy or fail explicitly.

## Reliable completion evidence

No universal Agent status API exists. `run_conversation()` executes a Hermes turn; it does not query status. Its return can establish a turn boundary after checking its completion and error flags. Hermes may report failed, interrupted or budget-exhausted execution, and early returns may omit some result keys.

| Integration | Completion evidence |
| --- | --- |
| SDK | Execution returns/await resolves, with successful or abnormal termination checked |
| Remote HTTP job | A correlated job reaches a terminal state or sends a validated terminal callback |
| Structured stream | A documented turn-terminal event, with tools and delegated work settled |
| CLI | A supported one-turn result/exit status, or a structured terminal event from a persistent process |

Container liveness, generic idle state, token-stream completion or the text “done” is insufficient. A model stream can finish just before tool execution starts. A returned call may only have scheduled background work. An adapter without reliable turn boundaries must declare that automatic progression is unsupported instead of guessing from silence.

Terminal reports must be correlated and idempotent. Before finalization/checkpointing, drain tool calls or stop execution and fence old-turn writes at the service. Canceling a local await alone does not stop a remote job. Timeouts must retain the native error and cancellation evidence. Restarting without required history must not masquerade as a continuous successful run.

## Completion, approval and scoring

A normal turn can read an invitation, submit a proposal and finish while the proposal remains pending. N2A may then advance according to scenario gates; a later approval event executes the selected actions and creates a separate feedback turn. Runtime completion does not mean that the user approved, that a message was sent, or that evaluation passed.

Likewise, no proposal is not automatically a successful `no_action`: it may be an answer to a direct request, a justified decision to abstain, or an omission. Keep lifecycle status, observed actions/proposals and evaluator judgments separate. Abnormal termination must remain explicit; progression or abort behavior belongs to scheduling policy.

The Hermes bridge now calls backend `agent.turn.finish` after validating the runtime result. The model has no finish tool. The business tools, including `agent.proposals.submit/update/cancel`, remain the model's way to create and maintain executable Xiaoyi cards. The backend remains authoritative for actions, versions, approvals and snapshots.

## Comparison and capability requirements

For comparable runs, freeze task inputs, initial state, authorization, allowed tools and user-decision policy. Record the framework/version, model configuration, effective prompts, actual tool definitions, budgets, history/compaction policy and native termination details. Framework prompts may differ; preserve the differences rather than claiming identical prompts.

Changing the model inside Hermes and changing the Agent framework are separate experimental dimensions. Required tool/context capabilities should be checked before readiness. Unsupported integrations must fail explicitly instead of silently adding GUI, MCP or extra tools.

## Current implementation and migration

`integrations/n2a_hermes/completion.py` normalizes Hermes runtime results. A normal completed return with no failed/interrupted/partial flag maps to backend outcome=completed, even when a proposal remains pending or no action was taken. It never infers benchmark correctness. The bridge drains/fences model tools before the parent commits completion, and stores native status/reason in turn.runtime. Frontend Console displays runtime transitions separately from model calls. Timeout/crash stops the child and exits the bridge; full history recovery is not implemented.

The generic adapter protocol, other real frameworks and Frontend Console Agent selection remain unimplemented. Hermes runtime-only completion is implemented, including catalog/prompt changes, result mapping, lifecycle/error handling and tests. Existing frozen trials must be replaced with a new run to use it. Validate normal completion, abstention, pending approval, failure, timeout, duplicate terminal reporting and prevention of post-terminal writes before enabling a new adapter.

## Miu API composition

The 37 additional business methods use the existing generated phone API catalog and shared MCP dispatch. No Agent-specific adapter or new App is required. The service owns business validation; `WorldOperations` exposes due-time callbacks for scheduled rides and settlement to the orchestrator under the same host transaction. Task packages and deterministic evaluators remain integration-owned.
