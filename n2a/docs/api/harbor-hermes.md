For Codex and Claude Code, see [multi-agent execution](harbor-agents.md).

# Harbor, N2A and real Hermes

For maintenance and current delivery limits, see the [team index](../../../planning/README.md), [status ledger](../../../planning/STATUS.md), and [local operations guide](../engineering/local-operations.md). Dated incident reports describe historical runs, not present process health. Keep shared behavior consistent with the [Chinese integration guide](../../infra/content/harbor.md).

The same Studio origin serves the [unified document center](../../infra/content/project.md) and [Luma/Celia reference](../../infra/content/luma.md). Its [documentation-only build](../engineering/documentation-site.md) updates static HTML/assets without restarting experiments or changing runtime contracts.

## Proposal decisions and unattended mode (2026-11-19)

Studio and `/runtime.html` offer `inactive` (“无操作（通知堆积）”) alongside manual/script and fixed approve/reject policies. The exporter and standalone service accept `--user-policy inactive`. Incoming notifications and Agent work continue, while scripted proposal decisions are skipped with an audited `outcome: skipped` receipt and no notification/Agent turn. Pending proposals are not automatically resolved. Manual decisions remain available; other scripted user inputs, Agent notification tools, task completion gates and time budgets remain unchanged.

If a script target has no pending candidate but matches a manually decided proposal, skip it with reason `already_decided`. Manual feedback still occurs once according to `decisionFeedback`; failed approved actions are not retried. New proposal decisions record `decisionSource` (`manual`, `scenario`, `policy`). The inactive reason is `user_inactive`. Skipped deliveries satisfy dependencies. Next consumes consecutive skipped decisions and continues to the next real event or existing waiting gate in the same request, returning `skippedEvents`; only delays from skipped events are bypassed. Approval itself does not advance the script. Studio continues explicit skip/delay receipts from older frozen runtimes within one click, without retrying uncertain requests; switching jobs or cancelling the operation ends that continuation. Frozen runtimes keep their old implementation; start a new experiment to use the change. See the [service contract](n2a-service.md) and [ADR 0012](../engineering/decisions/0012-inactive-user-decisions.md).

## Local deployment files (2026-11-18)

`deploy/` is an operator-local, Git-ignored home/HKSTP directory. A clone does not include it; root `compose.home.yaml` still needs the separately restored home Dockerfile and Nginx template. The shared reader uses the [deployment file guide](../engineering/deployment.md) instead of bundling private operations documents. The historical GPT/Claude Code Responses bridge is not fully present in main, so restoring the batch controller alone does not restore that model integration. This organization and offline verification do not update servers, credentials or frozen experiments.

## Short action requests and complete drafts (current V3 2026.11.11.6)

`agent.proposals.submit/update` accept optional single-line `actionRequest`, normally 12–18 Chinese characters and targeting at most 20 full-width characters, such as “回复确认已收到资料”. It describes the action being approved; the exact body stays in `actions`. The service validates the original input as nonblank, at most 80 characters and free of control/format/line/paragraph-separator characters, trims outer whitespace and stores it with the proposal version. Duplicate submit compares this field; update omission clears it rather than carrying old intent into new actions. Approval with `messageEdits` also clears the current request while preserving its previous history.

Notifications, Now, conversation and in-place feedback share the short request; opening it reveals the complete editable draft. The actual recipient must be visible; a source/action mismatch requires target review first. Direct compact approval supports only one known-target WeChat/email/Feishu message with a qualifying request, no options, no `needsReview` and no local edit. Body length no longer determines eligibility; complex actions still open detail. Now retains one Allow all with frozen scope, versions, requests and bodies, stopping on failure or unknown outcome.

Shared Agent guidance preserves consequential conditions, amounts and commitments. Omit the request when it cannot be expressed accurately; never substitute a clipped draft. Metadata and prompting do not prove semantic accuracy or business completion. Existing versioned decisions and receipts still govern execution. After a safe Studio host reload, new jobs freeze the new schema/tools/prompts under their source fingerprint; existing jobs keep their original code and identity, without in-place container upgrades. This deployment requirement does not claim that reload or a new-job validation has completed. Deterministic replay, synthetic boundary tests, live-model and device evidence stay separate; the public Japan replay has no pending stage. See the [service contract](n2a-service.md), [UI contract](ui-variants.md) and [ADR 0007](../engineering/decisions/0007-action-request-approvals.md).

## Cold-start initialization budget

The persistent native bridge gives connection establishment, `runtime.describe`, and
`session.create` one shared 240-second initialization budget. The ready-file waiter
allows 60 additional seconds for worker import/startup, and the host exec timeout
adds a 10-second transport margin. This replaces separate 75/100/110-second waits
and the native client's implicit 30-second session-creation timeout, which failed
on an 8 GiB Mac with a 2 GiB Colima VM during local deployment on 2026-11-05.

Only connection attempts before session creation may retry. Session creation and
prompt submission are never replayed after an ambiguous timeout; approval rules,
per-turn deadlines, and runtime receipt verification are unchanged. A ready signal
still requires a verified native protocol and an actual session ID. Initialization
failure remains a failed experiment, with no scenario events admitted.

## Integration

The current task-package integration uses two trial containers and native API tools, without MCP or screenshots. The Chinese living guide and design record are in `infra/content/harbor.md`, rendered at `/infra.html?page=harbor`. Update both guides when changing this lifecycle.

For the sequential hands-on tutorial, open `/infra.html?page=walkthrough` (Chinese source: `infra/content/walkthrough.md`). It follows the existing eight-event `interaction-task`, from Frontend Console/Harbor startup and initialization through prompts, native tools, runtime completion, scripted decisions and checkpoint inspection. Learning mode uses a manual Debug trial; a separate non-debug continuous run verifies the benchmark path. The embedded task, initial state and N2A system context are exact examples from the current files, while model traces are explicitly labeled as recorded examples rather than guaranteed behavior.

The task-level interaction driver is implemented in the adjacent Harbor checkout. Other real agents still need native tool/lifecycle connectors and resume support; they are not yet supported by Frontend Console.

## Concurrent visitors in Frontend Console

The console admits up to **10 active experiments** by default. Configure a positive
limit with `python -m n2a_studio --port 3202 --max-active-jobs 10`. Preparing,
running (including the post-scenario playground), and stopping jobs occupy slots.
Finished, failed, and stopped jobs release them. Admission and registration share
one lock. A full console returns HTTP 429 with current capacity; it does not queue
the request or stop an existing experiment.

Each browser receives a random HttpOnly, SameSite=Lax visitor cookie. Only its
digest is saved as the job owner. The job list, details, frozen files, checkpoints,
phone/API calls, and stop endpoint all enforce ownership. Refreshing or restarting
the console preserves ownership; clearing cookies or changing browsers/hostnames
creates a separate visitor. This is anonymous browser ownership, not an account
system. Keep upstream access controls when exposing the model-funded console
publicly. The proxy must preserve cookies, forward HTTPS as
`X-Forwarded-Proto: https`, and bypass caching for console HTML and `/api/studio/*`.

The UI shows **My experiments** and aggregate site capacity. Stop/reset targets
only the selected job. Each experiment has independent frozen inputs, a Harbor
Compose project, service port, credentials, phone state, and resident Agent
session. Preparing jobs reserve their ports in the registry; fixed image builds
reuse their per-fingerprint lock. Run one control-plane process per checkout and
Docker daemon; the limit is not a distributed scheduler.

Pre-upgrade jobs without an owner remain on disk and count toward capacity while
active, but are not exposed or automatically assigned to public visitors. Their
archives remain available to the server administrator. Regression tests cover a
20-request admission race, every job access route, ownership after restart, and
independent phone state. This is not a throughput benchmark of ten model workers.

Server validation on 2026-10-27 ran Hermes/gpt-5.6-sol experiments
`studio-035bc72079d1` and `studio-0bf6bc008bd4` concurrently with separate visitor
cookies. Both reached readiness and replied to their own manual messages.
Advancing the first scenario left the second at event zero; stopping the first
left the second Agent ready and able to advance. Both test experiments were
stopped afterward. Python regression tests (57), frontend tests (13), TypeScript
checking, and the production build passed. The public URL retains Cloudflare
Access; the end-to-end API test used the existing SSH-forwarded server console.

## Responsibilities

The walkthrough was verified on 2026-10-18 with a real manual Debug trial, `studio-2cb4853ee5cc/export__DmHrVBT`: eight events, six Hermes runtime-finalized turns, 12 native tool calls without a finish tool, and 14 matching JSON/SQLite checkpoints. All seven evaluator checks passed, and Harbor completed one trial with zero errors. No extra Debug actions were injected. This is tutorial validation, not a standard benchmark score; the saved trial remains available in Frontend Console.

Harbor owns trial/agent orchestration; the Service owns scenario event scheduling and authoritative phone state. Its scheduler ticks every 200ms. The container-side bridge polls `agent.turn.next` every 250ms for notifications, direct user requests and decision feedback; polling does not itself call the model. New runs use atomic per-run JSON storage, not a SQL database. Studio uses a host-side `/api/studio/*` control plane that launches Harbor, proxies Service calls and reads artifacts; the standalone phone observer talks to the Service. The current catalog contains 278 phone API methods, grouped into 42 approval-mode or 49 direct-mode tools. App groups and `phone.tools.list` expose method discovery; the initial model context still contains the complete grouped tool catalog. Hermes uses native JSON Schema tools over HTTP, while Codex, Claude Code and OpenClaw use adapter-side MCP relays. These phone APIs remain project-specific Service/adapter code rather than stock Harbor capabilities.

The walkthrough was verified on 2026-10-18 with a real manual Debug trial, `studio-2cb4853ee5cc/export__DmHrVBT`: eight events, six Hermes runtime-finalized turns, 12 native tool calls without a finish tool, and 14 matching JSON/SQLite checkpoints. All seven evaluator checks passed, and Harbor completed one trial with zero errors. No extra Debug actions were injected. This is tutorial validation, not a standard benchmark score; the saved trial remains available in Studio.

```text
Harbor trial
  host: N2ADriver -> Harbor built-in Hermes adapter (run/resume)
  main: native Hermes session service + persistent connection + N2A plugin
       native n2a_* function tools -> HTTP /api/n2a/call
  n2a: task initialization + scenario scheduler + App APIs
       notifications + inbox + proposals + per-run JSON + frontend assets
  separate verifier: frozen N2A evidence -> reward
```

Harbor owns trial startup, process limits, per-turn execution and collection. New exports use `--agent hermes`, selecting `harbor.agents.installed.hermes.Hermes`, plus this task configuration:

```toml
[interaction]
driver = "integrations.harbor.n2a_driver:N2ADriver"
```

This requires the modified adjacent Harbor checkout and the MobileGym root on `PYTHONPATH` (the launcher sets it). The driver runs on the host, receives inputs through a container-side HTTP relay, and invokes Harbor's ordinary execution phase for each turn. First input uses `run`; later inputs use `resume`. It shares one trial/container/native session, aggregates usage, and verifies once after the scenario ends. Static `steps`, trajectory loading and simulated-user bridges cannot be combined with this mode.

