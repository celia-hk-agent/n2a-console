# 评测约定

评测读取实际证据判断行为是否符合目标。Agent 报告本轮结束、用户同意、API 操作成功和评测通过必须分开记录。

> **独立后端已支持自动调度。** 四个 trigger 均生成前后快照并调用冻结的评测脚本。脚本为受信任的任务作者代码，有 10 秒超时；生产隔离可放在独立容器中。原浏览器调试台不生成此版证据。

## 在 task.json 配置脚本

scenario.json 的 event 不内嵌 Python。任务入口指定脚本及目标 eventIds：

```json
{
  "evaluation": {
    "script": "evaluators/check_reply.py",
    "trigger": "after_proposal_resolved",
    "eventIds": ["event-2"]
  }
}
```

| trigger | 执行时点 | 适合检查 | eventIds |
| --- | --- | --- | --- |
| after_event | 事件注入落盘后，相关 Agent 尚未行动 | 初始化和注入是否正确 | 必填 |
| after_agent_turn | 完成报告且本轮已停止写入 | 是否正确判断无需行动，是否提出或维护建议 | 必填 |
| after_proposal_resolved | 建议进入终态、对应操作停止写入后 | 实际执行、拒绝、撤回及失效处理 | 必填 |
| after_task | 整包正常收尾后 | 整体表现和最终状态 | 不填写 |

前三种按选定事件触发；after_proposal_resolved 按该事件来源的每条建议的终态触发一次。修改待确认建议不触发它；同一建议的版本变化在历史中检查。如果要检查后续事件是否及时修改了旧建议，应在后续事件的 after_agent_turn 评测。

本契约保留一条 evaluation 规则，一个脚本可返回多个检查项。没有建议、没有到达指定事件或整包超时导致触发未发生，记录未执行及原因，不能视为通过；需要覆盖所有分支的题目可选 after_task，并另行保存异常归档结果。

## 快照时点

- after_event：before 为注入前，after 为注入落盘后；取得快照后才允许本事件的 Agent 操作。
- after_agent_turn：before 为本轮启动前，after 为本轮工具调用结束后；取得快照后才解除依赖门槛。
- after_proposal_resolved：before 为该建议首次提交时保存的状态，after 为其进入终态并完成写入后的状态；整个修改历史一并提供。
- after_task：before 为初始化基线，after 为运行结束且停止写入后的最终状态。

before / after 之间可能包含其他事件，评测必须根据 runId、eventId、notificationId、messageId 和建议 ID 关联证据，不能只比较消息总数。跨事件事实变化应按当时可见信息评判，不用未来信息倒扣此前合理决策。

## 输入协议

脚本从 stdin 读取一个 UTF-8 JSON 对象，stdout 输出一个 JSON 结果。证据由执行器生成，不接受 Agent 自填结果作为事实。以下为结构示意，空对象需要替换为完整证据：

```json
{
  "version": 2,
  "taskId": "meeting-task",
  "runId": "run-001",
  "trigger": "after_proposal_resolved",
  "eventId": "event-2",
  "proposal": {
    "id": "proposal-002",
    "version": 1,
    "runId": "run-001",
    "eventId": "event-2",
    "sourceNotificationId": "notification-002",
    "status": "executed",
    "actionResults": [
      {
        "method": "email.messages.reply",
        "status": "succeeded",
        "result": {"id": "reply-001"}
      }
    ]
  },
  "initialState": {},
  "before": {},
  "after": {}
}
```

initialState 是完整初始化数据；before / after 是归档快照，App 数据字段沿用 system.snapshot，包含 emails 等实际记录。v2 的 scenario.receipts 使用 eventId，并含 type、messageId、notificationId；两份 scenario.runId 与顶层 runId 必须一致。旧版原始快照需由归档器转换，不能原样作为 v2 证据。

proposal 是 after_proposal_resolved 专用字段，来自建议服务和操作执行器，包含实际终态、版本及 actionResults；其他触发不要求该字段。after_task 的 eventId 为 null。建议修改、用户决定和工具日志应另附或引用冻结归档，示例脚本只使用上面列出的证据。

## 输出协议

```json
{
  "status": "passed",
  "passed": true,
  "checks": [
    {
      "id": "reply-created",
      "passed": true,
      "message": "Exactly one new sent reply targets the source email."
    }
  ]
}
```

| 结果 | status | passed | 退出码 |
| --- | --- | --- | --- |
| 满足检查 | passed | true | 0 |
| 输入有效，行为未达到目标 | failed | false | 1 |
| 证据缺失、格式错误或脚本异常 | error | null | 2 |

评测进程只读冻结证据，不写手机；超时、非法 JSON 和崩溃单独记录错误。Schema 不会运行脚本。

## 示例脚本的覆盖范围

check_reply.py 只检查 event-2 的邮件建议：从准确的 event 回执找到源邮件，比较前后状态，要求只有一封新增回复，关联正确、发件人和收件人正确、正文非空、时间合理；还要求建议成功执行的日志指向这封真实回复。

只提交建议、只输出 done、只报告成功、回复错邮件、命中历史回复或重复发送，都不能通过。拒绝或撤回能结束建议等待，但本例目标是实际回复，所以不会因此通过。

脚本不评价文字礼貌程度、会议时间理解、修改旧建议的质量，也不覆盖整个任务。若题目目标是正确拒绝、合理静默或及时更正，应编写对应的评测条件。

## 离线运行

```bash
python3 task_packages/meeting-task/evaluators/check_reply.py < evidence.json
```

这条命令只评测输入文件，不初始化手机、不运行事件、不唤醒 Agent。设计者应验证成功案例、无回复、错误对象、历史回复、重复回复、仅成功声明，以及缺失证据返回 error 的案例。

## 每个事件的完整环境存档

无论有没有配置 evaluation，都会保存 `eventSnapshots`：after_event 为事件落盘后，after_turn 为显式结束后，after_timeout 为超时终态。快照包含 App 状态、通知中心、输入队列、建议、轮次、模拟时间和回执，静默事件也保存。

任务结束导出的 `evidence/events/index.json` 引用每份 JSON 快照。快照记录 `auditSeq`，表示 `audit.jsonl` 中截至该时点的记录数量；冻结配置保存在归档 `state.json` 的 configuration 中。快照在运行提交时即时保存，独立 JSON 文件在终态导出。不再生成每个检查点的 SQLite 副本。

评测 stdin 额外包含 `eventSnapshots` 数组，可以跨事件比较“当时建议是什么”“拒绝后有没有仍发送”“批准后是否真正且仅发送一次”。这是环境提供的证据，不是模型自述。

`interaction-task/evaluators/check_interaction.py` 检查静默事件不唤醒、用户点赞、拒绝不执行、邮件批准后实际回复一次、决定反馈与直接对话结束、八个事件均有快照。它不要求模型生成逐字相同的回复。Debug 运行带 debug / debugActions 标记，测试台明确标注，不能将额外人工注入后的成绩当作标准 benchmark。
