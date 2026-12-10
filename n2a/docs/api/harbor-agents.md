# Harbor agents in N2A

Frontend Console and the exporter support `hermes`, `codex`, `claude-code`, and `openclaw`. All four use Harbor's built-in adapter with the same N2A interaction driver. No N2A-specific Agent subclass is required.

## Execution

1. Freeze the task, export two isolated containers, and select the built-in agent.
2. Harbor installs/verifies that agent. The Codex/Claude image caches Node, CLIs, pinned ACP adapters and the Python ACP client.
3. Fetch `agent.context` with the agent credential. Write frozen phone policy and user/memory context as native workspace instructions. Future events and evaluators remain in the sidecar.
4. Reuse the built-in adapter's `acp_install()`, `acp_command()` and `acp_env()`. Open one ACP connection, initialize it, authenticate if requested, and create one session with the N2A stdio MCP server. No model prompt is sent during preparation.
5. Report `agent.ready`, then admit one N2A turn at a time. Native Harbor `run()` / `resume()` route each input into the existing resident session. Plain user messages remain exact text; other input kinds retain their structured observations.
6. Wait for the correlated ACP prompt response. Only `end_turn` with no transport error completes the N2A turn. Token limits, refusals, cancellation and disconnection fail it; no ambiguous input is automatically replayed or moved into a fresh session.
7. Drain and close the tool gate before `agent.turn.finish`. Close the connection and export the native session/ATIF at shutdown. On cancellation, terminate only the container's marked ACP process tree before releasing the active event gate.

Hermes retains its native gateway/plugin path. Its behavior is unchanged.

