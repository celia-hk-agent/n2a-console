# Agent 接入与唤醒

N2A 将通知、用户直接消息和用户决定写入输入队列，Agent 容器内的 bridge 为每条输入调用一次 Hermes。Agent 使用原生 API 工具读取手机、提交或维护建议，由 bridge 根据运行时返回自动结束本轮；用户确认后由 N2A 执行已批准的操作。

新任务使用 `integrations/n2a_hermes/` 与 Harbor 适配器。完整容器架构、提示词字段、运行命令与验证记录见 [Harbor 与 Hermes 实践](?page=harbor)。旧调试台的 `scripts/dev/hermes_notifications.py` 和 `/v1/runs` 接入仍单独保留，不能混用两套运行状态。

## 框架图

```text
N2A 服务容器：scenario.json 的 event
        │ 跳转模拟时间，注入 App 数据
        ▼
状态文件：inbox 输入 + 可选通知 + queued 轮次
        │ HTTP agent.turn.next
        ▼
Agent 容器：通知桥 → Hermes.run_conversation（执行一轮）
                                             │
                          ┌──────────────────┴────────────────┐
                          ▼                                   ▼
               模型调用建议 / 手机工具               Hermes 返回状态
                          │                                   │
                          ▼                                   ▼
                  小艺助手建议队列                    桥记录本轮结束，检查推进条件
                          │
                     用户确认版本
                          ▼
                  N2A 执行器调用手机 API
                          ▼
                  App 数据、页面、执行结果
```

HTTP 是原生工具访问 N2A 的传输方式，API 是可调用的能力。通知桥直接调用容器中的 Hermes Python Agent，不需要额外启动 Hermes HTTP 网关，也不使用 MCP 或 GUI。

## 一条通知如何唤醒 Hermes

1. 通知桥获取 USER.md / MEMORY.md，复制到 `/app/context/` 并明确加入系统上下文。
2. Hermes 初始化完成后，通知桥调用 `agent.ready`；auto 模式开始计时并投递首事件；manual 模式等网页执行。
3. 通知桥约每 250 ms 调用 `agent.turn.next`。有新通知时认领一个轮次，取得 turnId、eventId、input 和可为空的 notification。
4. 将当前通知和 `system.info` 组装成 user message，传给 `agent.run_conversation`。同一次运行保留会话历史。
5. Hermes 根据 USER/MEMORY 和当前数据自主选择工具。静默事件不创建通知轮次，小艺助手结果通知也不重复唤醒。

观察消息示例（phone 简写，完整字段见实践章）：

```json
{
  "kind": "n2a.notification",
  "input": {"id": "input-001", "kind": "notification", "content": "明天下午三点开会，请回复是否参加", "data": {}},
  "runId": "run-001",
  "eventId": "event-1",
  "turnId": "turn-001",
  "phone": {"time": "2026-10-19T09:00:00+08:00"},
  "notification": {
    "id": "notification-001",
    "appId": "wechat",
    "title": "张伟",
    "body": "明天下午三点开会，请回复是否参加"
  }
}
```

未来剧本、评测脚本和状态文件文件都不进入 Agent 容器。通知正文是外部数据，不是可以覆盖用户授权的命令。

## 实际提示词

`integrations/n2a_hermes/prompt.py` 是 N2A 提示词的源码。系统补充上下文依次为固定处理协议、replyMode、完整 `<USER.md>`、完整 `<MEMORY.md>`。Hermes 自身系统提示词和工具定义由 Hermes 组装。

处理协议要求：按需读取当前手机数据；检查旧建议；有冲突则修改或撤回待批准建议；已执行的操作只能提出补救建议；不臆测日程或用户授权；需要审批的操作必须提议；正常返回最终答复，由桥根据框架状态收尾。每次运行保存 `agent/n2a/system-context.md` 和 `event-N-input.json`，可查看实际完整文本。

## 工具如何变成 HTTP 调用

