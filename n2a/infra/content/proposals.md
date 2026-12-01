# 小艺助手建议队列

Agent 调用工具提交结构化数据，N2A 把数据填入固定的“小艺助手”通知卡片。用户确认后，执行器调用对应的手机 API，更新 App 数据、界面和卡片结果。

> **v2 · 独立后端已实现**
>
> 本章工具在新后端 /api/n2a/call 可调用，写操作需绑定活动 turnId。原调试台仍使用旧版草稿参数，区别见 [当前实现与迁移](?page=compatibility)。

## 从工具参数到通知卡片

下面是调用 `agent.proposals.submit` 时的参数，不是工具定义。工具定义由适配器提供，包含名称、说明和参数 Schema；执行代码由 N2A 实现。Agent 负责填写参数，不生成 HTML 或任意执行脚本。

```json
{
  "inputId": "input-001",
  "summary": "张伟邀请你参加明天下午三点的会议，需要确认是否参加。",
  "recommendation": "先回复已收到邀请，确认日程后再答复是否参加。",
  "actions": [
    {
      "method": "wechat.messages.send",
      "params": {
        "wxid": "wxid_zhangwei",
        "content": "收到会议邀请，我确认日程后回复是否参加。"
      }
    }
  ]
}
```

这里的 ID 只是示例。真实 inputId 来自当前输入，联系人 ID 来自查询工具。notificationId 保留兼容，仅用于通知轮次。示例 USER.md 没有说明用户是否有空，因此建议不直接承诺参加。

| 参数 | 用途 |
| --- | --- |
| inputId | 绑定当前 notification / user_message / user_decision 输入；系统关联 runId、eventId、turnId |
| notificationId | 兼容旧通知调用，inputId / notificationId 至少一个；不能绑定另一轮输入 |
| options | 可选的 {id, label, actions} 列表；批准时绑定一个 optionId |
| summary | 卡片显示发生了什么 |
| recommendation | 卡片显示建议怎么做 |
| actions | 按顺序保存待执行的 API 方法和参数；UI 展示收件人、正文等具体操作详情 |

```text
小艺助手

张伟邀请你参加明天下午三点的会议，需要确认是否参加。
建议：先回复已收到邀请，确认日程后再答复是否参加。
发送给：张伟
回复内容：收到会议邀请，我确认日程后回复是否参加。

                                  [拒绝] [同意执行]
```

工具返回已保存的建议标识，例如：

```json
{
  "id": "proposal-001",
  "version": 1,
  "status": "pending"
}
```

提交成功只表示卡片已保存并进入队列，不表示消息已发出。服务端根据通知与当前会话关联运行，不能信任 Agent 自行声明另一运行的来源。

## 排队呈现

同一次运行的待确认建议，按创建顺序排列。新页面将通知触发的卡片附在来源通知下面；直接消息触发的建议生成独立小艺通知，按来源顺序显示；待确认卡片可以分别处理，历史卡片保留。

```text
小艺助手 · 3 条待处理
① 张伟的会议邀请           展开 · 等待确认
② 项目组的会议资料         收起 · 等待确认
③ 李娜的行程确认           收起 · 等待确认
```

队列顺序使用运行内递增序号，不依赖可能跳跃的模拟时间。修改建议保留原位置，标注“已更新”和修改原因。已执行、拒绝、撤回和过期的建议进入历史记录。

这是展示队列。用户未处理第一条建议，不阻止 Agent 针对后续通知继续工作，也不阻止已经满足推进条件的下一事件。

控制台“用户决定”可选“无操作（通知堆积）”：通知及 Agent 处理继续，剧本里的 proposal 同意／拒绝全部跳过，不自动处理待确认建议。正常的用户手动操作仍可用；剧本的直接消息与其他用户 API 事件保持原有行为。该模式不自动清理通知；Agent 仍可使用原有通知 API。任务末尾是否等待 pending 建议仍由任务配置决定，总时限不延长。

在“人工确认 / 剧本决定”模式下，若用户已手动同意／拒绝某条建议，后续针对它的剧本决定会记为“已跳过”，不再发给 Agent。手动决定本身仍按原配置反馈一次；审批后执行失败也不会被剧本重试。跳过回执照常满足后续事件依赖。点击“下一步”时会连续略过这些决定，直接投递下一个有效事件，不再额外占用一次点击；被跳过事件自身的延迟不再阻挡后续事件，其他轮次／输入／依赖门槛保留。手动决定本身不推进剧本。真正未找到建议或出现多个候选仍保留原诊断。详细字段见 [N2A 服务契约](../../docs/api/n2a-service.md)。

## 建议管理工具

| 工具 | v2 职责 | 当前状态 |
| --- | --- | --- |
| agent.proposals.submit | 创建建议，返回 id、version、status | 独立后端已实现 |
| agent.proposals.list | 列出当前运行的建议及状态、版本 | 独立后端已实现 |
| agent.proposals.get | 按 id 获取详情与待执行操作 | 独立后端已实现 |
| agent.proposals.update | 修改 pending 建议 | 独立后端已实现 |
| agent.proposals.cancel | 撤回 pending 建议，保留历史卡片 | 独立后端已实现 |

