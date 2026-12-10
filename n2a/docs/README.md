# N2A Documentation

N2A is built on [MobileGym](https://github.com/Purewhiter/mobilegym). The platform references below also document the upstream simulator.

This index points you at the right doc for what you're trying to do. The N2A-Center [root README](../../README.md) is the project overview; the [simulator README](../README.md) describes the MobileGym-derived component. See the [team index](../../planning/README.md) and [current delivery status](../../planning/STATUS.md) for cross-component work.

Product/design/shared UI contracts and maintenance now have explicit Chinese/English pairs, defaulting to Chinese in the [documentation reader](../infra/content/project.md). Existing platform, call, PAB and deployment references retain their source text; API coverage is unchanged. See the [optional UI contract](design/optional-ui-contracts.md) and [integration ledger](../../planning/MAIN_INTEGRATION.md). Pick a track:

## Where to start

| If you want to… | Read this |
|---|---|
| 🚀 Install and run your first task | [`getting-started.md`](getting-started.md) |
| 🏗️ Understand how the layers fit together | [`platform/architecture.md`](platform/architecture.md) |
| 📱 Add a new app to the simulator | [`guides/add-an-app.md`](guides/add-an-app.md) |
| 🧪 Add a new task and judge | [`guides/add-a-task.md`](guides/add-a-task.md) |
| 🤖 Plug in a new agent (model adapter) | [`guides/add-an-agent.md`](guides/add-an-agent.md) |
| 📊 Benchmark an agent on MobileGym-Bench | [`guides/bench-an-agent.md`](guides/bench-an-agent.md) |
| 🧰 Inject events and test application APIs | [`api/agent-lab.md`](api/agent-lab.md) |
| 🕒 Run JSON scenarios with simulated time | [Scenario format](api/scenarios.md) |
| 📝 Design notification-driven task packages | [Task packages and author documentation](api/task-packages.md) |
| 🐳 Run real Hermes on N2A under Harbor | [Harbor/Hermes integration](api/harbor-hermes.md) |
| 🔄 Understand the proposed multi-Agent integration contract | [Agent adapters (design, not yet implemented)](api/agent-adapters.md) |
| 🔌 Look up the browser-console debug API | [`api/runtime-api.md`](api/runtime-api.md) |
| 🏷️ Know which benchmark version produced a number | [`VERSIONING.md`](VERSIONING.md) · [`../CHANGELOG.md`](../CHANGELOG.md) |
| 🤝 Contribute code or report a bug | [`../CONTRIBUTING.md`](../CONTRIBUTING.md) |
| Maintain the project across iterations | [Engineering maintenance](engineering/maintenance.md) · [Decisions](engineering/decisions/README.md) |
| Restore the current local Studio installation | [Local operations](engineering/local-operations.md) |
| Develop an isolated UI variant | [UI variants and current limitations](api/ui-variants.md) |
| Read fixture-backed news, portfolio, delivery and build observations | [Observation and simulated Feishu contract](api/observations.md) |
| Understand the proposed personal product layer | [Personal-center RFC](api/personal-center-evolution.md) |

## Platform deep dive

For implementation-level rules and contracts — when you're extending the simulator itself, debugging unusual behavior, or building a new app whose needs aren't covered by the tutorial. See [`platform/README.md`](platform/README.md) for the orientation.

| Topic | Spec |
|---|---|
| OS internals — TaskManager, BackDispatcher, IntentResolver, lifecycle | [`platform/os/overview.md`](platform/os/overview.md) |
| App module contract — how apps integrate, file conventions, runtime hooks | [`platform/app/module-contract.md`](platform/app/module-contract.md) |
| State model — layered runtime/world data, snapshots, diffs, side effects | [`platform/state/model.md`](platform/state/model.md) |
| Declarative navigation — FSM, transitions, actions, graph generation | [`platform/navigation/declaration.md`](platform/navigation/declaration.md) |
| Intent system — cross-app calls, launchMode, choosers | [`platform/os/intent-system.md`](platform/os/intent-system.md) |
| Cross-app launch — Task/back-stack traces, `openApp`, `newTask` | [`platform/os/cross-app-launch.md`](platform/os/cross-app-launch.md) |
| OS services — Time, Location, Network, SMS, Display, Clipboard, etc. | [`platform/os/services/README.md`](platform/os/services/README.md) |
| Display scaling — system zoom, font size, per-app design width | [`platform/os/services/display-scaling.md`](platform/os/services/display-scaling.md) |
| Android mapping — which AOSP concepts we model, which we simplify | [`platform/android-mapping.md`](platform/android-mapping.md) |

## Benchmark / task authoring

Pair `bench_env/` and its docs when authoring tasks:

| Doc | Read for |
|---|---|
| [`../bench_env/docs/task/TASK_AUTHORING_GUIDE.md`](../bench_env/docs/task/TASK_AUTHORING_GUIDE.md) | Task authoring workflow — audit app state, add helpers, write the task, tune sampling |
| [`../bench_env/docs/task/TASK_CODE_SPEC.md`](../bench_env/docs/task/TASK_CODE_SPEC.md) | Hard task-code spec — taxonomy, templates, parameters, judge rules, forbidden patterns, checklist |
| [`../bench_env/docs/REFERENCE.md`](../bench_env/docs/REFERENCE.md) | Formal field reference — `JudgeInput`/`JudgeResult` shapes, CLI flags, metadata vocab |
| [`../bench_env/docs/task/GROUNDED_MODE.md`](../bench_env/docs/task/GROUNDED_MODE.md) | The AnswerSheet / grounded-mode protocol |
| [`../bench_env/docs/task/TASK_TESTING_GUIDE.md`](../bench_env/docs/task/TASK_TESTING_GUIDE.md) | Task testing guide (`OFFLINE_JUDGE_POSITIVE_CASES`, `NEGATIVE_CASES`, fixtures) |
| [`../bench_env/docs/FRAMEWORK.md`](../bench_env/docs/FRAMEWORK.md) | Runner lifecycle, Episode pipeline, sampling, parallel execution |

## Conventions used in these docs

- **Code paths and identifiers** are real — copy-paste them into `grep` and you'll find what's referenced.
- **Tables** are the load-bearing format. We avoid prose for things that are really enumerations.
- **`(advanced)` or **`(internal)`** tags mark sections most readers don't need.
- Read status and scope: descriptive docs describe their associated source revision; proposed designs are not implementation claims. Normative contracts specify requirements. If implementation violates a contract, record a defect rather than silently rewriting the requirement. See the [maintenance contract](engineering/maintenance.md).