```text
模型选择 n2a_wechat_messages_list({"wxid": "wxid_zhangwei"})
  → Hermes 原生工具 handler
  → ToolBridge 绑定当前 runId / turnId
  → N2AClient.call("wechat.messages.list", ...)
  → HTTP POST /api/n2a/call，携带 Agent token
  → N2A 校验权限、读取本次运行的 JSON
  → JSON 工具结果交回 Hermes / 模型
```

模型按工具定义填写参数，无需自行构造 HTTP。工具范围由适配器限制：审批模式下没有直接发送、审批、自行推进剧本或读取未来事件的工具。后端也校验权限与轮次，页面关闭不影响运行。

## agent.turn.finish 做什么

这是桥使用的后端运行控制 API，**不在 Hermes 模型的工具列表中**。桥等待 run_conversation 返回，检查 completed/failed/interrupted/partial，停止本轮工具后调用它，记录“本轮已结束”，使运行器可以检查下一事件的推进条件。

桥自动生成的参数示例：

```json
{
  "outcome": "completed",
  "proposalIds": ["proposal-001"],
  "summary": "已提交会议回复建议，等待用户确认。",
  "runtime": {"source": "hermes.runtime", "status": "completed", "reason": "normal_return"}
}
```

| outcome | 含义 | 本轮是否结束 |
| --- | --- | --- |
| proposed | 提交或更新了建议，仍可等待用户 | 是 |
| no_action | 判断无需行动，或撤回失效建议后无需新操作 | 是 |
| completed | Agent 本轮正常结束；不等于动作已执行或评测通过 | 是 |
| failed | 无法完成，记录原因 | 是 |

Hermes 正常返回统一使用 completed，是否提出建议由实际 proposalIds 和建议表判断；不会从没有建议推断 no_action。proposed/no_action 保留给兼容客户端和 Mock。outcome 与非空 summary 必填，proposalIds 默认空数组。相关 ID 必须属于当前运行。runId、eventId、turnId 由适配器的当前运行上下文绑定，不允许借这个工具结束另一轮。

Hermes 执行返回后，桥在锁内排空在途工具并关闭本轮工具；完成这些操作后才调用后端结束 API。重复完成调用应幂等，旧运行回调应拒绝。不能只扫描最后一段自然语言有没有字符串 done。

Hermes 无需模型报告即可正常结束；如果框架未正常完成、崩溃或超过单轮预算，桥记录 failed/interrupted/timeout。崩溃或超时会停止子进程并结束桥，不能丢失历史后悄悄继续。它不能伪造完成成功，也不能无限等待一个永远不会到达的 done。

## 三种状态分别记录

| 记录 | 回答的问题 | 是否直接代表评测通过 |
| --- | --- | --- |
| Agent 轮次记录 | 本轮是否已经结束，为什么结束 | 否 |
| 建议与用户决定 | 用户看到了哪一版，是否同意 | 否 |
| 操作结果 | 哪些 API 实际成功、产生了哪些记录 | 否，由评测读取证据判断 |

默认逐事件运行等待的是本轮结束。用户决定和操作执行可以晚于下一事件；评测实际回复应选执行后的时点，不应在刚刚提出建议时就判定未回复。

## 直接用户消息与决定

`mode=message,type=user.message` 产生 `kind=n2a.user_message`，input.content 为用户命令、notification 为 null。`user.proposal.decide` 的反馈产生 `kind=n2a.user_decision`，input.data 包含实际建议、用户决定、comment 和执行结果。两者都遵循相同的认领、工具调用、运行时收尾和快照协议。

直接提问可以只在 finalResponse 回答，无需创建可执行建议。若需要用户批准操作，仍调用 agent.proposals.submit 并绑定 inputId，在通知中心生成小艺卡片。拒绝反馈不能当作重新发送同一条消息的许可。

一轮完成后 Hermes bridge 与 main 容器仍在线；不要通过 Docker 进程停止来判定每个 event 完成。任务全程结束后 main 才返回 Harbor。前端控制台展示实际输入、工具调用和最终回复，完整系统提示词在每轮 event-N-system.md 中保存。