HermesConnector configures the native plugin, preinstalled runtime, provider, initialization check and persistent native interaction mode. It sets Hermes `agent.api_max_retries: 5` (attempts per model request; Hermes disables the OpenAI SDK's own retries) and `auto_recovery_cycles: 0`: a transient 429/5xx is retried inside the same request after Hermes's jittered backoff of about 2, 4, 8 and 16 s (+0-50 %, 30-45 s in total; a provider `Retry-After` replaces it, capped by Hermes at 600 s), so no tool call is repeated. It does not replace the built-in agent adapter or implement the inference loop. The Hermes source checkout remains unchanged. This Hermes revision automatically starts a profile-local session service behind its CLI; it runs inside main and is not a third container. Cancellation stops the persistent worker and all processes belonging to the isolated `/tmp/hermes` home, including that service. The container explicitly allows that isolated service to run as root; it never shares a host Hermes profile. New tools use the official plugin registry, not MCP. Browser rendering remains separate; visual user-message events require an open phone page or browser driver to complete typing/send.

## Lifecycle

1. N2A validates and freezes the task, initializes App history and simulated time, and waits in `ready`.
2. The driver retrieves restricted `agent.context`, installs the native N2A plugin into the isolated Hermes home, and registers task policy/USER/MEMORY as system-prompt sections.
3. A no-inference initialization check uses the native SDK, provider resolver, config and plugin discovery. It verifies exact tool names and complete system context, then starts the native service, opens one authenticated WebSocket, waits for `gateway.ready` and creates one native session before `agent.ready`. This submits no prompt or model call; the connection stays open for the entire experiment. Task/event budgets start now, not during image build.
4. N2A injects an event. App state, incoming notification and queued turn are committed together. Silent or notification-suppressed events create no Agent turn.
5. The bridge polls `agent.turn.next` approximately every 250 ms. Admission atomically claims one turn and returns its real-time deadline. Notification-like inputs queued behind the claimed one are delivered in the same turn (`inputs`, arrival order; owner messages never merge). The Hermes observation adds `inputs` and `responsePolicy.mergedInputs` only for such a turn; single-input observations are unchanged ([ADR 0014](../engineering/decisions/0014-merge-queued-inputs.md)).
6. Harbor calls the built-in adapter with exact user_message text or structured notification/user_decision observations. The adapter sends each input over a private Unix socket to its persistent worker, which calls native `prompt.submit` on the same session and WebSocket. No per-turn Hermes CLI, config rewrite or full-history export occurs. Missing identity or transport loss fails instead of creating a replacement session or replaying an ambiguous input. The container has an isolated Hermes home, disabled learned memory and only N2A tools.
7. The real model decides whether to read data, submit/update/cancel a proposal or take no action. Tool handlers bind the current run and turn, then call N2A over HTTP.
8. The plugin captures final text/history with post_llm_call and runtime completion flags with on_session_end, drains/fences tools and writes correlated evidence. The adapter matches `message.complete` by session/admission ID and fetches `prompt.receipt(include_result=true)`, requiring a committed terminal result with completed=true and no failed/partial/interrupted flag. The driver also validates plugin runId/turnId before agent.turn.finish. Missing evidence or incomplete execution fails the turn. When the claimed turn carries `continueAfterFailedTurn: true` (see `execution.continueAfterFailedTurn` in the [service API](n2a-service.md)), a failed turn whose native result was committed (the adapter marks that error `native_settled`) or whose completion reports a non-completed outcome is recorded with `agent.turn.finish` (outcome `failed`, `runtime.providerError.httpStatus` when the provider log shows one) and the driver claims the next input instead of ending the run. For Hermes it re-checkpoints the native session and restores that same checkpoint, which keeps the failed turn in native history and clears the worker's refusal of further prompts; it registers no rollback checkpoint for that boundary. Timeouts, lost connections, unknown native outcomes and ACP agents still end the run. Timeout/cancellation stops the persistent worker, detached session service and workers belonging to this trial’s isolated Hermes home before reporting failure. The model has no finish tool; runtime completion, approval and score remain separate.
9. N2A advances according to `advanceWhen`, `dependsOn` and `delayAfterMs`. Default progression waits for a terminal turn, not user approval.
10. Approval targets a proposal ID and exact version. N2A executes actions and records actual App changes/results. Fixed approve/reject policies are test fixtures, not intelligent user simulation.
11. N2A evaluates frozen evidence; Harbor collects it after the Agent ends. Early Agent termination marks unfinished runs failed. A separate verifier writes the reward.

Result notifications never recursively wake the Agent. User approvals/rejections instead enqueue an explicit user_decision turn by default (execution.decisionFeedback). USER/MEMORY are frozen initial context; writable learned memory is not implemented.

## Prompts and tools

The exact N2A protocol is in `integrations/n2a_hermes/prompt.py`: fixed instructions, reply mode, complete `<USER.md>` and `<MEMORY.md>`. Hermes also builds its own system prompt. The protocol treats App content as untrusted observations, forbids unsupported availability claims, requires checking existing suggestions and returning a final response normally. Completion is determined from framework results, not text or a model tool.

Each user message has this shape (phone and notification fields abbreviated here):

```json
{
  "kind": "n2a.notification",
  "input": {"id": "input-...", "kind": "notification", "content": "...", "data": {}},
  "runId": "run-...",
  "eventId": "event-1",
  "turnId": "turn-...",
  "phone": {"time": "2026-10-19T01:00:00+00:00"},
  "notification": {"id": "notification-...", "appId": "wechat", "title": "张伟", "body": "明天下午三点开会，请回复是否参加"}
}
```

For example, `n2a_wechat_messages_list({"wxid":"wxid_zhangwei"})` maps to `N2AClient.call("wechat.messages.list", ...)`, then `POST /api/n2a/call`. Every task now has the same 302-method full phone catalog. Approval mode exposes 42 native tools: the original 17 names plus 25 typed App/discovery groups; direct mode exposes 49. Grouping avoids the provider's tool-count limit without selecting tools based on task content. A grouped read uses `{"request":{"method":"notes.notes.list","params":{}}}`. A grouped write in approval mode additionally needs `summary` and `recommendation`, and submits a normal proposal. For multiple writes, use one `agent.proposals.submit` containing all actions. Immediate action execution is enabled only in direct mode. Scheduling, readiness, turn completion, private snapshots, AnswerSheet and approval decisions are never model tools. The service independently checks exact method schemas, permissions and turn state. See the [complete reference](phone-tools.md).

## Run

Run from the N2A repository, with Docker Desktop running and adjacent Harbor/Hermes checkouts. The default protocol is OpenAI-compatible Responses. The bridge also accepts `--api-mode chat_completions`; the configured gpt-5.6-sol endpoint requires Responses for this tool-calling workflow. A local environment file contains only the relevant settings:

```bash
MODEL_NAME=your-model
OPENAI_BASE_URL=https://your-provider/v1
OPENAI_API_KEY=your-key
```

Build and export to a new directory:

```bash
npm run build:n2a
.venv-n2a/bin/python scripts/dev/export_n2a_harbor.py \
  --task task_packages/meeting-task --engine hermes \
  --hermes-source ../hermes-agent --output runs/harbor/hermes-meeting \
  --ui-port 3180 --user-policy approve
.venv-n2a/bin/python scripts/dev/run_n2a_harbor.py \
  --task runs/harbor/hermes-meeting --env-file ../.env \
  --job-name hermes-meeting-run --keep
```

If Docker Hub is unreachable, export with `--python-image-prefix public.ecr.aws/docker/library/python`. The export freezes tracked Hermes source at HEAD, records its revision and task hashes, and builds dependencies using Hermes PM. Credentials are transferred in a private, one-use file and loaded into the CLI process environment, never image layers, model prompts, task files or Harbor/Docker command-line arguments.

For repeated tasks, build a reusable runtime once:

```bash
.venv-n2a/bin/python scripts/dev/build_n2a_hermes_runtime.py \
  --hermes-source ../hermes-agent --output runs/images/hermes-runtime \
  --tag n2a-hermes-runtime:local \
  --python-image-prefix public.ecr.aws/docker/library/python
```

Add `--hermes-runtime-image n2a-hermes-runtime:local --cache-images` when exporting. The exporter checks the image's source revision and PM lock hash; the launcher rejects an image ID that changed since export. Rebuild when upgrading Hermes. This image contains no task, model credentials or user profile. Both build and export commands accept the verified `--hermes-artifact-cache` described below.

The runtime builder also accepts `--pm-cache-image <local-image>` to seed only its uv download cache. It never reuses that image's virtual environment; PM creates and validates a fresh environment against the frozen dependency lock.

Open `http://127.0.0.1:3180/runtime.html` and enter the operator token from the exported `operator-access.json`. Use `--user-policy manual` to approve suggestions yourself. Do not assign the same fixed UI port to parallel trials; omit it for batch benchmarks. The launcher's `--keep` sets both Harbor `--no-delete` and `keep_containers=true`, retaining stopped containers for inspection. Open the UI during the run; Harbor stops the service after completion. Default cleanup removes containers. Exported access tokens are local experiment credentials and should not be published.

After completion, view frozen results without restarting the experiment:

```bash
.venv-n2a/bin/python scripts/dev/view_n2a_harbor.py \
  --trial runs/harbor-jobs/<job-name>/<trial> --port 3181
```

The loopback-only viewer reads `final_snapshot.json` and `result.json`, rejects mutations, and needs no access token. It shows saved results, not a live Agent.

## Evidence and troubleshooting

Under `runs/harbor-jobs/<job>/<trial>/`:

- `agent/n2a/run.json`: model, endpoint, budgets and Hermes revision.
- `agent/n2a/system-context.md`, `tools.json`: N2A context and actual model tool definitions.
- `agent/n2a/tools.jsonl`: actual arguments and HTTP results.
- `agent/n2a/initial-context.json`: actual initialized system prompt, native N2A tools and configuration. Task context is registered as native system sections.
- `agent/hermes-session.jsonl`, `hermes-usage.json`, `trajectory.json`: native session export, latest finite-turn report and Harbor ATIF trajectory.
- `agent/n2a/event-N-{input,trajectory,result}.json`: observation, conversation and finish evidence.
- `artifacts/tmp/n2a-evidence/`: database backup, initial/final snapshots, audit, evaluations, manifest and result.
- `verifier/reward.txt`: Harbor score.

A run stuck in `ready` indicates Hermes startup/readiness failure. No proposal can mean a legitimate no-action decision; check the finish report before assuming a delivery bug. Pending proposals may prevent final closure. A score of zero can reflect a failed goal, rejection, missing evaluation or infrastructure error; preserve that distinction. The launcher exits nonzero for Harbor trial exceptions even if Harbor itself exits zero.

On 2026-10-17, two real Harbor/Hermes trials with gpt-5.6-sol over Responses completed `meeting-task`: four events, three finished turns, three executed proposals, no wake-up for the silent event, reward 1 and zero Harbor exceptions each. Latest evidence is in `runs/harbor-jobs/n2a-hermes-06/`, including complete effective system prompts and 19 successful tool calls. Trial 05 stored the Hermes base prompt separately from the N2A supplementary context; trial 06 verifies the combined prompt log. The UI confirmed actual sent mail, executed suggestions and the silent event. All 26 N2A tests, TypeScript checking and the standalone frontend build passed.

These trials use fixed automatic approval. The sample evaluator checks actual email reply evidence, not general semantic quality or model safety. The Chinese living guide records subsequent verification results.

For slow binary downloads, `--hermes-artifact-cache <directory>` seeds complete Python/uv `.tar.gz` archives. Every archive must match a SHA-256 in the frozen Hermes `pm/lock.json`; PM still owns installation. Do not include incomplete downloads.

## Real Harbor scenario studio

```bash
npm run build:n2a
.venv-n2a/bin/python scripts/studio_service.py start
```

For the local Celia demo on port 9360, append `--port 9360` to `start` and `status`. The default remains 3200. A registered service on a different port is left untouched and reported as a configuration mismatch. The helper preserves explicitly supplied `DOCKER_HOST` / `DOCKER_CONTEXT` / `DOCKER_CONFIG` for launchd without copying provider credentials. Only one managed Studio instance is registered by this helper. On the current Mac, launchd was denied access to the virtual environment under Documents. The failed job was unregistered without changing OS permissions. Port 9360 was restored using a detached process from the existing authorized terminal context; its PID/logs are in `runs/studio-service/detached*`. That fallback does not provide automatic restart or login startup.

On macOS, this registers `local.n2a.studio` with launchd in the current GUI login session, independently of the terminal/Codex process. `KeepAlive` restarts an exited Studio process. The local plist and stdout/stderr logs live in `runs/studio-service/`; only the configuration file path is passed, not provider credentials. Run the same helper with `status` to check readiness or `stop` to unregister it. Repeated `start` keeps the existing worker; an unrelated listener on port 3200 is left untouched. This helper does not install a login item; run `start` again after logout/reboot. For foreground debugging, custom Studio flags, or other hosts, use `.venv-n2a/bin/python -m n2a_studio --port 3200 --env-file ../.env` instead.

`--data-root <dir>` (2026-11-19) moves Studio job records (`runs/studio/`), Harbor trials (`runs/harbor-jobs/`), private voice state (`runs/private/voice/`), failure-message lookup and idle-network cleanup under `<dir>/runs/`; Studio passes `--jobs-dir <dir>/runs/harbor-jobs` to `run_n2a_harbor.py`. The default remains this n2a checkout. Reason: Snap Docker cannot bind paths under `/tmp`, and runs inside the checkout land in source scan paths. `run_n2a_harbor.py --jobs-dir` also works on its own (default `runs/harbor-jobs`). Existing records are not migrated; read them with the data root they were written under.

Launch environment notes from the 2026-11-18/19 runs: rebuild the UI with `npm run build:n2a` after frontend changes, or Studio serves a stale build. The launcher uses the first `harbor` on `PATH`; a PyPI `harbor` 0.20.0 in `~/.local/bin` shadows the repository's Harbor, so put the repository's `harbor/.venv/bin` first on `PATH` before starting Studio. With `--env-file`, Studio and the launcher read model and `N2A_*` settings from that file only, not from the shell environment.

A connection-refused browser error means the local listener is unavailable; it is distinct from a trial timeout. Restarting Studio recovers saved jobs and archived phone state. Terminal trials remain read-only; a new experiment is required to continue interactive testing.

Open http://127.0.0.1:3200/studio.html. The loopback host control plane exports a frozen task and invokes the actual Harbor launcher. The trial still owns separate Hermes and N2A containers. The page proxies operator API requests without sending provider or operator credentials to the browser. Only one trial is launched at a time. After containers stop, the page reads the same trial's frozen evidence.

The launch bar includes **Agent** and **Model** selectors for Hermes, Codex, Claude Code and OpenClaw. Shared choices for Hermes, Codex and OpenClaw include `gpt-6-astra`, `gpt-5.6-sol`, `gpt-5.6-terra`, `gpt-5.6-luna`, `claude-opus-5-5` and `gemini-3.8-flash`. Claude Code adds `claude-opus-5-5` to its existing Claude choices. A fresh Studio console defaults to Hermes with `deepseek-flash`, independent of `MODEL_NAME`; Codex, Claude Code and OpenClaw retain their configured defaults. Choices are deduplicated, and existing jobs retain their saved model. The three IDs added on 2026-10-25 are passed exactly as supplied by the user, using the existing `.env` endpoint and credentials. Selection availability does not constitute a successful inference check against that provider. `GET /api/studio/tasks` exposes nonsecret choices and defaults. `POST /api/studio/jobs` accepts `agent` and `model`, validates them before creating a run, and freezes them as `engine` and `model` in `job.json`. Omitted fields use the corresponding Studio defaults (Hermes: `deepseek-flash`). Standalone launcher defaults and `.env` remain unchanged. The frozen values select the exporter engine and launcher `--agent` / `--model`; the latter overrides `MODEL_NAME` in the Harbor subprocess environment without editing `.env`. Existing job records and the header show the saved configuration; changing a selector affects the next new experiment only. Polling does not reset edits. A historical model outside the current choices remains visible but must be replaced before a new launch. `POST /api/studio/jobs` also accepts `clockMode` (`realtime` or `demo`; default `demo` for dynamic-script tasks, otherwise `realtime`), records it in the job and reuses it for rollback continuations. Dynamic-script launches omit `scenario`; a supplied scenario that differs from the compiled script is rejected. See [dynamic script tasks](n2a-service.md#dynamic-script-tasks).

The task package overview shows its title, description and clickable files: task definition, initial phone state, scenario, user profile, initial memory and optional evaluator. Names come from `task.json`. Selecting a file opens a read-only text preview with its purpose; closing it or selecting it again collapses the preview. Before launch, the scenario preview follows the editor and labels modified content as a draft. Other files come from the source package. With an existing job selected, every preview reads `runs/studio/<jobId>/input/<taskId>/` and is labeled as frozen input. Missing historical files produce an error rather than falling back to current sources. These controls live outside the phone.

`GET /api/studio/package?taskId=<id>` returns task metadata and declared file paths, kinds and byte sizes; `GET /api/studio/package-file?taskId=<id>&path=<relative-path>` returns UTF-8 text. Use `jobId=<id>` instead of `taskId` for frozen inputs. Both routes retain the loopback Host and same-origin checks. Only `task.json` and its declared inputs are readable, with an 8 MiB per-file limit; absolute paths, escaping symlinks and paths outside the package are rejected. Evaluator previews never execute code. File selection is reflected in the `taskFile` URL parameter and supports browser Back.

Before the first scenario event, Frontend Console displays an initialization card numbered `00`: validate/freeze the task, load App data into the per-run database, then load USER/MEMORY and wait for Agent readiness. These milestones derive from the frozen scenario, available runtime state and `agentReady`, not a simulated progress timer. Initialization is a run lifecycle phase and does not require an extra scenario event. Expand the card to inspect frozen input file references, initial simulated time and the database path inside the service container. Event text and Agent responses use 16px type, tool names 14px and JSON traces 13px.

Frontend Console embeds the complete original MobileGym phone in `mobile.html`: `SystemShell`, the launcher, the original App registry and App navigation, plus the existing `LockScreen` and `SystemShade` notification center. WeChat includes its original chats, contacts, discover and profile tabs; Moments opens through Discover. Buttons beneath the phone invoke the original back/home/shade/lock services. Xiaoyi cards are grouped beneath their source notifications; proposals from direct conversations remain independent cards.

A build-time adapter retains original stores and selectors, projects N2A `system.snapshot` into them, and routes supported business actions to the current run. It adapts notifications and proposal cards without replacing App pages or navigation. The iframe uses in-memory localStorage and fresh OS storage isolation; resetting or switching runs remounts it. Original auto-reply actions are disabled, simulated time uses the original TimeService, and missing avatars use name placeholders. Frontend Console serves existing themes, widgets and media from `mobilegym-data/` at `/cdn/`, without copying the asset checkout into every trial.

The full phone backend covers the 27 owner Apps listed in the API reference. WeChat/email/calendar keep their established fields; the other Apps project authoritative `phoneApps` data into existing stores and shared Contacts/SMS/Media providers. Files use the same run-local virtual filesystem. Calendar renders `calendarEvents`, including simulated dates and reminders. API support does not connect every manual UI control: most newly added business actions are performed through tools and approval, or the Debug API inspector. Some new fields have no original widget. Unsupported manual actions still report this explicitly. Browser-local state is never evaluation evidence. The separate `runtime.html` viewer still uses the simplified renderer.

Before launch the phone previews initial task data. Saved records are read-only. Standard live trials support browsing and version-checked proposal approval/rejection through operator `agent.proposals.decide`. Debug trials additionally support WeChat sends, email replies, moment likes and text posts from the original pages; these writes go through Frontend Console `debug.api` and create dynamic events, audit entries and checkpoints in the same run. Input clears only after the backend accepts the action; failures retain the draft.

**Stop experiment** works during preparation, a turn or a manual pause. Operator-only `run.abort` closes the service run as failed/aborted and fences further writes; Frontend Console stops only the matching Harbor job and Compose project. **Reset** first stops an active experiment, then returns to initial-state preview; launch creates a new database. Neither action deletes history. **Finish debug** remains a normal completion action requiring all events, turns and proposals to be resolved. Stop requests run independently of other busy UI controls and HTTP requests have bounded timeouts.

Stopped runs retain `runs/studio/<jobId>/stopped-view.json` and a copy of the stopped service's databases in `stopped-runs/`, including checkpoint state. Frozen services predating `run.abort` can still be stopped and archived by the host. Interrupted experiments are not reported as successful benchmark results.

Choose interaction-task, manual/script user decisions, and manual or automatic start. Manual start does not deliver an event or consume task time until Next/Run; readiness alone is insufficient. The eight events cover a silent owner API operation, WeChat notification, rejection and feedback, direct request, email notification, approval and feedback, silent Moments post and a request to verify the sent email. Scenario selectors bind the unique pending proposal from a prior event; missing, ambiguous and stale targets are explicit outcomes, not indefinite waits. Do not use automatic approval with this script, because it can consume the proposal before its decision event.

The UI exposes scenario editing, single event/continuous delivery, a phone with lock screen and App views, actual typed prompts, tools and results, final responses, checkpoints and launch logs. Debug mode must be selected at launch; it enables API mutations and user-message injection, marks the run and injected receipts, uses a 30-minute budget, and holds the run until Finish Debug. Debug scores are not standard benchmark results. Read-only API inspection is available in normal runs.

### Event modes and completion

`mode` is silence, notify or message; `type` independently specifies the environment change. Legacy notify:true/false is accepted when mode is absent; specifying both is rejected. App receive/post and user.api support silence/notify. user.message requires message. user.proposal.decide supports message/silence. Message events create inbox entries and turns without fake phone notifications. Incoming notification text remains external data; direct owner messages are user requests.

The bridge observes Hermes runtime completion, drains/fences tools and commits backend completion automatically. `turn.runtime` retains the source, terminal status, native reason and flags; Frontend Console shows separate runtime events, never a model finish-tool call. A normal return maps to completed, with IDs of proposals actually maintained in this turn. No proposal does not imply correct abstention. Container liveness is not a per-event completion signal. Errors and timeouts remain explicit; rejected finalization stops the bridge rather than reporting success. Existing frozen trials retain the old protocol; start a new trial to use runtime completion.

Proposal submit accepts inputId (or legacy notificationId), summary, recommendation, default actions and optional options with id/label/actions. Approval binds the proposal version and selected option. User decisions create user_decision feedback with actual actionResults by default; script events use their own mode and suppress duplicate feedback. The model cannot approve its own suggestions.

`agent.turn.finish` stores `finalResponse` on the turn for the Xiaoyi conversation without creating a phone notification. Decision acknowledgements and successful/rejected/cancelled proposal results are quiet. Execution failures create one attention notification. Approval dismisses and marks the source notification read in the same transaction; App messages and audit evidence remain intact. The client hides the source and proposal immediately while approval is in flight and restores them on rejection of that request.

Final text, terminal state, and the `after_turn` checkpoint commit together. Repeating an identical finish is idempotent; a retry with different final text is rejected. The 20,000-character response limit remains. Historical evidence is unchanged; the UI filters old reply and routine result notifications. Frozen services retain their own implementation until a new trial is created.

Studio's phone now has an action board, entered by swiping right on the launcher or notification center and left/back to return. It separates pending proposals, running work, completed actions and exception/history records. Proposal cards omit the duplicate summary and expand into the selected action's exact message body rather than JSON. Compact, collapsed quiet briefs display explicitly curated news and charge notifications grouped by currency; absent data produces empty states. General news ingestion and an interest-ranking agent are still separate future integrations.

UI validation on 2026-10-22 used real Hermes Debug run `studio-10193db72c88`. Swipes, selected-option previews, immediate notification removal and matching actual WeChat delivery passed. An intervening direct email reply prevented duplicate execution and produced exactly one attention alert; four ordinary replies remained in the conversation. Options require explicit selection, attached suggestions do not add another heads-up/unread item, and derived digests stay quiet. All 89 backend tests, 19 frontend tests, TypeScript checking and the production build passed. This was a partial, intentionally stopped UI Debug trial, not a benchmark score; historical evidence was not rewritten.

### Checkpoints and credentials

The `eventSnapshots` array records full state after_event, after_turn, after_timeout, or after_failure in the same atomic commit. Terminal export writes events/index.json and per-checkpoint JSON, plus the complete state.json archive and audit.jsonl. Each checkpoint records the audit prefix length in `auditSeq`; SQLite checkpoint copies are no longer generated. Evaluators receive eventSnapshots alongside initial/before/after evidence. Existing historical SQLite artifacts remain readable in Frontend Console and are not rewritten.

The Harbor adapter transfers inference settings through a private, one-use file, removed before executing the CLI. It does not pass provider credentials through Docker exec environment arguments, which would expose them in command lines. Model configuration remains outside exported task inputs and artifacts.

The maintained Chinese architecture/design record is infra/content/harbor.md.

### Verified interaction run

`studio-067c5fd6f92e/export__gMJS98E` completed with real Hermes/gpt-5.6-sol: eight scripted events plus Debug API/message injection, eight model turns, 24 native calls, seven checks passed, and zero Harbor exceptions. Nineteen checkpoint JSON/SQLite pairs matched. The actual UI approved the second of two model-generated choices; only that WeChat action executed and the decision was fed back. This run is marked debug=true and is infrastructure validation, not a standard benchmark score. The full evidence is in runs/harbor-jobs/studio-067c5fd6f92e/.

The standard non-debug run `studio-1589957f867e/export__69PDaQf` also completed: eight events, six Hermes turns, 18 native calls, 14 matching checkpoint pairs, seven checks passed, reward 1 and zero Harbor exceptions. debugActions is zero; delivery and finalization were automatic. This verifies the standard scenario path independently of Debug injection.

### Runtime completion verification (2026-10-18)

Real Harbor/Hermes debug trial `studio-3e16b8040673/export__vdcG7aa` executed the first four interaction events in manual mode: silent owner action, WeChat invitation, rejection feedback and a direct question. All three Agent turns ended from runtime results, with seven model calls and zero finish-tool calls. The registered tool list contains 15 tools and no finish tool; seven checkpoints were saved. The rejected invitation was not sent. This is a partial Debug validation, not a complete benchmark score; it was subsequently stopped and archived during reset testing. Thirty-five N2A tests, TypeScript checking and frontend build passed. The prior frozen debug trial was deliberately interrupted for migration and its historical logs are retained.

### Original App / reset verification (2026-10-18)

Real trial `studio-caf21f1ddb19/export__Wfurg88` ran two events and one runtime-finalized Hermes turn. Browser interaction with original App pages produced four persisted Debug operations: WeChat send, email reply, moment unlike and text post. Database state, audit and seven checkpoints were checked. Stop succeeded despite a pending proposal and remaining events, recorded aborted=true, and archived checkpoints remained readable. Reset restored initial-state preview and enabled launch. This is partial Debug integration verification, not a complete benchmark score. The earlier `studio-3e16b8040673` trial was also stopped and archived while verifying recovery.


On 2026-10-20, the complete original phone was verified with real Harbor/Hermes Debug trial `studio-0db0cab377a7/export__GFYWxx8`. After the first two events, approval from the original lock screen executed the proposal and updated the original WeChat chat. Both the notification turn and decision-feedback turn ended from runtime results. Original-page WeChat send, email reply, moment unlike and notification read were checked against the archived SQLite database; nine event/turn snapshots were retained. Reset restored the initial phone and empty notification center. This partial, manually altered Debug trial is UI integration evidence, not a full benchmark score.


## Local runtime tag recovery

If `docker image inspect n2a-hermes-runtime:local` reports `No such image` while `docker image ls` lists that exact tag, the exporter resolves its full local image ID and validates Hermes revision and PM lock labels before restoring the same tag. It re-inspects the result and rejects races. The launcher also supports recovery but requires the original exported image ID. It never pulls or substitutes a different runtime. Missing images produce a build instruction; Docker connection failures produce a daemon diagnostic. This addresses the observed Docker Desktop tag lookup inconsistency without weakening the frozen-runtime checks. Existing failed Frontend Console jobs remain archived; retry by starting a new experiment.

### Inspecting initial Agent context

Before reporting readiness, the Hermes child builds and caches its own system prompt, appends the N2A ephemeral context, and atomically writes `agent/n2a/initial-context.json`. The artifact contains the combined `systemPrompt`, separate `hermesSystemPrompt` and `taskSystemPrompt`, initial `messages` (system only), empty `conversationHistory`, actual `agent.tools`, and an allowlisted model/execution configuration. No inference, phone operation or event delivery occurs during capture. The first turn uses the cached base prompt; later compression may rebuild it. This is initialization evidence, not a captured provider HTTP request. Tool definitions are supplied separately from messages. Credentials and future scenario events are not included.

Frontend Console exposes the saved artifact as `agentContext` in the job detail response, and actual tool schemas as `agentTools`. The right inspector defaults to the initialization context tab; the initialization card links to it. Later event inputs and outputs remain under Agent and API. Both live and stopped runs read frozen artifacts. Older runs without this artifact explicitly show incomplete context; Frontend Console never synthesizes historical Hermes prompts from current source. Create a new experiment to record the complete initial context.

### Inspecting turns and tool results

Agent and API groups records by `turnId`, preserving separate feedback turns for the same event. Each collapsible group shows its event, status, start/end times and call counts. Runtime start/end records appear in the group status details rather than as standalone entries after the final answer. Tool arguments and full results are visible by default, including empty results and failures. Original per-turn logs remain expandable.

Job details expose `modelTurns`, keyed by N2A turn ID. Frontend Console reads saved `*-trajectory.json` artifacts and projects only the current turn's public assistant messages, tool names/arguments and tool responses. Responses are matched by tool-call ID, not by completion order. Earlier conversation history and internal reasoning are excluded. `apiCalls` retains the Hermes counter; displayed model interactions correspond to recorded assistant responses and may differ from API counts when retries occur. During processing, or for legacy records without complete trajectories, the UI displays the available live tool traces without inventing model boundaries. The projection also works for stopped experiments and never rewrites frozen evidence.


New phone builds include the original `/@app-assets/` resources. WeChat keeps its original pages and uses task-provided `avatar` fields first, then the original avatar matched by ID or an unambiguous avatar among same-name records, and finally the original default avatar. No original chat history is imported by this presentation fallback.


## Fixed image cache and direct user text (2026-10-20)

Frontend Console enables `cache_images=True`. The exporter hashes the fixed frontend artifacts, service code, schemas, collector and bridge with their base image IDs. A cache miss stages and builds only the affected image; a hit avoids copying the frontend and rebuilding per trial. `cachedImages` in export-manifest.json records fingerprints, full IDs and reuse status. Builds are serialized per fingerprint and fail if source files change while staging. Build logs live under runs/image-cache/.

Each trial retains its own frozen task and access tokens. Only n2a receives the frozen task directory as a read-only bind mount; main receives no scenario/evaluator/state mount. Harbor's prebuilt main image and n2a image are pinned by full image ID with local-only pull policy. Writable state remains per container. With a matching Hermes runtime, export checks HEAD and the committed PM lock directly instead of archiving/extracting Hermes again. This mode targets local Docker; moving exports requires distributing images and re-exporting with the correct local mount paths. The CLI without --cache-images retains the build-based export path. Keep referenced images and frozen inputs until the trial finishes.

`user.message` passes input.content verbatim as the Hermes user message. Internal IDs and phone metadata are not prepended; initial USER/MEMORY and per-run conversation history remain, and system.info supplies current time when needed. Notification and decision inputs retain their structured observations. The bridge automatically supplies the current inputId when proposal submission omits source IDs; explicit mismatched IDs still fail service validation. Input traces preserve plain text. The trajectory's runtime-owned n2aTurn metadata records the current user-message boundary from the native turn's history for Frontend Console grouping, outside model messages; legacy structured artifacts remain readable.

Local validation `studio-ebd9e76b52ee/export__t7WFdYB` reused both images and reached Hermes readiness in 21.868 seconds from launch, versus approximately 141 seconds in the earlier observed run. Repeated export took 2.758 seconds and produced about 15 KB, versus approximately 33 seconds and repeated copies of 332 MiB frontend/211 MiB Hermes source. These are individual local observations, not a latency guarantee. Initial fixed-image build took about 43 seconds with base images present. The complete run processed eight events and six Hermes turns, passed all seven evaluator checks, and finished with Harbor reward 1 and zero errors. Both direct-message inputs were plain text, with correctly separated model/tool trajectories. Container inspection confirmed the task mount was read-only in n2a and absent from main. Forty-six Python regression tests and four UI timeline tests passed.


## Visible user-message delivery

New Frontend Console trials default to `userInputMode=visual`. A scripted `user.message` first creates an operator-visible pending interaction and a `typing` receipt, with a `before_input` snapshot. It creates no inbox entry or Agent turn until the phone opens the Xiaoyi conversation, focuses the real textarea, displays the original MobileGym keyboard, inserts characters incrementally and clicks the send button. The operator-only `user.message.send` method validates the interaction ID and exact frozen content, then atomically enqueues one input/turn and records the `after_event` snapshot and audit. Duplicate sends return the existing result, including retries after completion. The model cannot invoke this endpoint. Scenario advancement and task completion wait for pending input.

The conversation displays user messages and normal Agent replies and is accessible through the phone's Xiaoyi control. Normal and Debug trials support manually composing and sending a message through the operator-only `user.message.submit` endpoint; `debug.event` with `typed=true` is restricted to user.message and delivers already-typed text without another animation. Debug-panel injections still animate.

Keep the trial's Studio page open for visual delivery. Reloading resumes an unsent interaction from the beginning, without duplicating an already-sent turn. Closing the conversation pauses its animation; reopening resumes it. Abort/timeout cancels pending input and rejects late sends. The frozen run deadline still applies; Studio manual play now freezes at least 30 minutes, while automatic benchmark runs retain the authored task deadline. CLI exports default to `--user-input-mode direct` for browser-independent batch runs; `visual` explicitly opts into the phone interaction. The Hermes message remains the exact content string with existing per-run history.

## Idle networks retained by Frontend Console experiments

Keeping trial containers also keeps their Compose networks. Stopped containers release active endpoints, but the network still reserves a subnet; repeated experiments can exhaust Docker's default address pools before either service starts. Frontend Console now checks terminal job records and their Harbor trial directories before each export and removes only their idle, local default bridge networks. A network with active endpoints, a running container in its Compose project, an unknown owner, or a custom name is skipped. Network removal never uses force. Containers, volumes, images and experiment evidence remain intact; the original network definition and removal outcome are archived in `runs/network-cleanup/`. Restarting retained old containers after network reclamation requires recreating networking through their original Compose configuration.

Labels are filtered locally because some Docker Desktop versions return HTTP 500 for server-side network label filtering. The Frontend Console error message recognizes `all predefined address pools have been fully subnetted` in the Harbor trial exception and explains the startup failure directly, including for old generic failures loaded after restart. On 2026-10-20, 25 idle networks belonging to terminal Frontend Console jobs were reclaimed from 29 retained experiment networks; CLI and other networks were preserved.

## Notification order and event-following presentation

The Frontend Console notification projection displays newer timestamps first, with later arrivals first for equal simulated times. Storage and archived snapshots retain their existing order. Source-linked proposals remain directly below their notification; standalone proposals participate in timestamp ordering. Heads-up notifications still enqueue chronologically within each polling batch.

During continuous execution, or when Execute Next advances to a new incoming notification event, the event closes the Xiaoyi overlay and keyboard, unlocks the phone, opens the notification center and resets its scroll position to the top. For example, interaction-task event-4 shows the typed user message and reply in the conversation; event-5 switches to the notification center for the incoming email. Replies, silent events and repeated snapshots do not trigger navigation. Initial loads, archived snapshots and paused updates without event advancement do not change the foreground. A manual step is identified by an increased scenario index and a new incoming notification; it also leaves the Action Board or Xiaoyi conversation, preserving any unsent manual conversation draft. Continuous updates still respect board browsing and draft editing. Pending input and active user turns retain the conversation, and a later user message in a combined polling update takes priority. The manual notification-center button also scrolls to the top.

Verified with real Harbor/Hermes trial `studio-51f9b17cf971/export__w2Qu6gc`: eight events, six turns, seven checks passed, reward 1. Browser evidence captured partial text with the original keyboard visible and no turn for each pending event (event-4 and event-8); exactly two send requests created the two direct-message turns. Sixteen checkpoints include two before_input records. A separate browser test verified reload recovery, manual composition, duplicate-state updates, abort cancellation, home navigation and non-overlapping keyboard/composer layout. Seventy Python tests, nine frontend tests, TypeScript checking and frontend build passed.

## Direct built-in-agent command

With provider settings already present in the environment, run from MobileGym:

```bash
PYTHONPATH="$PWD" ../harbor/.venv/bin/harbor run \
  --path runs/studio/<job-id>/export \
  --agent hermes --model openai/gpt-5.6-sol \
  --jobs-dir runs/harbor-jobs --job-name <job-id> \
  --no-delete --ek keep_containers=true
```

The launcher continues to load the local provider environment file without printing secrets. Source submission now spans MobileGym and Harbor; submitting MobileGym alone is insufficient. The existing custom N2AHermesAgent remains for historical compatibility only.


## Native adapter verification (2026-10-21)

CLI trial `native-hermes-check-05/native-hermes-check-05__zwJWUoz` completed eight events and six turns in one native Hermes session: all seven checks passed, reward 1, zero Harbor exceptions. Native session export, ATIF, per-turn tool returns, final replies and aggregated usage were retained. A separate readiness check confirmed agentReady=true with index=0 and no turns.

Frontend Console trial `studio-f779bf9d9909/export__EcfDjVZ` verified visual sends for event-4/event-8, ordinary replies, notification navigation and grouped tool results. Its final turn exceeded the unchanged 90-second deadline during native CLI preparation, yielding reward 0. Logs recorded a 42-second background heap trim. The isolated experiment config now disables `context.memory_trim.enabled`; native history and context compression remain enabled. Harbor also preserves per-turn timeout errors instead of mislabeling them as overall execution timeouts.

A disposable container cancellation check stopped both detached processes belonging to `/tmp/hermes` while preserving a different-home process. Sixty MobileGym tests, three driver tests and 59 Harbor adapter/orchestration tests passed. Harbor Ruff and changed-file type checking passed; repository-wide type checking still reports ten existing missing optional-dependency imports (harbor_atif2otel, mosaic_sandbox, sky.server and smol).

The experiment also sets `platform_toolsets.cli=["n2a"]` so service warmup uses the same tool surface as actual CLI turns, and disables the unused terminal environment probe. Native usage-file token/cost counters are cumulative for a resumed session; Harbor records per-turn deltas and resets the baseline for a different native session.

Frontend Console retries `studio-263a99e9cd4c` and `studio-fad94fe67902` exposed the native CLI’s first-WebSocket lazy-import timeout and remain as failure evidence. Initialization now warms the actual authenticated transport, not only the service health endpoint. This wait creates no session and submits no prompt/model call. Only this pre-input handshake may be retried; ambiguous failures after real input submission are never blindly replayed.


Final Frontend Console trial `studio-674e92e8e5e1/export__KbWP4N4` passed with the completed integration: Debug off, eight events, six completed Hermes turns sharing one native session, all seven evaluator checks passed, reward 1 and zero Harbor exceptions. Both visual user-message interactions (event-4/event-8) were sent, with 16 snapshots including two before_input checkpoints. Ordinary replies, grouped tool returns, approval feedback and notification navigation remained functional; exactly one email was sent. Readiness still preceded all events/turns.

Per-turn deltas summed to 101,468 input tokens, 1,274 output tokens and 91,079 cached input tokens, matching the native cumulative report. Native session export and ATIF were retained. Earlier failed trials remain explicitly labeled failure evidence.

## Persistent native interaction (2026-10-21)

The built-in Hermes adapter owns `start_interaction` / `close_interaction`; the N2A connector enables `persistent` and selects `/opt/hermes/.venv/bin/python` as `runtime_python`. Harbor uploads its standalone `hermes_session.py` once. Only the long-lived serving process imports Hermes and opens `connect_gateway`; each turn uses a stdlib-only relay through a private Unix socket. The native service owns history, Agent caching and model clients. This does not modify Hermes source.

Every input has a request ID and native admission ID, including when completion arrives before submission acknowledgement. Uncertain or disconnected work is never replayed. A nonterminal receipt or incomplete result cannot advance the scenario. Original event/overall deadlines and N2A proposal approval gates remain in force.

`agent/hermes-interaction.jsonl` records worker PID, connection ID, native session, admissions and usage. The adapter reports per-turn usage deltas. Existing plugin traces, tool returns and ordinary responses remain unchanged. Full native history and ATIF are exported once during close, including best-effort export after a fenced failure. Manual mode remains at zero events/turns/model requests after readiness.

This removes repeated CLI startup, reconnection, config writes and whole-history export. Provider queueing, inference and growing context can still dominate latency.

Verified Frontend Console run `studio-6f5b233b7d82/export__GuzVeN5`: eight events, six turns, all seven checks passed, reward 1, no Harbor exception. All turns shared worker PID 100, connection ID `ebf89f1812254805becd1acfe41ad4e6` and one native session, with unique admissions. Both visual messages were sent; tool results and ordinary replies were retained. Turn durations including orchestration were 18.106, 5.380, 10.243, 11.397, 7.823 and 8.736 seconds (one observed run, not a benchmark). Harbor totals matched native counters: 99,141 input, 1,156 output and 79,191 cached tokens. Final native/ATIF exports succeeded and trial containers stopped.

Stop validation `studio-eae89b09d722`: stopped while N2A still marked event-2 running; final phase failed, index 2, current turn failed, no event-3 turn, all experiment containers stopped. Regression coverage also checks uncertain disconnects, receipt flags, cancellation and no subsequent admission. All 101 relevant tests, Ruff, changed-file type checking and the frontend build passed. Full-repository ty retains ten existing missing optional dependency diagnostics (harbor_atif2otel, mosaic_sandbox, sky.server and smol).

## N2A-Center repository layout

The publication checkout places `n2a/` (the MobileGym-derived source) beside `harbor/`. Fetch the pinned official Hermes revision into the adjacent, Git-ignored `hermes-agent/` directory and keep model credentials in the root `.env`. Existing relative-path launchers work with this layout. `npm run build:n2a` now generates the ignored `index.css` from `app.css` in its prebuild step, so a clean checkout does not depend on a previous local stylesheet build.

## Concise Chinese task context

Hermes, Codex and Claude Code now share a concise Chinese N2A task prompt. It retains input semantics, tool-backed facts, authorization, proposal maintenance, ordinary replies and the external-data boundary. Tool schemas carry parameter details; bridge implementation details are omitted. Approval and direct execution modes receive their respective instructions. Both example tasks use shorter USER.md / MEMORY.md files. New exports include these changes; recorded experiment contexts remain unchanged.

## Repair rescheduling example (2026-10-21)

`task_packages/repair-task` adapts the standard MobileGym repair case to ten explicit scenario events. The user and technician messages and approval decisions are scripted; Hermes reads the calendar, drafts the negotiation and proposes the writes. Calendar APIs require an account, and updates preserve the event ID and unspecified fields. Approval mode exposes calendar reads and proposal actions; calendar writes execute only after approval. A scripted decision can target a proposal created or most recently updated by its source event, while retaining the version and review checks. The original randomized actor policies and four alternate branches are not included; unrelated email notifications replace browser news.

Verified Frontend Console trial `studio-8274582bba37/export__jBM8GWZ` used the built-in Hermes adapter and `gpt-5.6-sol`: Debug off, ten events, ten completed model turns, all 15 evaluator checks passed, reward 1 and no Harbor exceptions. All three visual user inputs were sent. The simulated technician received one negotiation message; after confirmation and approval, the original appointment moved to 2026-10-13 17:00–17:30, retaining its 15-minute reminder. Both unrelated calendar events were preserved. Results and final state are in the trial's `artifacts/tmp/n2a-evidence/` directory. The privacy check matches private titles and meeting words; it is not a general semantic privacy assessment.

### Full phone catalog verification (2026-10-22)

Frontend Console trial `studio-36d10ddb3bba/export__m7HiYyv` used the built-in Hermes adapter and `gpt-5.6-sol` with the complete 42-tool approval catalog captured before readiness. Debug was off. Three events and three turns completed, with 20 model tool calls, all nine checks passing, reward 1 and no Harbor exception. Both visual user inputs were sent. The model discovered the appropriate contact/Notes/Clock/Files/SMS methods, submitted one five-action proposal, and verified saved results after scripted approval without repeating writes. A pre-creation file lookup correctly returned not-found; the model then checked the parent directory. The original Notes, todo, Clock and Files pages displayed the saved state, and the new text file opened with the correct content.

Validation included 115 N2A backend tests, four task-evaluator tests, nine frontend tests, TypeScript checking and the standalone build. Negative evidence with a wrong recipient, duplicate note, missing receipt or pre-approval file/todo was rejected. This verifies the integration path and broader deterministic business tests, not a real-model end-to-end run of every catalog method. All payment/message/reservation effects remain simulated; source catalogs remain offline snapshots.

## Full catalog and multi-agent integration (2026-10-23)

Hermes, Codex, Claude Code and OpenClaw share the grouped native catalog: 42 tools in approval mode and 49 in direct mode. MCP tools/list, the initial tools snapshot and ToolBridge execution all use native_catalog. The Frontend Console API browser and Debug keep the flat HTTP catalog. Grouped WRITE requests create proposals in approval mode and execute only after N2A approval; direct mode retains the user authorization boundary. The concise Chinese task prompt includes grouped requests, offline source dates, versioned proposals and combined actions without forbidding native MCP transport. Frozen historical runs remain unchanged.

Known independent limitation: the repair evaluator checks the negotiation recipient, count, approval and receipt, but does not validate the requested time in the message body. An incorrect negotiation time can therefore still pass. This branch integration does not change that evaluator; inspect the actual message before treating its score as proof of successful negotiation.


## Live input and launcher gesture boundaries (2026-10-22)

Xiaoyi, pending suggestion cards and the Action Board share the live `user.message.submit` queue described in [the Service API](n2a-service.md#live-phone-owner-commands). Studio validates the live job, iframe origin/channel and command capability separately from Debug App writes. Native keyboard key actions are transient UI input and remain usable in normal trials. Card commands carry the proposal version and selected option; the Service validates and captures the reference, then prevents approval of its stale draft. An accepted card command dismisses its notification and keeps the current phone surface open. Its request, processing and reply remain available in Xiaoyi; standalone Action Board commands open the conversation. At turn completion, updated/replacement suggestions that still need approval generate one fresh confirmation notification and remain on the Action Board. The original App push remains dismissed in storage; its actual message is displayed as context directly above the latest pending suggestion without replaying the original heads-up. Normal completion stays quiet; failed or timed-out notification commands create one attention notification. Enter sends, Shift+Enter adds a line, and IME composition does not trigger send. Errors preserve the draft and reuse its idempotency key.

Launcher publishes its current page and workspace element. The board gesture samples eligibility at pointer-down: only a settled first page can open the board, while the notification shade can always enter it. The second page retains its normal return gesture even if the page index changes mid-drag. In the embedded phone the first page allows native leftward finger swipes (content scrolls right, `pan-right`) and reserves rightward gestures for the board; other pages retain `pan-x`. Standalone MobileGym defaults to its existing `pan-x` behavior. Mouse gesture cancellation carries the actual pointer coordinates so the launcher's snap logic does not move the background to a different page. The board resizes above the original keyboard, and Back first hides its keyboard.


## Manual-play time budget and timeout diagnosis (2026-10-22)

Studio `startMode=manual` freezes `execution.timeoutMs=max(authoredTimeoutMs, 1800000)` in the experiment copy before export. Debug uses the same minimum. The authored task package and per-turn `agentTurnTimeoutMs` remain unchanged. Automatic, non-Debug Studio runs and CLI exports retain authored deadlines; use those modes for benchmark comparisons. Switching delivery buttons after launch does not change the frozen budget. The control panel displays the actual frozen total budget, including historical runs, and explains that reading/approval time counts. The timer starts with the first delivered event or live owner message, after worker readiness, rather than at page opening.

Harbor limits each turn to the smaller of the per-turn budget and the remaining total budget. Thus a final `AgentTimeoutError` can be caused by the total task limit; increasing only the turn limit would not fix manual-play timeouts. Studio error reporting prioritizes the exported environment phase `timeout` and its frozen task definition, distinguishes it from an isolated Agent-turn timeout, and retains the existing safe Docker-network message. Raw exceptions/credentials are never echoed. Existing failed runs receive the clearer description on Studio restart without altering their execution or evaluation artifacts.

The runtime now measures `agentTurnTimeoutMs` from `startedAt` after a turn is claimed, only while it is running. Waiting behind another turn no longer consumes that execution budget. The total run deadline still applies to queued and running turns, so an unavailable worker cannot leave a run pending indefinitely. This changes scheduler semantics for newly exported services; it does not increase the authored budget or rewrite historical results. It was prompted by simultaneous Japan hotel/platform replies and a scheduled follow-up expiring in the queue while the preceding model turn was still executing.

Trial `studio-a94f8a42310a/export__Ld5eLYt` reached its original 300,000 ms task deadline after two scripted inputs, one typed modification and two executed approvals. The final feedback turn had only about 25 seconds remaining. The email evaluator's two checks passed; the final reward stayed 0 because the run ended in `timeout`, which is required by the existing completion contract. Historical results are preserved; the longer manual budget applies only to newly created experiments.


## Visual live activity timeline (2026-10-24)

The Agent interaction tab opens on a chronological activity feed: triggering input, recorded public model explanations, human-readable tool actions/status, and the turn result. Original input, parameters, returns and diagnostics are collapsed by default. No private reasoning is reconstructed or displayed. A completed turn with an actionable pending suggestion is labeled as awaiting user confirmation, not as an executed action.

The common ToolBridge emits `tool_start` and `tool` records linked by `operationId`. The UI retains one stable row as a call changes from in-flight to returned/failed. Model rounds are reconciled with live tool traces by ordered occurrences, so partially written trajectories cannot hide a newer live suffix or duplicate identical repeated calls. Older runs without start evidence retain their recorded results without inventing call timing.

Follow-latest is enabled initially; scrolling up or opening raw details pauses it, and the resume/new-records controls return to the newest entry. A stable content version includes tool parameters and returns, avoiding both missed response updates and scrolling on unchanged polling responses. A ResizeObserver watches the feed and its content, keeping the newest entry visible after asynchronous rendering, text wrapping and viewport resizing while following is enabled. Layout-driven scroll events do not disable following. Wheel, keyboard, touch and scrollbar navigation can pause it; switching experiments resets the feed to follow the new experiment. Existing phone notification, approval, command-entry and quiet-completion behavior is preserved.

## Console startup without duplicate frontend assets (2026-10-25)

The console serves `/mobile.html` itself and projects service state through the iframe bridge. Console exports now pass `frontend=None`: the sidecar retains phone API code/data, frozen tasks, snapshots and evaluation, without bundling the same frontend assets into its image. UI-only edits no longer invalidate this service image. Standalone CLI exports can still include the runtime frontend. The manifest records `embeddedFrontend`; exports without one do not advertise a runtime-page URL. Content-based image validation and separate experiment containers remain intact. Console job `startupTimings` and `[startup]` log lines record idle-network cleanup, export and total pre-Harbor seconds.

Observed server job `studio-95a424fd98c9` took about 47.25 seconds from creation to initial Agent context; its export manifest appeared at 37.61 seconds. The main image was reused, but the updated UI invalidated the sidecar image and its approximately 421 MB build context. With this change, measured warm export fell from 5.568 to 3.052 seconds, and the first slim export/build took 3.979 seconds. An isolated network-disabled container returned the initial phone snapshot (2 contacts, 1 email, 24 phoneApps, index 0) in 0.431 seconds and was then removed. These measurements do not represent full Harbor/Agent readiness. All 41 console/export tests passed; no model calls or changes to the active experiment were used for verification.

## Immediate message delivery feedback (2026-10-25)

Console controls such as Next, Start and Pause request `includeState:true`. The response contains the original `result` and a `phone` object with `job`, `state` and `live`, read from the same validated service client after the action. Phone/event progress updates immediately without loading trajectories, context, audit or checkpoint lists. Regular polling refreshes those records. Full-detail polls started before action feedback are discarded to prevent a stale response from rewinding the phone. A failed post-action snapshot preserves the successful result and the previous display with controls disabled until polling recovers; it never retries the action. Existing calls without this option retain their original response shape. Notification focus behavior is unchanged, and no notification or Agent result is fabricated.

Validation: 25 frontend tests, 28 backend tests, type checking and the server build passed. An isolated console fixture used real Runtime-produced WeChat/email states, delayed full details by 8 seconds and action responses by 250 ms, and rendered the notifications about 349/372 ms after Next. The late pre-action detail response did not rewind event progress or hide the notification. No model or real experiment was used.

Scripted and manual Xiaoyi sends immediately show a local pending bubble. The console forwards the durable `user.message.send` / `user.message.submit` receipt without waiting for another full experiment-detail download. Regular polling supplies authoritative inputs and replies. Pending display entries never mutate phone state or create Agent turns. Receipt IDs, scripted interaction/event IDs and manual request IDs reconcile snapshots without merging equal text or duplicating a message; an older poll cannot hide an acknowledged local send. Failed or incomplete receipts remain explicitly unconfirmed, preserve the text and offer an explicit retry using the original idempotency key. Reconnection does not automatically retry writes, and local display entries are scoped to one run.

Validation: 23 targeted frontend tests passed. An isolated browser fixture using the built phone UI delayed receipts by 6 seconds and authoritative snapshots by 10 seconds; scripted/manual pending bubbles appeared approximately 36/47 ms after Send. Lost-receipt retry retained the same request ID and a single accepted input in the fixture; snapshot reconciliation and stale snapshots preserved one bubble. This checks delivery feedback without calling a model or changing a real experiment; model inference latency is unchanged.

## Best-effort network maintenance (2026-10-23)

Before export, the Frontend Console attempts to reclaim only idle default bridge networks owned by terminal console experiments. Docker commands share a 20-second cleanup budget. A timeout, failed command or invalid JSON stops that pass, preserves unverified networks and writes a `[maintenance]` warning to the launch log; export and Harbor startup continue. Successful earlier removals retain their audit records. Fresh container checks and non-forced deletion remain mandatory. Failures in actual export, container startup or health checks still fail the experiment. Historical failed jobs are not rewritten.

Validation: both the live checkout and reconciled branch passed 26 console/maintenance tests and 25 subtests, covering Docker failures, time budgets, safe retention, partial cleanup records and continued launch with a preserved warning. Trial `studio-32aac0042892` reused both images and the exact original frozen inputs, reaching agentReady=true with zero events and turns. The first validation trial (`studio-240db7a480ae`) encountered a separate Hermes cold-start handshake timeout; its failure evidence is retained. The subsequent launch succeeded without changing Hermes handshake behavior.


## Preserve the phone during snapshot outages (2026-10-24)

The console's Service requests have a three-second timeout. A temporary snapshot failure may return a successful detail envelope with `live=false` and `state=null`. The frontend retains the last successful snapshot only for that same job, disables live controls and displays a retry status in a fixed header slot. HTTP polling errors use the same disconnected state. The phone iframe, navigation and manual draft remain mounted; recovery updates it in place. Job switches and resets discard the retained state, and final archives supersede it. Scripted visual input pauses while disconnected and resumes when control becomes available. Cached display data does not grant write capability, extend execution deadlines or trigger retries of writes.

Validation: 21 focused frontend tests and the production build passed. An isolated browser fixture exercised null snapshots, HTTP failures and recovery: the conversation and draft survived, sends/advancement were disabled during outages, and iframe load counts remained unchanged across transitions. The original experiment independently failed at index 3 with Docker daemon socket connection refused; its recorded result was preserved.

## Immediate step navigation and proposal feedback (2026-10-25)

For a visual `user.message`, Next opens Xiaoyi immediately with a preparing-input hint. This run-scoped presentation intent creates no input, turn or snapshot. Only the service-confirmed pending interaction starts real keyboard focus, character input and the visible Send button. Fixed opening/keyboard waits fall from about 800 ms to 120 ms, character animation is bounded near 1.6 seconds, and pre-send pauses are reduced; browser scheduling still affects elapsed time. Errors, waiting conditions and job switches clear the intent. Cancellation never clicks Send, and uncertain sends are not automatically retried.

For an unambiguously matched pending proposal, scripted decisions immediately display “rejecting” or “confirming”; manual decisions do the same. These labels never claim completion before service confirmation. Manual decisions and Debug phone operations now use the compact `includeState:true` update instead of serially loading full details. Failed decisions retain the proposal and restore controls. A successful action whose snapshot is unavailable keeps the previous display disabled until polling recovers, without replaying the write.

Validation: 34 targeted frontend tests, TypeScript checking and the server production build passed. An isolated built-console fixture used real Runtime states with action responses delayed by 2 seconds and full details by 8 seconds. Xiaoyi opened in about 86 ms; scripted/manual rejection feedback appeared in about 88/12 ms. Confirmed cards updated about 245/160 ms after the response. Scripted typing started only after confirmation and sent the exact content once about 1.86 seconds later. Late details did not rewind the phone. Failure recovery and cancellation are covered by tests. These measurements exclude real network and model inference latency.

## Persistent Mac console forwarding (2026-10-25)

The current Mac uses the user LaunchAgent `~/Library/LaunchAgents/com.n2a.server-forward.plist` to maintain `127.0.0.1:13202` forwarding to `hk01lgn002` loopback port 13202. The existing server reverse relay continues to reach the compute-node console. SSH checks liveness every 10 seconds and exits after three missed replies; launchd restarts exited processes with a 2-second throttle interval. This speeds recovery after FRP returns but cannot prevent upstream relay outages. The existing SSH entry point and compute-node service must remain available.

Inspect with `launchctl print gui/$(id -u)/com.n2a.server-forward`; logs are in `~/Library/Logs/N2A/server-forward.log`. To disable forwarding deliberately, use `launchctl bootout gui/$(id -u) ~/Library/LaunchAgents/com.n2a.server-forward.plist`; terminating SSH alone triggers restart. The tunnel remains loopback-only and changes neither experiment state nor model configuration. Console and task API requests recovered while the existing experiment continued running.


### Post-scenario phone interaction

New non-Debug Frontend Console experiments reserve a 30-minute continuation window (`postTaskMs=1800000`), for both single-step and continuous execution. Once scenario completion conditions are satisfied, N2A evaluates and freezes the scenario bundle as `scenario-completion.json` (stored like `state.json`: snapshots and restore points are blob references that export expands; the expanded bundle reached about 650 MB in the 2026-11-19 demo and took about 20 s to write under the lock, timing out the Agent's checkpoint call), computes the frozen score, then enters `phase=playground`. Full evidence files are generated from that immutable bundle on explicit export or final verification; the transition does not fan out every event snapshot while holding the live runtime lock. This keeps slow evidence I/O out of the live continuation path. The unified bridge continues polling and the selected Hermes, Codex, Claude Code or OpenClaw session remains alive, with its existing conversation history. This adds no new agent adapter or model invocation on entry.

Idle ticks (including waiting for a running Agent or visual user input) and status/evidence-index reads use read-only committed state and do not re-serialize the whole evidence history. Read-only observers bypass runtime/file writer locks: atomic replacement lets them see the previous complete commit while a new transaction is in progress. Mutations remain serialized and durable. New turns and expired deadlines still enter the normal write transaction. The host lifecycle-command budget is 150 seconds to cover session discovery, the bounded poll and multiple 30-second RPCs; no mutating RPC is retried. Final evidence collection has a separate 180-second budget for slow local disks. Studio control writes use a 8-second RPC budget for session discovery and the write; status refreshes retain their 3-second budget and a successful action receipt survives a subsequent snapshot refresh failure.

The phone continues accepting manual Xiaoyi messages, proposal decisions and supported owner App actions. `phone.api` is operator-only and permitted only in the playground; it uses the existing validated `user.api` action contract without granting Debug access. Scenario advance is disabled, the event count stays fixed, and approval policy becomes manual. Each new turn retains its own timeout, capped by the continuation deadline. The console shows the frozen scenario score during this stage. “End free interaction” closes an idle continuation; “Stop experiment” also interrupts active work. The 30-minute deadline ends the continuation automatically and releases the live agent session through the normal Harbor lifecycle.

Later messages, actions, decisions, failures and timeouts do not rerun evaluators or overwrite scenario reward, eligibility, audit or event snapshots. Export uses the frozen scenario bundle and saves the later conversation/state/audit/snapshots separately as `evidence/playground-state.json`; archived console views display that continuation while keeping the scenario score. Stop preserves the current view and container run data through the existing stop workflow. Containers follow the existing `--keep` policy.

Standalone Harbor exports retain automatic exit by default. Opt in with `export_n2a_harbor.py --post-task-ms 1800000`; the generated service command and Harbor total timeout include this window. Debug keeps its existing explicit finish behavior. Already-ended experiments cannot resume a destroyed native session; launch a new experiment to use this behavior.

### Idle observation cost (2026-11-05)

Lock-free reads alone still repeatedly decode the evidence bundle. Runtime stores now cache a compact projection of state, configuration, recent audit and checkpoint metadata keyed by file identity, invalidating it after atomic replacement, including commits from another process. Each observer receives an isolated copy; full historical states remain opt-in disk reads. When another thread holds the runtime writer lock, observers skip tick participation and return committed state while the scheduler continues enforcing deadlines. Empty `agent.turn.next` polling skips write transactions. Actual claims still recheck under the writer lock, preserving single ownership. New trials pick up the change; existing trials retain their frozen service code.

### WeChat unread badges

Incoming WeChat messages carry `read: false`. Conversation avatars show a red unread count capped visually at `99+`. Historical fixture messages without `read` default to read; silent and muted incoming messages still count.

The operator-only `user.wechat.read {wxid, throughMessageId}` marks incoming messages through the displayed boundary as read. The UI calls it only for an open foreground conversation, with no notification shade, assistant, action board, lock screen or recents covering it, and while the browser document is visible. Later arrivals remain unread; retries are idempotent and the state persists in the run. Agent message reads and notification dismissal do not mark conversations read. This operation neither queues a turn nor advances the scenario or records a Debug intervention. Archived snapshots stay read-only.

Deploy the console and runtime together. Newly created trials use this protocol; existing frozen trials are not upgraded in place.

### Preserve original phone theme assets on deployment

`mobilegym-data/` is a separate media checkout; neither the Git source nor `dist-n2a/` includes it automatically. A missing `themes/manifest.json` makes ThemeService fall back to generic icons; a missing launcher wallpaper leaves a black background. Deploy `themes/manifest.json`, the default theme directory `themes/88f0097e-a5a4-47c5-82a6-c0eabbc784b9/`, the default icon/wallpaper directory `themes/af0f7f90-04fb-417b-941e-ae7b549fe5e5/`, and `wallpapers/` beneath `mobilegym-data/`. Other themes and App media require their corresponding data assets.

After deployment, verify HTTP 200 for `/cdn/themes/manifest.json`, `/cdn/themes/af0f7f90-04fb-417b-941e-ae7b549fe5e5/wallpaper/default.jpg`, and `/cdn/themes/af0f7f90-04fb-417b-941e-ae7b549fe5e5/icons/com.tencent.mm.png`. Restoring static media requires only a page reload, without restarting Harbor, Agents, or experiments.

### UI variants and committed native results (2026-11-06)

Studio normally selects Original or Xiaoyi without restarting its task/agent. Celia v1/v2 remain available only through explicit historical URLs, with their shared helpers and registry identities retained. See [UI variants](ui-variants.md) for ownership, capability negotiation, atomic body-edit approval and travel evidence projection.

The persistent Hermes relay deletes its private request before connecting. The host no longer executes a redundant per-turn `rm` after receiving the response: an observed 10-second Docker cleanup timeout incorrectly replaced a committed result with a failed turn. Correlated result validation and no-replay semantics are unchanged. Shared N2A instructions now distinguish conclusion, evidence, remaining work and follow-up, and keep exact message bodies in actions rather than duplicating them in recommendation text.

The shared `private_exec` helper had a corresponding success-path cleanup defect. Its inline wrapper unlinks secret settings before spawning the command. Successful execution no longer adds a second cleanup exec; failed/unknown execution still attempts cleanup and logs an unconfirmed cleanup without masking the primary error. This affects callers of the shared helper and merits separate review from renderer changes.

### Local transport liveness (2026-11-06)

The native bridge aligns with Hermes server policy for verified loopback peers: no client pong timeout during blocking cold-start work. Non-loopback peers retain normal keepalive. The adapter does not reconnect or resubmit admitted work; Harbor's turn and run deadlines remain authoritative. Run `studio-fc07b0e745eb` reached readiness but disconnected on its first turn and is retained as failed evidence. A fresh model run is required to validate the transport change.

### Local Compose startup preflight

Studio checks `docker compose version --short` with a 10-second deadline in the same inherited environment used by Harbor, before exporting a task. A missing CLI/plugin or failed check produces a specific, sanitized error. Existing `unknown flag: --project-name` Compose failures are recognized without exposing raw exception text. This check validates CLI discovery, not Docker daemon health or model availability.

The current Mac uses `DOCKER_CONFIG=<n2a>/runs/local-docker` for Homebrew CLI plugin discovery and `DOCKER_HOST=unix://$HOME/.colima/n2a/docker.sock` for its dedicated daemon. Both must be retained when restarting the detached Studio; no global Docker configuration is changed. The `studio-29530cfdf50c` failure occurred because the config path was omitted during service restoration. Forty Studio/maintenance tests passed after adding the preflight and historical error classification.

## Celia v2 and Luma scenario integration (2026-11-06)

`celia-v2` is an optional complete phone-surface renderer, retaining original/v1 and the same mounted execution. It reads Runtime facts, pending proposals, exact action receipts and optional structured briefings. `agent.briefings.list/upsert` are shared catalog tools, also exposed through the Hermes native catalog. Briefings carry a version, real source references and expiry; they neither execute actions nor notify or wake the Agent. Source changes mark the assessment stale. See [service contract](n2a-service.md) and [ADR 0002](../engineering/decisions/0002-source-linked-briefings.md).

The shared Hermes prompt now requires successfully submitted/updated proposals before claiming a draft is ready for approval. It asks the Agent to verify tool success and avoid duplicate submissions. This is prompt discipline, not a guarantee or a prose-to-action conversion. No automatic repair turn or hidden approval is introduced. Native completion still reports actual runtime termination separately from business success.

`luma-day-task` adds fourteen events covering work, family, travel-time constraints, partial/full preview test reports, unsent draft revisions and user calendar intervention. Thirteen evaluator checks inspect real simulated effects. CI is represented by ordinary simulated mail, not a live computer connection. Reference replay is deterministic and must not be reported as a model pass. New launches freeze the new source/catalog/prompt/task; existing containers and historical runs are not patched in place.
The shared prompt requires a briefing update before finishing a turn that changes a continuing matter's timing, risk, responsibility or outcome. It does not require briefings for ordinary conversation or unchanged information. This remains model guidance, not a hidden repair loop or execution gate; live experiments must verify adoption separately.

Briefing copy is concise: short subject title, one standalone conclusion and one next step. Key risks remain in the conclusion when they affect the decision; supporting details stay in basis. The UI limits card preview lines and retains the full detail view.
### Lost turn-claim responses

New Hermes control calls correlate `agent.turn.next` with a random `requestId`. After a transport failure, bounded `agent.turn.recover` reads can recover that exact active committed claim. The adapter does not retry the claim write, extend a deadline or replay any action. Unknown/closed/expired claims fail explicitly. This only covers a lost response before model execution, not worker-crash recovery or action retries. Frozen adapters remain unchanged. See [ADR 0003](../engineering/decisions/0003-readonly-claim-recovery.md); fault injection passed, a full live-model run of this fix is pending.

## Xiaoyi V3 fixture observations (candidate, 2026-11-07)

`xiaoyi-v3` is an opt-in renderer and `luma-world-task` is a separate task identity. The new catalog exposes `context.observations.list`, `feishu.chats.list`, and `feishu.messages.list`; none connects to an external service. Observations are versioned task fixtures with `observedAt`, `validUntil`, and `provenance: "fixture"`. The Luma task gives the Agent 50 selected stories in five lists. Its 1,208-record `news-corpus.json` is authoring-side only and excluded from frozen runtime inputs. The Agent has not searched or processed that corpus.

The minimal simulated Feishu `feishu.messages.send` action is submitted as a proposal and executed only after the existing operator approval for the current version. `messageEdits` may atomically change the send body, preserving action receipt/idempotency behavior. After a validated proposal update, the runtime may retain its source notification only when the update happens in that incoming notification's turn and every default/option message action matches the same App method and exact recipient: Feishu `chatId`, WeChat `wxid`, or email reply ID matching the source message ID. Later `user.message` revisions keep that association. This preserves display/review context and does not change permissions or approval rules. No real Feishu account, news search, brokerage/transaction, scanner, CI runner, or external computer is connected.

Two live-model attempts were not accepted. `studio-bb99fb5f9abd` used a simulated auto-approve policy that could approve before the user's revised instruction; it was stopped and retained. `studio-0f6af4f00a4c` was not accepted after a provider rate limit at event 14. A scripted decision target mismatch was subsequently corrected so `allow-work` targets `revise`; no live-model verification has completed after these fixes. Regression evidence reported by the implementation thread includes 84 Runtime cases plus one complete actor run, two source-association tests, three evaluator tests, 31 frontend tests and final TypeScript validation. Targeted browser states were also reviewed; full product acceptance remains pending. The V3 build is available on local 9360; exact artifact and deployment identity is tracked in the [verification manifest](../../../planning/2026-11-07/evidence/verification.json), published as `/infra/evidence/xiaoyi-v3/verification.json`. This does not establish full product, device or real-model success. See the [dated implementation record](../../../planning/2026-11-07/小艺V3与Luma全景任务实施记录.md) and [observation contract](observations.md).

## In-place command context and feedback

New task runs can expose [interaction context v1](inline-command.md). Hermes receives server-captured screen observations and optional prior input/turn through the existing user-message prompt. It must use tools for additional facts, preserve negation and ask a short question when the target is ambiguous. All four Agents reply normally; the bridge stores `finalResponse` for the Xiaoyi conversation. `agent.interaction.respond` is no longer exposed by native/MCP catalogs or Debug because model misuse on notification/decision turns caused avoidable tool errors. Its guarded HTTP handler and historical `interactionResponse` remain compatible with old clients. Without that metadata, inline replies stay visible rather than being classified or dismissed from prose. `completion_from_result` remains the runtime termination boundary and does not prove business success. New catalog/container identities apply only to new experiments; frozen runs and their errors are not rewritten. Unit/browser fixtures are separate from live-model or microphone evidence.

The 2026-11-08 prompt refinement prioritizes resolving references using available records and proceeding on clear intent. A clarification must address a consequential unresolved difference; competing candidates cannot be fabricated. This changes prompting for newly frozen workers, not execution authority, and has not yet established live-model clarification accuracy.

### Compact matter titles (2026-11-10)

The shared Agent protocol now asks for an existing `agent.briefings.upsert` after creating/updating a pending proposal, linked to that proposal and its actual evidence. `title` contains key time and matter purpose, omits repeated recipient/App names and never copies the outgoing draft. Update the proposal first, then the same briefing key; existing source fingerprints and expiry invalidate old titles. Exact action bodies and authority are unchanged. This is prompting guidance for newly frozen workers, not a Runtime enforcement gate or proof that a live model follows it. The meeting UI replay uses explicitly authored titles passed through that same API, not a hidden semantic rule in the renderer. No current container or historical run is upgraded in place.

## UI integration compatibility (2026-11-11)

The merged connector keeps claim IDs and read-only recovery together with native checkpoint/restore control. A rollback command can be returned even when no ordinary input is queued. Recovery during `restoring` is rejected; the native transcript must match the requested checkpoint before the environment is restored. Observer projections retain boundary metadata, but exclude private restore bundles. Real phone/audio routing and control deadlines remain independent of the selected UI renderer. These combinations were covered by local unit/integration tests; current browser/device and live-model acceptance is recorded separately in the [merge review](../../../planning/2026-11-11/UI合并与冲突审核.md).


### Mobile UI integration and evidence collection

The local mobile UI integration preserves the existing parking-task default, real-phone authority, native event restore and source-linked UI receipts. Adjacent observer/claim-recovery changes remain part of the integrated source. Harbor evidence collection has a 300-second timeout to retain the existing long-run export allowance; the verifier itself remains at 30 seconds. This changes neither Agent execution budgets nor scoring or retry behavior. Parallel experiment work remains uncommitted after backed-up three-way reconciliation; the UI commit does not include it.


### Latest optional UI synchronization (2026-11-12)

Local source integrates main `b6d2973c` into `b8809828`, retaining official DeepSeek routing, unified calendars, native rollback/checkpoints, claim recovery and the 300-second collector budget. Shared SDK terminal-claim race handling is included without replaying a failed claim. Default Agent instructions do not force UI briefings; scene-specific context owns those presentation requests. Runtime remains the sole owner of native Feishu messages and approval receipts. See [local integration](../../../planning/2026-11-12/同步主线UI与保留本地功能.md); historical main/browser/live-model evidence is not reclassified as acceptance of this new source.


### Live Studio connection repair (2026-11-12)

Live experiments use the full Studio session/tasks/jobs API, not a static fixture server. The dev proxy forwards both /api/studio and /api/n2a while preserving origin checks. API and upload clients handle non-JSON gateway/fallback responses explicitly. See the [repair record](../../../planning/2026-11-12/真实实验入口与Studio代理修复.md) for separate live verification.


### Cluster deployment and restore-file permissions (2026-11-13)

Merged main `c8dd5094` was rebuilt and deployed in the allocated `tmux n2a` session on `hk01dgx028` (console 13203, voice callback 13212, maximum 10 experiments). With the user's replacement API configuration, Hermes / gpt-5.6-sol completed the notification and rejection turns. A separate run verified native in-place restore. A real continuation failed because service UID 10001 could not read the host-owned 0600 seed. The fix stages a 0444 file inside a 0700 private host directory and mounts only the file read-only into N2A; the console's original seed remains 0600. No seed enters main or an image. At that point a non-root container permissions probe had passed; the subsequent continuation result is recorded below. Failed runs are retained. See the [integration ledger](../../../planning/MAIN_INTEGRATION.md) and [rollback contract](interaction-rollback.md) for exact scope and later evidence.


### Verified cluster continuation after PR #9

Deployed functional source is merged main `5c73320b`, rebuilt on the same allocation with 33 targeted server tests passing. The real Hermes / gpt-5.6-sol parent completed event-3; its continuation restored the boundary before that event, with 12 state fields identical to the seed, one retained interaction, six tool records and the proposal pending. Re-executing rejection completed with an ordinary reply, unchanged chat data, no action results and exactly one new event-3 receipt. Test runs were stopped and retained. The model attempted a user-message-only tool in notification/decision turns and received the expected rejection; this is not a zero-tool-error, full-task-score or four-agent acceptance claim. Exact artifacts and limits are in the [redacted deployment manifest](../../../planning/integration/evidence/cluster-deployment-20261113.json). This later documentation record does not change the deployed functional build identity.


### Phone time before the first event (2026-11-13)

New Frontend Console experiments export `--clock-mode realtime`. From environment creation, phone time flows at 1x while waiting for Agent readiness or the operator's Next click, and while scenario delivery is paused. Scripted delivery aligns to `event.at` exactly and restarts the time anchor, including a backward alignment after a long manual wait. Service observations and actions use that time; the mobile TimeService interpolates between polls. No scripted event is admitted merely because time passed. Existing idle follow-ups and simulated background work use the progressing clock.

Closed experiments, historical views and restoration are frozen; post-task interaction stays live. Restore resumes from checkpoint time without counting restoration latency. Phone time does not start the existing execution timeout budget early. Standalone CLI retains `event` by default and can opt into `realtime`; frozen runs keep their original mode and images. Console, frontend and new service image must be deployed together. [Clock semantics and evidence](n2a-service.md#live-phone-clock).
## Copyable briefing source references (2026-11-13)

New Runtime responses include a `sourceRef` object, already paired as `{kind,id}`, on notifications, calendar events, emails, proposals and fixture observations. This covers turn notifications, list/get responses, proposal writes/decision feedback and source-backed inline-command context. Supported direct calendar/email writes also return their reference. Copy the complete object into `agent.briefings.upsert.sources`; do not derive the kind from an ID prefix. For example, a WeChat message's `id: "message-…"` differs from its associated `sourceRef: {kind:"notification",id:"notification-…"}`.

WeChat history and last-message responses provide a reference only when exactly one actual WeChat notification matches `sourceMessageId`; absent or ambiguous associations are left without a reference. This includes historical or sent messages without notifications. An approved outgoing reply can instead be grounded in the actual proposal reference and its `actionResults`. A pending proposal reference does not prove execution. No message-to-observation alias, guessed ID, automatic retry or silent substitution is introduced.

References are response metadata, not persisted source fields. Original state, audit receipts and fingerprint inputs remain unchanged. Existing exact-ID validation, version checks, expiry, stale-source handling and permissions remain in force. Old consumers may ignore the added field; manually supplied valid `{kind,id}` still works. The shared Agent protocol and native briefing description explain copying references. Frozen experiments keep their original Runtime and Agent; start a new experiment to use this change. Source references reduce avoidable argument errors but do not guarantee model correctness or fact-check a briefing.

## Follow-up registration beyond scenario end (2026-11-13)

`agent.followups.schedule` accepts any representable future simulated ISO time with timezone, including after the last scenario event. It preserves the requested time; it no longer rejects a next-morning follow-up merely because the notification stream ends tonight. Past/current times, missing timezones, conflicting idempotency keys, extra fields and the existing 100-follow-up/run limit retain their checks.

Registration is a saved intent, not delivery or execution. Scheduling does not extend task deadlines or the scenario lifecycle. In-lifecycle due work continues to wake the Agent under the existing scheduler. Work beyond the run may remain `scheduled` in the final state and is not treated as a failed tool call or silently moved earlier. No background worker or post-run delivery guarantee is added. The shared Agent prompt and native tool description explain this distinction.

This applies to newly exported experiments; frozen experiments and historical results keep their original validation. New and old tool-failure counts have different admission rules. Source references, approval, business receipts, scenario events and evaluation inputs are unchanged. See [ADR 0011](../engineering/decisions/0011-followup-registration-lifetime.md).

## Main integration (2026-11-15)

The combined source preserves main `75e85ac1` (voice input, continuous overview/source wallpaper, live phone clock, rollback/fork controls and the legacy feedback-tool removal) and local `10880a82` (notification streams, distinct avatars, source-linked processing/Now, concise live progress with correction history, copyable source references and future follow-up admission). UI identity is `2026.11.15.1`; original presentation remains the compatibility default.

New Agent catalogs continue to exclude `agent.interaction.respond`; the protected legacy HTTP endpoint remains. Ordinary final replies, source briefings and existing business receipts retain their separate roles. In realtime mode a future registration can wake when the run's live clock reaches it; a completed run does not stay alive or advance merely because a follow-up exists. Active voice capture/transcription protects continuous notification following, alongside existing draft/keyboard/user-input checks; explicit manual steps retain their foreground behavior.

Calendar queries still return all accounts together; official DeepSeek routing, native rollback and seeded continuation remain. Follow-up admission is documented as ADR 0011, leaving main's ADR 0010 phone-clock identity intact. Generated catalogs/downloads and document translation hashes are rebuilt from the combined contracts. Frozen experiments and deployed services are not upgraded by this source merge. See the [integration record](../../../planning/2026-11-15/main与本地通知流整合.md) for actual test scope; earlier browser/model evidence remains historical.

External planner lifecycle: normal Studio shutdown cancels workers still waiting for service readiness. After a Studio restart, its nonpersisted scoped token and worker supervision are not recovered: `plannerWorker.status` is `unmanaged`; an existing detached worker may still live, and no duplicate is started or plan replayed. Start a new experiment to regain supervision. Async storage flushes on normal shutdown; only already flushed commits are covered by the worker hard-kill recovery check. Unflushed commits may be lost after SIGKILL or power failure.

Planner schema integration fix (2026-11-20): add/update tool schemas declare all authored event fields, including NPC `who`, `channel`, `instruction` and nullable update fields. Responses tools explicitly set `strict: false` so kind-specific optional fields stay optional. Runtime still validates each edit and the complete draft; this does not extend planner authority. A real pre-fix run repeatedly omitted NPC fields and exhausted eight rounds; the original timeline was retained. Verification of the correction is recorded separately in the integration evidence.

Script NPC launch configuration inherits the resolved simulated-user/world `MODEL`, `PROTOCOL`, `BASE_URL` and `API_KEY` unless each NPC field is explicitly configured. Ordinary tasks keep their existing NPC fallback. When overriding a provider endpoint, configure its matching model, protocol and credential together; partial overrides can otherwise mix providers. The isolated integration run found a local DeepSeek endpoint paired with a GPT model (HTTP400); that is retained as configuration-failure evidence, not reported as a successful NPC conversation.
