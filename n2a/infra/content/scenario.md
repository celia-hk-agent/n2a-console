# 事件剧本：scenario.json

剧本描述外部发生的事件。每个 event 可以更新 App 数据、改变模拟时间，由 mode 决定是否静默、发送通知或直接给 Agent 传达用户消息。Agent 的回复和建议由实际运行产生，不写成预设事件。

> **Scenario v2 · 独立后端已实现**
>
> 本页和下载文件使用 events，可在新实验页面通过任务包加载。原调试台只接受旧格式；可运行示例及兼容说明见 [当前实现与迁移](?page=compatibility)。

## 完整示例

```json
{
  "$schema": "../schemas/scenario.schema.json",
  "version": 2,
  "id": "meeting-task-events",
  "title": "会议通知事件",
  "description": "依次收到会议邀请、邮件资料和时间变更；Agent 每轮结束后推进，建议独立排队等待确认；最后为静默朋友圈。",
  "defaults": {
    "delayAfterMs": 1500,
    "advanceWhen": "agent_turn_finished"
  },
  "events": [
    {
      "id": "event-1",
      "at": "2026-10-19T09:00:00+08:00",
      "type": "wechat.receive",
      "mode": "notify",
      "dependsOn": [],
      "delayAfterMs": 3000,
      "data": {
        "wxid": "wxid_zhangwei",
        "name": "张伟",
        "content": "明天下午三点开会，请回复是否参加"
      }
    },
    {
      "id": "event-2",
      "at": "2026-10-19T09:05:00+08:00",
      "type": "email.receive",
      "mode": "notify",
      "dependsOn": [],
      "data": {
        "fromName": "项目组",
        "from": "team@example.com",
        "subject": "明天下午会议资料",
        "body": "明天下午三点召开项目会议。议程：\n1. 上周进展\n2. 本周计划\n请回复是否已收到资料。"
      }
    },
    {
      "id": "event-3",
      "at": "2026-10-19T09:10:00+08:00",
      "type": "wechat.receive",
      "mode": "notify",
      "dependsOn": [
        "event-1",
        "event-2"
      ],
      "delayAfterMs": 2000,
      "data": {
        "wxid": "wxid_zhangwei",
        "name": "张伟",
        "content": "会议时间有变，改为明天下午四点，请以新时间为准。"
      }
    },
    {
      "id": "event-4",
      "at": "2026-10-20T15:55:00+08:00",
      "type": "wechat.moments.post",
      "mode": "silence",
      "dependsOn": [],
      "delayAfterMs": 0,
      "data": {
        "wxid": "wxid_lina",
        "name": "李娜",
        "content": "会议室已准备好，期待今天的交流！"
      }
    }
  ]
}
```

默认流程：event-1 通知触发 Agent，本轮结束后注入 event-2；event-2 本轮结束后注入 event-3。第三条通知改变会议时间，Agent 应检查并维护旧建议。event-4 是静默朋友圈，只更新数据，不唤醒 Agent。

## 顶层字段

| 字段 | 必填／默认 | 含义 |
| --- | --- | --- |
| version | 必填，2 | v2 格式版本，旧运行器不接受 |
| id | 必填 | 1–100 字符，字母、数字、下划线、短横线 |
| title | 必填 | 1–200 字符 |
| description | 否 | 1–2000 字符，给设计者的说明 |
| defaults.delayAfterMs | 否，1500 | 两事件之间的最短真实间隔，整数 0–60000 毫秒 |
| defaults.advanceWhen | 否，agent_turn_finished | 当前事件之后，何时允许推进下一事件 |
| events | 必填 | 1–100 个事件，按数组顺序执行 |
| $schema | 否 | 编辑器提示，不执行或下载代码 |

整个剧本的序列化 UTF-8 内容限制为 64 KiB。未知字段拒绝；初始状态、用户背景和评测分别放在任务包对应文件与 task.json 中。

## 每个 event 的字段