Hermes configuration sets `agent.reasoning_effort` to `low` for every model and provider (Hermes' own default is `medium`). Hermes clamps the level to the route's supported vocabulary and omits it on routes that accept no reasoning field. Override it with the host variable `N2A_HERMES_REASONING_EFFORT` (`none`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max`, `ultra`); `run_n2a_harbor.py` also reads it from `--env-file`. An invalid value fails before launch. The default was chosen from a small private latency comparison on demo-wang-meeting S02 with official deepseek-flash (medium: median 12.0 s to proposal / 18.3 s turn, 8/8 valid; low: 10.8 s / 13.7 s, 6/6 valid; none: 2/6 proposals with invented facts). Ranges overlap; other models were not measured.

## OpenClaw resident transport

`--agent openclaw` uses the built-in Harbor OpenClaw adapter. The cached image pins `openclaw@2026.10.5` and Node 24. A trial-local supervisor starts one loopback Gateway, waits for health, and launches the official `openclaw acp` stdio transport. Every event and manually submitted user message uses the same ACP session; a failed or disconnected input is never replayed into a new session.

OpenClaw rejects per-session ACP MCP definitions. The connector instead registers the shared N2A stdio MCP server in Gateway configuration and passes an empty `mcpServers` array to ACP. The embedded `openclaw` model runtime is selected explicitly. Tool policy allows only `n2a__*`; remote catalog refresh, periodic heartbeats, cron, memory search and alternate utility-model routing are disabled for this trial. The small 15-tool catalog uses direct schemas with Tool Search disabled.

The Gateway's private state, configuration and token are stored under `/tmp/harbor-openclaw`; credentials are transferred privately and referenced through environment placeholders. No Gateway port is published. The shared process fence stops the Gateway, ACP process and MCP descendants on cancellation before the event gate is released.

The official ACP bridge maps some native failures to `end_turn`. Harbor therefore also requires a native `agent_end` receipt from its observation-only plugin, correlated by request ID, ACP session ID, input text and native run ID. A missing receipt, failed run, abort or non-final native stop reason fails the turn. The plugin also records the first actual `llm_input` system prompt, which Frontend Console shows separately from frozen task instructions, and exports the session transcript for ATIF conversion.

## Tools and approvals

The shared MCP server exposes the same N2A allowlist as Hermes. Scheduling, user approvals, visual keyboard delivery and `agent.turn.finish` are not model tools. In approval mode, phone writes go through action proposals; the agent cannot approve its own suggestion. MCP tools use the currently admitted turn and refuse requests outside its active gate.

The task prompt asks coding agents to use only N2A phone tools. This is a task policy, not a claim that all vendor built-in tools are physically removed. The container remains the isolation boundary.

## Evidence and UI

`agent/n2a/<event>-acp.json` records the native session ID, unique prompt request ID, completion reason and native agent activity. N2A tool traces retain exact arguments and responses; ordinary text replies appear in the phone conversation. Frontend Console labels ACP groups as **Agent activity**, because ACP chunks are not equivalent to individual model API requests. Private reasoning chunks are excluded from the Frontend Console projection. Token counts unavailable through ACP are not estimated or shown as zero.

Initialization shows the frozen task instructions and MCP catalog. Frontend Console also displays **Agent native system context** from that trial's native logs, correlated with `agent/acp-session.json`:

- Codex: `session_meta.payload.base_instructions.text` and the initial developer text blocks before the first user message in the matching rollout. These are displayed as separate recorded sections, not a reconstructed API request.
- Claude Code: the `system` text blocks in the `api-request-shape` referenced by the session's first `api-request`. This evidence is available only after an actual model request, not at readiness.
- OpenClaw: the first matching `llm_input.systemPrompt`, recorded by the native observation hook after a real request starts. This includes OpenClaw context plus injected workspace instructions.
- Hermes: the combined system prompt already saved before readiness, including the N2A task context.

ACP does not expose native system prompts directly. After a turn (and at shutdown), the bridge saves available native evidence separately as `agent/n2a/native-context.json`; it never overwrites `initial-context.json`. Frontend Console can also read the original native logs of older trials without modifying them. Missing or unmatched evidence is labeled unavailable. Sources, session IDs and recorded times are shown; private reasoning, raw requests and credentials are not included in this projection. The native session files and final ATIF remain separate artifacts.

## Configuration

- An explicit `--env-file` is the complete model/provider configuration. Unrelated provider variables inherited from the launching app are ignored; `--model` overrides the file. Without a file, provider settings come from the process environment.
- Hermes / Codex / OpenClaw: `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `MODEL_NAME`; optionally `CODEX_MODEL` or `OPENCLAW_MODEL`. Hermes also accepts `N2A_HERMES_REASONING_EFFORT` (default `low`).
- Fresh Studio consoles default to Hermes + `deepseek-flash`; these DeepSeek choices use `DEEPSEEK_API_KEY` and the official endpoint rather than the shared provider. Other Agents retain their own configured defaults, standalone launcher defaults remain unchanged, and existing jobs keep their saved model.
- Claude Code: `CLAUDE_MODEL`; `ANTHROPIC_API_KEY` / `ANTHROPIC_BASE_URL` override the shared OpenAI-named settings. The endpoint must support Anthropic Messages. When reusing the OpenAI URL, a trailing `/v1` is removed because the Claude SDK adds `/v1/messages` itself.
- `visual` requires an open Frontend Console page for scripted user messages; `direct` is suitable for CLI experiments.
- Use `--engine` when exporting and the matching `--agent` when launching. An exported engine mismatch is rejected before execution.

The first image build needs access to the public Python/Node images, PyPI and npm. Subsequent exports reuse content-addressed code/frontend images. Upstream CLI/ACP version changes should be made in the exporter and validated with a full scenario before use.

## Validation

Validated locally with the existing custom provider configuration:

| Agent / model | Run | Events / turns | Persistent session | Reward |
| --- | --- | --- | --- | --- |
| Codex / gpt-5.6-sol | `n2a-codex-5` | 8 / 6 | One worker and session | 1 |
| Codex / gpt-5.6-sol, Frontend Console visual input | `studio-e4c855f63b58` | 8 / 6 | One worker and session | 1 |
| Claude Code / claude-sonnet-4-6 | `n2a-claude-7` | 8 / 6 | One worker and session | 1 |
| OpenClaw / gpt-5.6-sol, Frontend Console visual input | `studio-cb8d17891228` | 8 / 6 | One worker, ACP session and native session | 1 |

The earlier Codex and Claude trials ended without a Harbor exception and exported native sessions and ATIF. Frontend Console delivered both visual user messages, and its interaction pane displayed per-turn activity and exact phone tool responses. The final Claude trial sent one receipt-confirmation email and verified it without sending again. These are observed functional runs, not a latency benchmark.

The Claude trial exposed an existing approval edge case: a script approving a proposal with alternate options omitted optionId. Approval now executes the proposal's default actions in that case; an explicit optionId selects only that alternate. Unknown option IDs still fail, and version checks/idempotency remain enforced.

Current regression validation: 111 N2A tests and 34 focused Harbor adapter tests passed; Ruff, changed-file type checks, TypeScript and frontend builds passed. Full Harbor type checking still reports ten pre-existing missing optional dependency diagnostics. API usage counts unavailable from ACP are omitted.

The shared N2A instructions use the simulated clock (`system.info` / notification `phone.time`), rather than the host date injected by a native agent. Both shipped example tasks use a 300-second turn budget and a 30-minute total budget for every agent, allowing native cold-start overhead. Existing frozen experiments retain their original limits.

OpenClaw verification (2026-10-22): all seven evaluator checks passed with Debug off and no manual inputs; Harbor reward was 1 with no exception. Both scripted user messages were visually delivered, one email was sent, and the last turn verified the sent folder without sending again. Six native success receipts, native system context and a 19-step ATIF were recorded. Separate manual-chat testing confirmed two-turn recall and email-tool use in the same session. The clean scenario’s first turn took 168.34 seconds; later turns took 31.41–43.9 seconds on this machine/provider. These are observed timings, not a performance guarantee.

Frontend Console validates the service run ID against the agent’s saved run metadata. A separate Harbor verifier can briefly reuse the published port; its fresh environment must never replace the original trial display or receive operator commands.

## Module extraction compatibility

The modular-split branch publishes explicit source ownership and verified source/asset assembly. `n2a_protocol` owns HTTP transport; `n2a_orchestrator` owns the serial Agent loop, scenario policy and external planner lifecycle. `N2ADriver` supplies native session/control adapters. The service injects `SchedulerHost` and `WorldOperations`, retaining the same transaction across event/state/receipt/snapshot changes. This is in-process composition, not a remote world-transaction API.

Phone source is separate from console source; console production builds consume the compiled `@n2a/phone` public SDK. Both frontend artifacts are assembled under one origin, preserving cookies and message-source/channel checks. Public host interfaces are `n2a_service.public` and `integrations.harbor.public`; live business writes still use the authenticated HTTP API.

Legacy client exception identity and old planner module entrypoints remain. No provider setting, task format, HTTP route or approval authority changes. The [module guide](../../../modules/README.md) defines ownership, assembly commands and limits; the [boundary decision](../engineering/decisions/0016-module-boundaries.md) records transaction and rollback constraints.
