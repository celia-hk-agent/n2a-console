# 当前实现与迁移

现在有三个用途不同的入口。真实 Hermes 的 benchmark 测试使用 [Harbor 剧本测试台](http://127.0.0.1:3200/studio.html)，启动方式见 [实践指南](?page=harbor)；它会真正启动两个容器并支持单步、连续运行与 Debug。新建 benchmark 实验请使用 [独立实验运行](/runtime.html)：Python 后端读取完整任务包，每次创建新的 JSON 状态文件。原 [调试台](/admin.html) 继续使用浏览器手机和旧版剧本，已有实验数据保留。

## 能力对照

| 能力 | 独立后端 v2 | 原浏览器调试台 |
| --- | --- | --- |
| 数据存储 | 每次运行一个 JSON 文件 | 浏览器 App Store / localStorage |
| 剧本 | scenario.json 的 events | Scenario v1 的 steps |
| 初始化 | task.json → initial_state.json → 新状态文件 | 原场景加载保留已有手机数据 |
| 推进依据 | Agent 本轮终态，与用户审批分开 | 旧 agentCompletions |
| 建议 | summary、recommendation、actions、版本与历史 | 微信／邮件回复草稿 |
| 修改／撤回 | agent.proposals.update / cancel | 没有对应工具 |
| 结束本轮 | Hermes 运行时返回 → 桥调用 agent.turn.finish | 旧完成记录及 agent.results.submit |
| 自动评测 | 冻结证据、执行任务脚本、导出结果 | 未接入任务包评测 |
| 页面关闭后 | 后端继续运行 | 依赖手机在线 |
| Hermes | 新的 Harbor 通知桥、上下文注入和 n2a_* 原生工具 | 已有原生工具和通知 watcher |

独立后端目前支持微信联系人、聊天、朋友圈、邮件、通知和建议。它没有把原模拟器的所有 App 搬到服务端；新页面是直接读取后端数据的实验观察页。

## 启动与验证

在 mobilegym 项目根目录执行：

```bash
uv venv --python 3.12 .venv-n2a
uv pip install --python .venv-n2a/bin/python -r n2a_service/requirements.txt
.venv-n2a/bin/python -m n2a_service
```

另一个终端启动前端：

```bash
npm run dev
```

打开 [独立实验运行](/runtime.html)，选择任务包，点击“创建新实验”，再点击“一键运行”。页面新建的实验默认启用 Mock；HTTP / CLI 创建的实验默认关闭 Mock。手动同意建议后，App 内容更新，通知中心显示执行结果。

同一任务再次点击“重新运行”会得到新 runId 和新状态文件，不会覆盖旧实验。下拉框可以切回旧实验查看结果。

## Python API 示例

以下是手写桥的 HTTP 调用示例，不是发给模型的工具列表。真实 Hermes 由现成 bridge 根据框架运行结果自动收尾。创建运行使用操作员权限；返回的 agentToken 只用于该运行的 Agent。默认本机开发服务允许不带 token 的本机操作员请求；监听非回环地址时必须设置 N2A_OPERATOR_TOKEN。

```python
from n2a_service.client import N2AClient

operator = N2AClient("http://127.0.0.1:3100")
created = operator.create("meeting-task")
operator.call("scenario.start")

agent = N2AClient(
    "http://127.0.0.1:3100",
    run_id=created["runId"],
    token=created["agentToken"],
)
turn = agent.call("agent.turn.next")
if turn:
    print(turn["notification"])
    print(turn["context"]["user"])
    print(agent.call("wechat.contacts.list"))
    agent.call("agent.turn.finish", outcome="no_action", summary="本轮无需操作。")
```

agent.turn.next 认领排队通知，客户端自动绑定返回的 turnId。之后的写工具只能用于这轮；结束或超时后禁止再修改数据。Agent 不能推进剧本、批准自己的建议、读取全局快照或访问未来事件。system.snapshot 和 /api/n2a/export 是操作员接口。

## 旧格式边界

| 旧字段 | v2 字段 |
| --- | --- |
| steps | events |
| stepId / stepIds | eventId / eventIds |
| completionStepIds | completionEventIds |
| after_step | after_event |
| after_agent_completion | after_agent_turn 或 after_proposal_resolved |

旧版 submit 使用 notificationId、content、reason；新版使用 notificationId、summary、recommendation、actions。不要只替换 URL 就复用旧 Hermes 工具定义。旧 API 的 /api/agent/call 仍由 3000 端口的浏览器桥接处理；新接口是 3100 端口的 /api/n2a/call，前端通过 Vite 的 /api/n2a 代理访问。

## 容器与 Harbor

API、调度器、初始数据、剧本和状态文件全部在 N2A 服务容器。Agent 容器只拿 HTTP 工具、runId / token、当前通知及 USER/MEMORY，没有状态文件或未来剧本的文件挂载。

```text
Harbor trial
├── main：Agent / Mock worker
│     └── HTTP → http://n2a:8080
├── n2a：任务加载 + 事件调度 + 手机 API
│     └── /data/runs/<run-id>/state.json
└── separate verifier：收集冻结证据后评分
```

生成任务使用 `scripts/dev/export_n2a_harbor.py`，Mock 适配器是 `integrations.harbor.mock_agent:N2AMockAgent`。每个 trial 对应完整剧本，worker 在第一轮 done 后仍继续监听。自动同意策略仅用于链路测试，不代表真实用户决策模拟。

本地已经通过一次 Harbor + Docker Mock 全流程：1 个 trial、0 个异常、reward=1。该结果验证事件推进、API 操作、独立状态文件及证据收集，不代表真实模型能力评测。

真实 Hermes 的接入、运行命令和实测状态见 [Harbor 与 Hermes 实践](?page=harbor)。新桥接不依赖旧 watcher，也不要求浏览器手机在线。