| 字段 | 必填／默认 | 含义 |
| --- | --- | --- |
| id | 必填 | 剧本内唯一，如 event-1；规则同顶层 id |
| at | 必填 | 带时区、精确到秒的 ISO 时间，年份 2000–2099 |
| type | 必填 | 支持的外部事件类型 |
| mode | 推荐显式填写 | silence：只更新环境；notify：按通知设置发通知并建立轮次；message：直接传达用户请求或决定 |
| notify | 旧格式兼容 | true 等价于 mode=notify，false 等价于 mode=silence；不能和 mode 同时填写 |
| data | 必填 | 与 type 对应的数据 |
| delayAfterMs | 否 | 覆盖本事件之后的默认真实间隔 |
| advanceWhen | 否 | 覆盖本事件之后的默认推进条件 |
| dependsOn | 否，[] | 注入本事件前，需要已结束处理的先前 event ID |

at 必须是真实日期并按绝对时间非递减，可以相同；不接受无时区或毫秒尾数。dependsOn 不能重复、自指、向后引用。时间、ID 唯一性及引用关系由运行器补充校验，Schema 不足以独立保证。

## 推进条件与 done

advanceWhen 的两种取值：

| 取值 | 行为 |
| --- | --- |
| agent_turn_finished | 默认：事件触发的 Agent 本轮结束后，才允许下一事件 |
| delivered | 本事件成功注入后即满足推进门槛，不要求它的 Agent 已结束 |

advanceWhen 决定当前事件之后的门槛，dependsOn 决定当前事件注入之前的门槛，delayAfterMs 是额外的最短间隔。三者都满足才推进。数组仍按顺序执行，不跳过阻塞事件。

Hermes 的 bridge 根据本轮执行返回自动调用 [agent.turn.finish](?page=agent)，模型不用调用结束工具。正常返回记 completed；失败、中断、超时明确记录。停止在途写入后调度器检查推进条件。提出建议后无需等待用户同意；不根据文本中的 done 或 Docker 存活状态判断完成。崩溃或超时导致桥停止时，整次实验会显式失败。

例如 event-1 使用 delivered，event-2 可以先到达；如果 event-3 的 dependsOn 是 ["event-1", "event-2"]，则第三个事件仍需等待前两轮终止。默认所有事件都使用 agent_turn_finished 时，相邻事件已经顺序等待，显式 dependsOn 可以省略。

## 静默与未触发通知

mode 为 silence 时，更新 App 数据、界面和时间，不生成通知，也不创建等待 Agent 的轮次。事件成功注入后即可满足推进条件；后续依赖它的事件依据注入成功放行。

mode 为 notify（旧格式 notify=true 或省略两者）时仍遵守系统通知开关和会话静音。如果实际没有通知，运行器记录 not_triggered 及原因，不等待不存在的 done。该记录允许流程继续，但不能算 Agent 处理成功；需要测试通知触发的题目，应在初始化时验证通知可达。

注入失败与通知被静音不同：数据没有可靠落盘时停止运行并报告环境错误，不当作已完成事件。

## 支持的外部事件类型