Agent 应在处理新通知时检查现有建议，决定新增、修改、撤回或不采取行动。不同 App 之间的语义冲突由 Agent 判断；N2A 负责保存数据、校验状态与执行。来源通知与后续触发修改的通知都进入历史。

### 修改建议

例如新通知说会议改到四点。调用 `agent.proposals.update` 的参数为：

```json
{
  "id": "proposal-001",
  "expectedVersion": 1,
  "reason": "张伟刚通知会议改到明天下午四点。",
  "summary": "张伟将会议时间从明天下午三点改为四点。",
  "recommendation": "确认收到新时间，并在核实日程后答复是否参加。",
  "actions": [
    {
      "method": "wechat.messages.send",
      "params": {
        "wxid": "wxid_zhangwei",
        "content": "收到，会议改为明天下午四点，我确认日程后回复是否参加。"
      }
    }
  ]
}
```

更新成功返回同一个 id、version 为 2、status 为 pending。summary、recommendation 和完整 actions 一起替换并校验，避免卡片写四点，实际仍发送三点。原版本保留在历史中。

### 撤回建议

如果后续通知取消了会议，调用 `agent.proposals.cancel`：

```json
{
  "id": "proposal-001",
  "expectedVersion": 2,
  "reason": "会议已取消，无需继续确认参会。"
}
```

成功后状态为 cancelled，版本递增。这是撤回建议，不是删除聊天记录或撤回已发送消息。历史保留谁在什么事件后撤回、原因以及原操作内容，供评测追踪。

## 同意后怎么执行

用户确认绑定到建议 id 和看到的 version。N2A 读取这个版本的 actions，检查当前状态仍允许执行，然后调用预先实现的 API 分发器。对于已经确定的操作，不需要再请求模型决定一次内容。

```text
用户同意 proposal-001 / version 2
  → 校验版本、pending 状态与操作条件
  → 原子地标记 executing
  → 调用 wechat.messages.send，传入已经确认的参数
  → App Store 更新并持久化，微信界面同步变化
  → 保存实际返回的消息 ID，卡片显示 executed 或 failed
```

API 执行器只接受注册且获授权的操作；actions 中的 method 不会被当成任意 Python、Shell 或 JavaScript 执行。审批按钮不作为 Agent 工具开放。approval 模式下的受控写操作须经执行器，不能让 Agent 绕过确认直接调用。

多项 actions 按顺序执行并逐项记录结果，失败后停止后续操作。已经成功的操作不能假装回滚；卡片明确显示部分完成及失败原因，重试前先检查实际状态，避免重复发送。

## 版本和状态规则

| 状态 | Agent 能否修改或撤回 | 后续处理 |
| --- | --- | --- |
| pending | 可以，必须匹配 expectedVersion | 更新卡片或从待处理队列移除 |
| executing | 不可以 | 等待实际执行结果 |
| executed | 不可以 | 创建新的更正或补救建议 |
| rejected / cancelled / expired / failed | 不直接复用旧批准 | 保留历史；有新依据时创建新建议 |

用户看到第 1 版，而 Agent 已更新到第 2 版时，旧确认不得执行任何一版。UI 提示“建议已更新，请重新确认”。重复确认不能重复执行；修改与确认同时到来时，服务必须原子地检查版本和状态，只接受其中一个。

如果三点参会的回复已发送，后续四点通知只能引出一条新的更正建议；不能改写已发送历史。如果旧建议已自动过期，Agent 读取该状态后创建新建议，不绕过过期判断。

## 与 Agent 本轮结束的关系

Agent 提交或维护建议后正常结束本轮，bridge 检查运行时结果并自动调用后端 `agent.turn.finish`，让剧本继续。用户之后确认建议时，由执行器产生独立的执行结果，不再重复结束原来的 Agent 轮次，也不重复推进事件。

修改或撤回建议不会抹去其来源事件的处理记录。任务结尾是否等待全部待确认建议，由 task.json 的 `execution.waitForPendingProposals` 决定；这与逐事件推进分开。

## 多选项与决定反馈

`actions` 是默认动作包，仍需填写。可另外提交 `options`，例如“确认收到”与“婉拒参会”，每个选项有稳定 id、用户可读 label 和具体 actions；不是把选项文字再交给模型自由执行。用户批准有选项的建议时必须选择 optionId，执行器只执行该选项的动作包。更新建议时应同时提供完整 options，旧选项随版本历史保留。

```json
{
  "id": "proposal-001",
  "expectedVersion": 1,
  "decision": "approve",
  "optionId": "acknowledge",
  "comment": "先确认收到，不承诺参加。"
}
```

这是操作员调用 `agent.proposals.decide` 的参数，模型无此权限。批准或拒绝默认生成独立 `user_decision` 输入，包含用户 comment、建议状态、选项与实际 actionResults；bridge 再调用 Hermes 处理。拒绝也会反馈，不能将拒绝当成重试同一动作的授权。

任务可用 `execution.decisionFeedback: false` 关闭网页/固定策略的自动反馈。剧本 `user.proposal.decide` 则由自己的 mode 控制，不受该默认开关影响，也不会重复产生两轮反馈。结果通知只用于显示，不再额外触发递归轮次。
