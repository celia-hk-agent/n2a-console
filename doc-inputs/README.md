# N2A-Center

> **原版默认，小艺可选。** [工程与设计文档](n2a/infra/content/project.md) · [图文 UI/UX 规范](n2a/design-system/MASTER.zh-CN.md) · [共享契约](n2a/docs/design/optional-ui-contracts.zh-CN.md) · [整合进度](planning/MAIN_INTEGRATION.md)。现有安装、通话、PAB 与部署说明保留；文档中的旧截图仅作设计参考。

> **Presentation:** original remains the default; Xiaoyi is opt-in. [Product](n2a/infra/content/luma.en.md) · [UI contract](n2a/docs/design/optional-ui-contracts.md). Existing main installation and operating guidance below remains intact.

N2A-Center is a scenario-driven platform for running and evaluating mobile assistants. It combines the MobileGym phone simulator with Harbor's task execution framework to test how agents respond to notifications, user messages, and approval decisions.

Its web-based Frontend Console lets you configure experiments, execute scenarios step by step or continuously, inspect agent interactions, and review state snapshots and evaluation results. The integration supports Hermes, Codex, Claude Code, and OpenClaw through Harbor’s built-in adapters. Each experiment keeps a persistent agent connection and one session across events. Hermes uses its native gateway; Codex and Claude Code use their existing ACP adapters and shared N2A MCP tools. OpenClaw uses its official ACP connection to one trial-local Gateway, with the same phone tools registered on that Gateway.

WeChat and email actions run in the simulator and do not send through real WeChat or email accounts. Calls can use simulated NPCs or the explicitly enabled local Twilio transport; the [phone contract](n2a/docs/api/voice-calls.md) defines the real-call permission and infrastructure requirements.

## Engineering documentation and delivery status

Start with the [team documentation index (中文)](planning/README.md) and [baseline, changes and remaining work (中文)](planning/STATUS.md). The [maintenance contract](n2a/docs/engineering/maintenance.md) defines canonical docs, review, evidence, versioning and recovery. The [local operations guide](n2a/docs/engineering/local-operations.md) distinguishes the development installation from historical experiment records. Proposals and local checkpoints are not release or acceptance claims.

## Features

- **Scenario-based tasks:** define initial phone data, user context, events, execution budgets, and evaluators in a task package.
- **Interactive Frontend Console:** choose an agent/model, run one event at a time or continuously, and inspect the simulated phone.
- **Notifications and conversations:** deliver WeChat/email notifications, user messages, and explicit approval/rejection feedback.
- **User approval:** review proposed actions before the simulator executes them.
- **Codex and Claude Code:** use `--agent codex` or `--agent claude-code` with a resident ACP session and the same phone tools, approvals, event gates, and Frontend Console evidence.
- **Persistent Hermes interaction:** use `--agent hermes` with one native session across events, without starting a Hermes CLI for each turn.
- **OpenClaw:** use `--agent openclaw` with one native Gateway and ACP session, the shared `.env` endpoint/key, and optional `OPENCLAW_MODEL`. Its own embedded runtime processes the task.
- **Execution evidence:** inspect model responses, tool arguments and results, ordinary replies, event snapshots, and final scores.

## Architecture

See the [illustrated architecture guide (中文)](n2a/infra/content/architecture.md) for container boundaries, startup, event execution, persistent agent sessions, and evaluation.

```mermaid
flowchart TD
    Browser[Frontend Console in the browser] --> Console[Local console backend]
    Console --> Harbor[Harbor CLI and N2A event driver]
    Harbor --> N2A[N2A service container]
    Harbor --> Agents[Agent container: Hermes / Codex / Claude Code / OpenClaw]
    Agents -->|N2A native tools or MCP| N2A
    N2A --> State[Phone state, events, approvals and snapshots]
    Console -->|State and execution evidence| Browser
```

Harbor manages containers, execution deadlines, and result collection. The N2A service owns scenario progression and simulated phone state. The selected agent processes each admitted input using N2A tools. A turn completes only after its native runtime receipt and correlated execution evidence are validated.

This repository includes a **modified Harbor checkout** with task-level interaction drivers and persistent Hermes, Codex, Claude Code, and OpenClaw support. Install Harbor from `harbor/`; an unrelated upstream installation does not include these changes. Hermes itself is fetched from its official repository at a fixed revision, without source modifications.

## Repository layout

For the consolidated workspace, source directories, local service entries and generated files, see the [workspace organization guide](n2a/docs/engineering/workspace-layout.md). Run `python3 scripts/workspace_doctor.py --workspace <parent-directory>` for a read-only inventory; add `--services` for loopback API checks.

