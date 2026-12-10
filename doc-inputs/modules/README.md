# N2A 分仓维护与集成

本分支实现的是**五个模块的源码归属拆分、公开接口和可验证组装**。分仓不等于五个独立进程：调度策略作为版本化 Python 包运行在 N2A 服务的事务内，手机 SDK 作为构建产物供控制台使用。实验仍由 Harbor 启动 main 与 n2a 两个容器；没有新增远程调度微服务。

## 每个仓库维护什么

具体路径由 [ownership.json](ownership.json) 决定。一个源码文件只有一个归属，路径冲突会报错。

| 导出目录 / 建议 repo | 代码 | 公开边界 |
| --- | --- | --- |
| `harbor` | Harbor 本体、Agent 适配器、桥、导出及启动工具 | `integrations.harbor.public`，原 Harbor CLI |
| `n2a-orchestrator` | Agent 轮次循环、剧本调度策略、外部规划 worker 和进程监管 | `AgentTurnLoop`、`ScenarioScheduler`、`SchedulerHost`、`WorldOperations` |
| `n2a-services` | 手机业务数据、领域操作、鉴权、审批、事务、存储、API Schema | `/api/n2a/*`、`n2a_service.public` |
| `n2a-phone` | OS、App、手机桥、可选展示、轻量运行页 | `mobile.html`，`@n2a/phone` SDK，同源 iframe 消息协议 |
| `n2a-console` | 控制台前后端、文档入口、上传、实验管理及用户隔离 | `/api/studio/*`、`studio.html` |
| `N2A-Center` | 共享协议/类型/资源、任务、验证、部署和组装工具 | HTTP SDK、组装锁文件、共同构建契约 |

导出的源码保留现有相对路径，例如 `n2a-phone/n2a/phone/`。这是为了可重复组装及兼容原启动入口，不需要通过复制业务实现消除目录前缀。模块可以分别进入 Git repo；集成仓库锁定各模块内容后组装。尚未替用户创建远端 repo 或推送。

## 模块如何通信

| 通信双方 | 方式 | 例子与权限 |
| --- | --- | --- |
| 控制台 → Harbor | Python 公开启动接口与 CLI | 校验、冻结任务后导出 Harbor 任务；显式启动实验才创建容器。 |
| Harbor 桥 → 编排 | Python 接口 | `AgentTurnLoop.run(execute_turn)`；连接器负责初始化、恢复及关闭会话。 |
| 编排 → 业务服务 | 注入的事务内接口 | `ScenarioScheduler(host, operations)`；`host` 提供事务、审计、事件应用、审批与快照操作。策略不导入服务实现、不自行写存储。 |
| Agent / 控制台 → 手机业务 | HTTP JSON RPC；Agent 工具可经 MCP 转发 | `POST /api/n2a/call`，携带 runId、method、params、当前 turnId 和适当凭据。 |
| 手机 → 控制台 | 同源 `postMessage` | `n2a.mobile.call` / `n2a.mobile.result`；既有 source、origin、channel 校验不变。 |
| 控制台构建 → 手机模块 | 构建后的 SDK | `@n2a/phone` 提供 UI 选择、公共展示资源和输入能力判断；不直接读取手机实现路径。 |
| 外部规划 worker → N2A 服务 | HTTP，独立 planner token | `script.plan.claim` / `script.plan.submit`；服务再次校验草稿，token 不授予业务写操作。 |

示例：点击“执行下一步”，控制台沿既有 `/api/studio/call` 转发 `scenario.next`。服务校验操作权限、获取事务，再调用编排策略选择事件。策略通过 world port 修改世界、排队 Agent 输入、记录快照；这些变更一起提交。手机收到新状态立即渲染。统一桥领取轮次并驱动原生 Agent；工具经 MCP/HTTP 查询或提交建议；桥报告完成后才允许后续推进。

```json
{
  "runId": "run-example",
  "method": "wechat.messages.list",
  "params": {"wxid": "wxid_zhangwei"},
  "turnId": "turn-example"
}
```

实际 API 参数仍以框架文档和服务校验为准。失去写请求响应时不自动重放；旧 client 导入保持兼容。后台归档读取使用 `n2a_service.public.read_frozen_checkpoint`；这个接口不用于修改运行中的实验。

## 为什么保留同一事务

事件推进同时影响业务数据、队列、回执、快照和回退点。当前 `WorldOperations` 是进程内接口，不是可直接序列化的远程 API。把它部署到另一台机器，需要另做事务提交／幂等和失败恢复协议，不能简单加一层 HTTP。

同样，手机和控制台由同一入口发布，不将 iframe 的鉴权检查改为 `*`。不同 repo 的产物可以独立构建，再在部署时组合。

## 导出与重新组装

先暂存要导出的源码；工具只使用 Git index 中的文件名，读取当前文件内容并记录 hash，明确记录 sourceDirty。它不会读取未跟踪的 .env、runs 或 node_modules。

在集成仓库根目录执行，两个输出目录必须为空且位于源码树之外：

```sh
python scripts/split_modules.py export --output /tmp/n2a-repositories
python scripts/split_modules.py assemble --source /tmp/n2a-repositories --output /tmp/n2a-assembled
```

结果包含五个模块和 `N2A-Center` 目录，以及 `modules.lock.json`。每个目录中的 `.n2a-module.json` 记录文件内容哈希。组装前验证模块身份、清单、重复归属和文件内容；版本不匹配不会静默覆盖。

第一次建立远端 repo 时，分别将对应目录作为根目录初始化 Git；保留 LICENSE、上游归属和集成锁记录。未来模块有新提交，应先在候选集成树纳入并审查变更，重新导出生成锁文件，再验证和发布；不要手改旧锁来绕过内容检查。此工具不是远程 Git 仓库管理器。

## 前端产物

在组装后的 `n2a` 目录安装依赖并构建：

```sh
npm ci
npm run build:phone
npm run build:console
```

`build:console` 会先构建手机 SDK；已有 SDK 的独立 CI 可安装/放置 `dist-phone-sdk`，再直接执行 `vite build --config vite.console.config.ts`。手机 SDK 的 npm 包名为 `@n2a/phone`。源代码开发与 Vitest 使用相同公开入口的源映射。

在集成仓库根目录合并产物：

```sh
python scripts/assemble_frontend.py --phone n2a/dist-phone --console n2a/dist-console --output /tmp/n2a-web
```

共同资源必须内容一致；输出目录非空则拒绝覆盖。部署时把已验证的组合产物作为静态根目录，保留旧产物以便回退。原 `npm run build:n2a` 和服务启动命令仍兼容。

## 验证与范围

- 服务回归覆盖审批、回执、事件推进、动态规划、超时和回退；前端回归覆盖手机展示和控制台逻辑。
- 浏览器检查使用隔离本地端口和空凭据配置，检查入口、下一步及输入保持，不启动用户实验。
- 真实模型质量或跨机器分布式事务不由这些测试证明。
- 本分支不更改现有 main、DSH 工作树或服务器部署。DSH 的既有改动在其独立分支，未在本次 main 基线中自动合并。