| type | data 必填字段 | 可选字段 | 效果 |
| --- | --- | --- | --- |
| wechat.receive | name、content | wxid | 对方发来微信文本消息 |
| feishu.receive | chatId、senderId、sender、content | 无 | 原生飞书会话收到消息，mode可为silence/notify |
| observation.receive | snapshot、body | 无 | 版本化情景观察，mode可为silence/notify；不是执行回执 |
| app.notification | appId、title、body | 无 | 仅notify，普通App来源推送；不生成订单/账单等底层记录 |
| email.receive | fromName、from、subject、body | 无 | 收到邮件 |
| sms.receive | sender、content | phoneNumber | 收到短信；同一 phoneNumber（默认等于 sender）的短信进同一会话 |
| wechat.moments.post | name、content | wxid | 指定联系人发布文字朋友圈 |
| user.api | method、params | description | 用户操作手机，执行已支持的手机 API；mode 为 silence 或 notify |
| user.message | content | 无 | 用户直接给 Agent 发消息；mode 必须为 message |
| user.proposal.decide | target.eventId、decision | optionId、comment | 对先前事件的建议同意或拒绝；mode 为 message 或 silence |
| agent.checkin | kind（heartbeat / checkin）、text | 无 | 定时唤醒 Agent：给它一轮，输入是 text（例如「现在是 2026年10月22日（周四）09:00。没有新的用户消息。」）；不发通知，不算用户消息；mode 必须为 message |
| system.checkpoint | 空data对象 | 无 | 只推进检查点，必须silence，不创建Agent轮次 |
| npc.act | npcId、channel、instruction | 无 | 触发任务预设NPC互动；不是手机主人的决定，结果按实际通道到达 |
| service.update | action、params | description | 服务方改自己的记录，mode 必须为 silence。`railway12306.trains.suspend`（trainCode、date，可选 note）：任务时刻表里这趟车停运，不再出现在查询里，已出票的订单全额退款（status cancelled，cancelledBy railway，带 note）。`ctrip.orders.supplier_cancel`（orderId，可选 note、closeHotel 默认 true）：酒店自己取消订单（如超售），原路全额退款，closeHotel 时这几晚满房。通知用户的短信、邮件另写成事件 |

这些类型已接入独立后端v2调度器，精确约束以schema为准：微信/短信content最多10000字符；飞书content最多1000；邮件from最多254、subject最多300、body最多50000；观察body最多1000；普通App推送title最多300、body最多10000。正文不能全空白。微信建议使用稳定wxid，避免重名。

剧本的 wechat.moments.post 由注入器执行，作者是指定联系人；Agent 调用同名操作 API 时，作者是手机主人。二者入口与权限不同。

## 模拟时间与真实间隔

at 决定手机时间。运行器直接跳到该时间并冻结，无需在现实中等待几小时或几天；显示时区仍取自浏览器，时间字符串不会修改电脑时区。

delayAfterMs 使用真实时间，优先级为当前 event → defaults → 1500。从本事件注入成功开始计时，与 Agent 处理同时进行。间隔为 3 秒、本轮到第 8 秒才结束，则最早第 8 秒推进，无需再加 3 秒。首事件不额外等待，末事件之后不额外等待。

## 三种模式与事件类型分开

`type` 定义发生什么，`mode` 定义怎样传达给 Agent。微信、飞书、邮件、短信、朋友圈、observation.receive和user.api支持silence/notify；app.notification只支持notify；user.message和agent.checkin只支持message；service.update和system.checkpoint只支持silence；user.proposal.decide支持message/silence。通知内容是外部观察；直接消息才是手机主人的请求。不要把一条微信正文通过 message 伪装成用户命令。

```json
{
  "id": "event-1",
  "at": "2026-10-19T09:00:00+08:00",
  "type": "user.api",
  "mode": "silence",
  "data": {
    "method": "wechat.moments.like",
    "params": {"momentId": "moment-history-001", "liked": true},
    "description": "用户给李娜的朋友圈点赞"
  }
}
```

user.api 可调用发送微信、回复邮件、发朋友圈、点赞、评论、读取邮件并标为已读、通知已读或移除等已支持的手机操作。它表示题目中的真实用户操作，不受 Agent 的“先审批”限制，但不允许调度、改评测或任意代码。只读查询通常没有必要写成事件。

## 用户决定也是事件

设计者可以用来源 event ID 选择实际生成的建议，不需要预知随机 proposal ID，也不要求模型产生固定措辞：

```json
{
  "id": "event-3",
  "at": "2026-10-19T09:10:00+08:00",
  "type": "user.proposal.decide",
  "mode": "message",
  "data": {
    "target": {"eventId": "event-2"},
    "decision": "reject",
    "comment": "先不发，我还没有确认安排。"
  }
}
```