```text
N2A-Center/
├── README.md
├── .env.example
├── UPSTREAM.md
├── n2a/                         # MobileGym-derived simulator and N2A platform
│   ├── studio/                  # Experiment UI and phone integration
│   ├── n2a_studio/              # Local Frontend Console server and experiment launcher
│   ├── n2a_service/             # Phone state, scenario scheduling and approvals
│   ├── task_packages/           # Example tasks, schemas and evaluators
│   ├── integrations/            # Harbor driver, Hermes tools and shared MCP
│   ├── scripts/dev/             # Build, export, launch and inspection commands
│   ├── apps/                    # MobileGym applications
│   ├── os/                      # MobileGym phone system
│   └── docs/api/                # API and architecture documentation
└── harbor/                      # Modified Harbor framework
```

The installation commands below create an additional, Git-ignored `hermes-agent/` directory alongside `n2a/` and `harbor/`. Machine-specific home/HKSTP files in `deploy/` are also ignored and restored separately; root `compose.home.yaml` depends on those local files. See [deployment file management](n2a/docs/engineering/deployment.md). The commands below use the generic Studio default 3200; an existing workspace may use a different port, such as this machine’s 3310 installation.

## Requirements

- macOS or Linux, with Docker Engine or Docker Desktop running and Docker Compose available.
- Git, Node.js 22 or newer, and npm.
- [uv](https://docs.astral.sh/uv/) and Python 3.12 or newer.
- A model endpoint and API key. Hermes, Codex and OpenClaw use an OpenAI-compatible Responses endpoint with tool calling. Claude Code requires an Anthropic Messages-compatible endpoint. A provider can support both protocols at the same URL.

Local Docker is the validated execution environment for cached N2A tasks. Runtime images are built locally; no private registry credentials are needed.

## Installation

Clone the repository and install the bundled Harbor framework:

```bash
git clone https://github.com/celia-hk-agent/N2A-Center.git
cd N2A-Center

uv sync --directory harbor --frozen --no-dev
```

Fetch the tested Hermes revision:

```bash
git clone https://github.com/NousResearch/hermes-agent.git hermes-agent
git -C hermes-agent checkout --detach ca069e12239a2c8d13887ac9f983557d00bdcfd2
```

Create the local model configuration:

```bash
cp .env.example .env
```

Edit `.env` and set `MODEL_NAME`, `OPENAI_BASE_URL`, and `OPENAI_API_KEY` for your provider. The example URL and key are placeholders. Keep `.env` local; it is excluded from Git.

Install the N2A dependencies and build the frontend:

```bash
cd n2a
uv venv --python 3.12 .venv-n2a
uv pip install --python .venv-n2a/bin/python -r n2a_studio/requirements.txt
npm ci
npm run build:n2a
```

Build the reusable Hermes runtime image once, from the same `n2a/` directory:

```bash
.venv-n2a/bin/python scripts/dev/build_n2a_hermes_runtime.py \
  --hermes-source ../hermes-agent \
  --output runs/images/hermes-runtime \
  --tag n2a-hermes-runtime:local \
  --python-image-prefix public.ecr.aws/docker/library/python
```

The first build downloads dependencies and can take several minutes. Rebuild after changing the Hermes revision, using a new output directory. Task exports reuse matching runtime/code/frontend images and create isolated experiment state.

Headless tasks can use their packaged fixtures, but a complete phone UI also needs the external themes, wallpapers and App media it displays. Frontend builds do not bundle that dataset automatically. Follow the dataset instructions in [the simulator README](n2a/README.md#-quick-start), downloading into `n2a/mobilegym-data/`. Those media files have separate licensing and are not bundled in Git.

## Run Frontend Console

From `n2a/`:

```bash
.venv-n2a/bin/python -m n2a_studio \
  --port 3200 \
  --env-file ../.env
```

Open [http://127.0.0.1:3200/studio.html](http://127.0.0.1:3200/studio.html). The server provides both the built frontend and the Frontend Console API. Re-run `npm run build:n2a` after frontend changes.

A fresh console defaults to **Hermes + deepseek-flash**. Configure `DEEPSEEK_API_KEY` in `.env` for the official DeepSeek endpoint, or choose another model for your configured provider. Existing experiments retain their saved model. Choose **无操作（通知堆积）** under user decisions to skip scripted proposal approvals/rejections and leave proposals pending while notifications continue; manual decisions remain available.

To run the example:

1. Select `interaction-task` (shown as **通知、对话与用户决定** in the current UI).
2. Choose Hermes, Codex, Claude Code, or OpenClaw and the desired model. Keep the user policy at **人工确认 / 剧本决定** so the script controls its approval decisions.
3. Click **新建并运行**. In single-step mode, initialization finishes with zero executed events.
4. Use **执行下一个** for one event, or **连续运行** for the whole scenario.
5. Inspect **Agent 交互**, **事件快照**, and the final evaluation score.

Frontend Console uses visual delivery for scripted user messages: keep the experiment page open so the phone can show the keyboard, type, and send. Notifications, ordinary replies, and proposals appear in the simulated phone. The current Frontend Console interface and bundled example scenarios use Chinese text.

## Run a task from the command line

Frontend Console is not required for command-line execution. From `n2a/`, export a task to a new directory:

```bash
N2A_JOB="n2a-$(date +%Y%m%d-%H%M%S)"

.venv-n2a/bin/python scripts/dev/export_n2a_harbor.py \
  --task task_packages/interaction-task \
  --engine hermes \
  --output "runs/harbor/$N2A_JOB" \
  --hermes-source ../hermes-agent \
  --hermes-runtime-image n2a-hermes-runtime:local \
  --cache-images \
  --start-mode auto \
  --user-policy manual \
  --user-input-mode direct
```

Launch it using the credential-loading wrapper:

```bash
.venv-n2a/bin/python scripts/dev/run_n2a_harbor.py \
  --task "runs/harbor/$N2A_JOB" \
  --env-file ../.env \
  --agent hermes \
  --job-name "$N2A_JOB" \
  --keep
```

The wrapper loads the selected agent’s model and provider settings, checks exported image identities, and invokes the bundled Harbor CLI. It does not implement a separate agent loop.

For a direct Harbor invocation, first set `OPENAI_API_KEY` and `OPENAI_BASE_URL` in your shell environment, then run this **instead of** the wrapper above:

```bash
PYTHONPATH="$PWD${PYTHONPATH:+:$PYTHONPATH}" \
N2A_API_MODE=responses \
../harbor/.venv/bin/harbor run \
  --path "runs/harbor/$N2A_JOB" \
  --agent hermes \
  --model openai/gpt-5.6-sol \
  --jobs-dir runs/harbor-jobs \
  --job-name "$N2A_JOB" \
  --no-delete \
  --ek keep_containers=true
```

Use your provider's model name when different. `--user-input-mode direct` delivers user text without waiting for browser typing. The example script includes its own approve/reject events; `--user-policy manual` prevents blanket automatic approval. The keep flags retain stopped containers for inspection.

## Codex, Claude Code and OpenClaw

Use the same installation and Frontend Console commands. Hermes source and its runtime image are only required for Hermes. Codex and Claude Code exports cache Node, their pinned CLIs and ACP adapters, and the shared phone tool server in a reusable image.

The local `.env` supports `CODEX_MODEL` and `CLAUDE_MODEL` overrides. Claude Code defaults to the existing `OPENAI_BASE_URL` and `OPENAI_API_KEY`; that provider must support the Anthropic Messages protocol. Set `ANTHROPIC_BASE_URL` and `ANTHROPIC_API_KEY` to override it. With `--env-file`, that file is the provider configuration; unrelated settings inherited from other applications cannot override it. `--model` overrides the file’s model selection. Credentials are passed at runtime and never baked into images.

From `n2a/`, for Codex:

```bash
N2A_JOB="codex-$(date +%Y%m%d-%H%M%S)"
.venv-n2a/bin/python scripts/dev/export_n2a_harbor.py \
  --task task_packages/interaction-task --engine codex \
  --output "runs/harbor/$N2A_JOB" --cache-images \
  --user-policy manual --user-input-mode direct
.venv-n2a/bin/python scripts/dev/run_n2a_harbor.py \
  --task "runs/harbor/$N2A_JOB" --env-file ../.env \
  --agent codex --model gpt-5.6-sol --job-name "$N2A_JOB" --keep
```

For OpenClaw, use a new job name, `--engine openclaw`, `--agent openclaw`, and `--model gpt-5.6-sol` (or `OPENCLAW_MODEL` from `.env`). A direct Harbor launch uses `--agent openclaw --model openai/<model>` with the shared OpenAI-compatible endpoint/key. OpenClaw’s image caches its pinned native runtime and Node 24. One Gateway and one official ACP session handle the entire scenario. Native cold-start preparation can take several minutes; both example tasks allow 300 seconds per turn and 30 minutes overall for all agents.

For Claude Code, use a new job name, `--engine claude-code`, `--agent claude-code`, and `--model claude-sonnet-4-6` (or your provider's exact model ID). Re-export when switching agents. Direct Harbor launches use `--agent codex --model openai/<model>` or `--agent claude-code --model <model>`; the latter expects `ANTHROPIC_API_KEY` and, for custom providers, `ANTHROPIC_BASE_URL` in the shell environment.

See [multi-agent execution](n2a/docs/api/harbor-agents.md) for lifecycle, completion and evidence details.

## Example scenario

The bundled `interaction-task` covers eight events and six agent turns:

| Event | Behavior |
| --- | --- |
| 1 | A silent phone operation changes state without waking the agent. |
| 2 | A WeChat meeting invitation triggers a suggested reply. |
| 3 | The user rejects the suggestion; Hermes receives decision feedback. |
| 4 | The user requests a project background email summary without sending messages. |
| 5 | A meeting-materials email triggers a receipt-confirmation proposal. |
| 6 | The user approves; the simulator sends the reply and reports the actual result. |
| 7 | A silent Moments update changes state without an agent turn. |
| 8 | The user asks Hermes to verify the sent email without sending it again. |

The persistent integration has completed this scenario with all seven evaluator checks passing. Execution time depends on the model endpoint, context length, and local machine.

The **repair-task / 维修改期协调** example is also available in the Frontend Console. It ports the
standard repair case: record the original appointment, detect a conflict, obtain
approval to negotiate over WeChat, and update the same calendar event after the
technician confirms. Its ten events have fifteen checks, including authorization,
calendar preservation, reminder, buffer and deadline. Keep manual/script user
decisions enabled. For CLI execution, use `--task task_packages/repair-task` in
the export command above. See the [task notes](n2a/task_packages/repair-task/README.md)
for the scope of this replay and evaluator limits.

All tasks receive the same task-independent full phone catalog through Hermes, Codex, Claude Code and OpenClaw. Current App, HTTP-method and native-tool counts are generated from the service registry in the [API catalog](n2a/public/infra/phone-api-catalog.json); approval and direct modes expose different tool sets. Existing native names remain stable; additional typed operations are grouped
by App. Task authors do not need to choose tools. Notes, reminders, contacts, SMS,
files, media, social Apps, meetings, transport, shopping and simulated payments share
the same run-local state and approval path. Queries use local snapshots where live
services are unavailable. See the [complete API reference](n2a/docs/api/phone-tools.md)
and [machine-readable contracts](n2a/public/infra/phone-api-catalog.json).

The **phone-tools-task / 全手机工具集联调** example asks the model to discover the
needed APIs, prepare one proposal for a note, todo, alarm, text file and SMS, then
verify actual results after scripted approval. Its three events have nine checks.
Choose it in the Frontend Console or export with `--task task_packages/phone-tools-task`.

## Create your own tasks

Start from an existing package under `n2a/task_packages/`:

```text
my-task/
├── task.json                 # Input references, budgets and evaluation settings
├── initial_state.json        # Initial phone state
├── scenario.json             # Ordered events and progression rules
├── USER.md                   # User identity, preferences and policy
├── MEMORY.md                 # Background facts available to the agent
└── evaluators/               # Checks against recorded experiment evidence
```

Frontend Console freezes a copy of the selected inputs for every experiment. Later edits do not change earlier runs. See [task packages](n2a/docs/api/task-packages.md), [the N2A service](n2a/docs/api/n2a-service.md), and [Harbor/Hermes integration](n2a/docs/api/harbor-hermes.md) for the complete contracts.

## Results and troubleshooting

- **Frontend Console inputs and launch records:** `n2a/runs/studio/<job-id>/`.
- **Harbor results:** `n2a/runs/harbor-jobs/<job-name>/<trial>/`, including `result.json`, agent traces, verifier output, and exported evidence.
- **Connection evidence:** `agent/hermes-interaction.jsonl` records the worker, connection, session, admission IDs, and usage.
- **History and snapshots:** final native/ATIF history is exported at shutdown; N2A evidence includes event and final-state snapshots.

If a run fails, check the Frontend Console **Harbor 日志** panel and the trial logs. Verify Docker is running, the bundled Harbor environment exists, the runtime image matches the pinned Hermes revision, and the provider supports the selected protocol. A visual user-message event waits for an open Frontend Console page; use direct mode for unattended CLI runs. A slow model request can still reach an event deadline even with persistent interaction.

Run directories contain experiment-specific access tokens and are excluded from Git. Cached exports contain local mount paths and image identities: re-export on a new machine instead of copying an old export as a portable task.

## Upstream projects and licenses

See [UPSTREAM.md](UPSTREAM.md) for source revisions and the scope of local changes. This monorepo contains source snapshots, including the N2A changes, rather than nested Git repositories.

- MobileGym-derived source retains its [Apache-2.0 license](n2a/LICENSE), [NOTICE](n2a/NOTICE), and [disclaimer](n2a/DISCLAIMER.md).
- MobileGym data/assets have separate [CC BY-NC 4.0 terms](n2a/LICENSE-DATA), with third-party rights described in the original notices.
- Harbor retains its [Apache-2.0 license](harbor/LICENSE).
- Hermes is an external dependency fetched from its official repository; its own license applies.

Embedded third-party components retain their own license files. There is no single blanket license that overrides these component and data terms.