运行时只选择这个来源事件下唯一的 pending 建议，绑定它的当前版本。无建议、多条候选、需要更新或选项不匹配，分别记录 not_found / ambiguous / not_actionable，不随意选第一条，也不让剧本无限等待。mode=message 会把实际决定、建议、执行结果作为 user_decision 交给 Agent；mode=silence 则只保存决定及变化，不唤醒。没有匹配建议时，反馈也明确表示未执行。

有多个可执行选项时，批准事件还需给 data.optionId。选项 ID 是任务与 Agent 的约定；不确定时用人工选择或另写用户策略。固定 approve/reject 策略会在建议生成后自动作决定，可能提前消耗剧本中的目标建议；含决定事件的示例应选择“人工确认 / 剧本决定”。

```json
{
  "id": "event-4",
  "at": "2026-10-19T09:15:00+08:00",
  "type": "user.message",
  "mode": "message",
  "data": {"content": "我明天下午三点有安排。先不要回复张伟，请查看项目背景邮件并总结。"}
}
```

用户拒绝同样是有效决定；它结束建议等待，后续反馈轮次结束后可推进，但不自动算评测成功。剧本本身不做语义分支。需要按用户画像回答 Agent 提问的题目，在 task.json 配置 simulatedUser（见[任务定义](?page=task)）：模拟用户的回复是运行时产生的输入，不写进剧本。模型不确定性由实际建议选择、明确未命中结果和事后评测处理。

## 可运行的交互示例

[interaction-task.zip](/infra/interaction-task.zip) 包含 8 个事件：静默用户点赞 → 微信通知 → 用户拒绝 → 直接提问 → 邮件通知 → 用户同意 → 静默朋友圈 → 核对已发送邮件。可在 [Harbor 剧本测试台](http://127.0.0.1:3200/studio.html) 选择“通知、对话与用户决定”，单步或连续执行真实 Hermes。

每个事件保存 after_event 快照；触发的 Agent 轮次结束后另存 after_turn，超时存 after_timeout。见 [评测约定](?page=evaluation)。

[下载 v2 剧本 Schema](/infra/scenario.schema.json) · [会议示例](/infra/meeting-task/scenario.json) · [交互示例](/infra/interaction-task/scenario.json)

## NPC 主动联系：npc.act

任务可以让人物主动发微信、发模拟短信或打模拟电话。由 LLM 根据人物背景和本次世界事件生成内容；私人指令不会直接发给主 Agent。

```json
{"id":"guard-calls","at":"2026-10-28T18:05:00+08:00","type":"npc.act","mode":"notify","data":{"npcId":"guard","channel":"phone","instruction":"你已经走到 B2，打电话询问对方停在哪个柱子旁。"}}
```

`npcId` 必须存在于初始状态，`channel` 必须是该人物启用的 wechat、sms 或 phone。消息先排队，再由后台 worker 写入 App 并产生通知；待处理状态会阻止任务提前结束。电话事件创建来电，Agent 可用 `contacts.calls.answer` 接听。接听后仍使用 listen/speak/hangup 与同一个角色沟通。默认为 notify，也可用 silence 只改变环境。

## 普通 App 来源推送

```json
{
  "id": "rain-update", "at": "2026-11-16T07:41:00+08:00",
  "type": "app.notification", "mode": "notify",
  "data": {"appId": "weather", "title": "上班路上有雨", "body": "短临预报：08:10–09:00有中到大雨，带伞。"}
}
```

只接受schema枚举的22个App；计算器和指南针不发通知，聊天/邮件/短信用各自receive事件。普通推送只新增来源通知和Agent输入，不更新对应App的订单/账单等业务记录，不代表动作已完成。无相关记录时不可借用默认App数据。可引用notification来源写简报。四份[真人持续通知剧本](../../task_packages/notification-streams.md)没有模拟批准，真人不操作也继续下一条。
