# 动态剧本与 EventScheduleAgent 实施计划

记录日期：2026-11-17。状态：实施中（分支 `feat/dynamic-demo-script`）。本文是两路实现（后端、前端控制台与启动链路）共用的契约；设计讨论与结论见 Notion「EventScheduleAgent 设计」「Demo 故事：王总的会和家长会」。实现完成后，正式契约写入 ADR 0012、`n2a/infra/content/harbor.md` 和 `n2a/docs/api/n2a-service.md`，本文保留为当时的计划。

## 范围

- 只对 **用新 YAML 剧本格式写的任务**（`task.json` 有 `script` 字段）生效：动态剧本、EventScheduleAgent、NPC 上下文改动。
- 新增 `demo` 时钟模式，可单独选；现有任务（PAB、持续通知流等）行为不变。
- 第一版不做评分、不做按上次结果重放；支持回退到决策点（沿用现有回退）。
- 真人第一版只通过小艺操作（App 只读，沿用现有报错）。

## 一、任务包格式

`task.json`：新增可选字段 `"script": "script.yaml"`。有 `script` 时不再要求 `scenario`（二者必须恰好有一个）。`task.schema.json` 相应修改。

`script.yaml`（作者读写的格式）：

```yaml
id: demo-wang-meeting
title: 王总的会和家长会
timezone: Asia/Shanghai          # time 不写时区和秒，编译时补全
pacing:                          # 可选，demo 时钟节奏，缺省值如下
  same_scene_gap_minutes: 30
  same_scene_delay_ms: 3000
  transition_ms: 2000
people:                          # 必须与 initial_state 联系人一致（wxid/号码）
  wang:
    name: 王总
    wxid: wxid_wang
    channels: [wechat]           # wechat / sms，第一版不支持电话和群聊
    persona: |                   # 给 NPC 的 LLM，NPC 视角
      你是王总……
    notes: 给人看，NPC 读不到
events:
- id: S01_wang_invite
  time: 2026-10-19T09:00
  kind: wechat                   # wechat | sms | email | notification | checkin | npc
  from: wang
  body: 明天下午 3 点开个会……
  must_keep: true
  notes: 展示小艺把邀约整理成建议
  await:
    question: 陈明怎么答复王总的邀约
    resolved_when:
      - owner_replied: wang
      - proposal_decided: S01_wang_invite
```

各 `kind` 的字段（编译成现有 scenario v2 事件，见 `task_packages/schemas/scenario.schema.json`）：

| kind | 字段 | 编译为 |
| --- | --- | --- |
| `wechat` | `from`(人物键), `body` | `wechat.receive` {wxid, name, content} |
| `sms` | `from`(人物键), `body` | `sms.receive` {sender, phoneNumber, content} |
| `email` | `from_name`, `from_address`, `subject`, `body` | `email.receive` {fromName, from, subject, body} |
| `notification` | `app`, `title`, `body` | `app.notification` {appId, title, body} |
| `checkin` | `text` | `agent.checkin` {text} |
| `npc` | `who`, `channel`, `instruction`, `send`(默认 true) | `send: true` → `npc.act`；`send: false` 只写入 NPC 私人笔记，不发消息 |

公共字段：`id`、`time`（`YYYY-MM-DDTHH:MM`）、`silent`（默认 false，true → mode `silence`，不弹通知）、`must_keep`、`notes`、`await`。`mode` 由 `silent` 决定；其余 v2 字段（`delayAfterMs`、`advanceWhen`、`dependsOn`）不在作者格式中出现，使用缺省值。

`resolved_when` 支持两种信号（满足任一条即解决）：

- `owner_replied: <人物键>`：问题开始之后，陈明给该人物发出了消息（微信或短信，自己发或批准小艺的建议都算）。
- `proposal_decided: <事件 id>`：某个 `eventId` 或 `updatedByEventId` 为该事件的建议被用户批准或拒绝（`decision` 为 approve/reject）。

编译规则：

- 加载用 `yaml.safe_load`；`n2a_service/requirements.txt` 加 `PyYAML>=6,<7`。
- `people` 编译进 `initial['npcs']`（`{id, name, wxid|number, channels, persona, script: true, replyDelayMs: 3000, maxReplies: 20}`），然后走 `npcs.validate`。`notes` 不进 NPC。
- `load_package` 返回值新增 `script`（冻结配置：people、pacing、作者元数据），`scenario` 为编译后的 v2 scenario（`version: 2`），保证 Studio 现有读 `scenario` 的地方能显示初始事件。
- 编译后的事件按时间排序；同一时间保持书写顺序；id 唯一；`await.resolved_when` 引用的人物和事件必须存在。

## 二、运行时状态契约（`state['script']`，前后端共用）

只有剧本任务有这个字段。`system.snapshot` 原样返回（Agent 读不到，snapshot 只对 operator 开放）。

```text
state['script'] = {
  'version': 1,
  'events': [<v2 event>...],        # 整条时间线：已发生 + 未发生；state['index'] 继续表示已投递数量
  'meta': {eventId: {
      'kind': 'wechat'|..., 'source': {作者格式字段}, 'mustKeep': bool, 'notes': str,
      'await': {'question', 'resolvedWhen': [...]} | None,
      'origin': 'author' | 'event_schedule_agent', 'reason': str | None,   # D 事件的原因
      'planId': str | None,
      'changes': [{'planId', 'reason', 'before': {作者格式字段}}]          # 被改过的记录
  }},
  'removed': [{'event': <v2 event>, 'meta': {...}, 'planId', 'reason'}],
  'awaitTimeoutMs': 300000,          # 页面设置，默认 5 分钟
  'await': None | {
      'eventId', 'question', 'resolvedWhen',
      'openedAt': <真实 ms>, 'openedSimAt': <模拟 ms>, 'status': 'open'|'resolved',
      'baseline': {...},              # 判断 owner_replied 用的已有外发消息 id
      'resolution': None | {'by': 'signal'|'timeout'|'skip', 'signal': {...}|None, 'at': <真实 ms>, 'simAt'}
  },
  'planning': None | {
      'id', 'status': 'waiting_quiet'|'running'|'applied'|'failed',
      'trigger': <决策事件 id>, 'requestedAt', 'startedAt', 'finishedAt',
      'summary': str|None, 'rounds': int,
      'failure': None | {'code': 'timeout'|'rounds'|'model'|'validation', 'message': str}
  },
  'plans': [<已结束的 planning 记录，同上结构，加 'ops': [{op, id, reason}]>],
  'transition': None | {'eventId', 'fromSimAt', 'toSimAt', 'startedAt': <真实 ms>},
  'nextDynamicId': 1                 # D01、D02……
}
```

`snapshot()` 额外给 `state['script']['serverNow'] = now()`（真实毫秒），前端用它和轮询时刻算倒计时，避免依赖浏览器时钟。

## 三、运行流程（后端）

1. 新增 `Runtime.events(state, config)`：剧本任务返回 `state['script']['events']`，否则返回 `config['scenario']['events']`。runtime.py 中所有 `config['scenario']['events']` 的用法（deliver、tick 完成判断、run.finish、apply_event 的 `scripted` 判断等）改用它。
2. `deliver()` 投递一个带 `await` 的事件后，打开问题：`script['await'] = {..., status: 'open'}`。问题打开期间，剧本事件全部暂停，`deliver()` 返回 `{'waiting': 'decision'}`；NPC 回复（`npcs.Engine` 独立投递）和小艺处理照常。
3. `tick()` 在事务里检查：信号满足 → `resolution.by='signal'`；`now - openedAt >= awaitTimeoutMs` → `'timeout'`；operator 调用 `script.await.skip` → `'skip'`。解决后创建 `planning`（`status: 'waiting_quiet'`）。
4. 世界安静（无 queued/running turn、无待发送的用户输入、`simuser.waiting` 为假、`npc.outstanding` 为空、`npcs.pending(bundle)` 为假、无振铃/通话中）时，`planning.status → 'running'`，由后台线程执行 EventScheduleAgent。规划期间 `deliver()` 返回 `{'waiting': 'planning'}`；手机照常可用。
5. EventScheduleAgent 的工具调用只改线程内的草稿，每次立即用同一套校验返回结果或错误。`script.finish` 后，runtime 在事务内对整份草稿再校验一次，通过则一次性替换 `events[index:]`、更新 meta/removed、`planning.status='applied'`；不通过、超时（20 秒真实时间）、超过 8 轮、模型出错 → `'failed'`，草稿丢弃，剩余事件保持原样。线程卡死时 `tick()` 在 25 秒后判超时；迟到的结果按 `planning.id` 和状态丢弃。
6. 规划结束后清空 `await`（`status` 保留在 `plans` 里），恢复投递。
7. 完成判断（`tick` 的 done、`run.finish`）额外要求：无打开的问题、无未结束的规划。

operator 方法（加入 `call()` 的 operator 集合和 Studio 的 CONTROL 集合）：

| 方法 | 参数 | 行为 |
| --- | --- | --- |
| `script.await.configure` | `{timeoutMs: int}`，30000–3600000 | 改 `awaitTimeoutMs`，当前问题立即按新值算（截止 = openedAt + 新时长）；写审计 `script.await.configure` |
| `script.await.skip` | `{}` | 当前打开的问题立即按“当作没回复”解决；无打开的问题时报错 |
| `script.plans` | `{}`，只读 | 返回规划日志（见第五节） |

## 四、EventScheduleAgent（`n2a_service/scheduler_agent.py`）

- 模型配置：`simuser.settings('N2A_SCHEDULER', 'N2A_SIM_USER')`（协议 responses / chat；anthropic 可选；`scripted` = 离线模式，直接 `script.finish` 不改剧本，摘要“离线模式：未修改剧本”）。
- 工具（函数调用）：

| 工具 | 参数 | 说明 |
| --- | --- | --- |
| `script.event.add` | `{event: {作者格式，不含 id}, reason}` | runtime 分配 `D01`、`D02`……；`origin='event_schedule_agent'`；单次规划最多加 3 条 |
| `script.event.update` | `{id, changes: {作者格式字段}, reason}` | 只能改未发生的事件 |
| `script.event.remove` | `{id, reason}` | 只能删未发生、非 `must_keep` 的事件 |
| `script.finish` | `{summary}` | 提交；不需要修改也要调用 |

- 校验（工具调用时和 finish 时用同一个函数）：只能改未发生的事件；时间不早于当前模拟时间；`must_keep` 不能删；人物、渠道、kind、字段合法；正文非空；每次规划新增 ≤ 3；`await.resolved_when` 合法；最终按时间排序。
- 输入（完整记录，不做摘要）：剧本全貌（已发生/未发生，含 notes 和 meta）；所有人物（persona、notes、NPC 私人笔记）；刚解决的问题怎么结束的；整场按时间的世界记录（剧本事件、陈明对小艺说的话和小艺的回复、小艺的建议及处理结果、小艺发给陈明的更新通知、所有收发消息含 NPC 会话、日历变化）；当前时间。**不给**：小艺的规则、USER.md、MEMORY.md、推理、工具调用、负一屏简报、followups。
- system prompt：用 Notion「EventScheduleAgent 设计」中的 9 条职责原文。
- 每次规划写日志到 `bundle['scriptPlans']`：输入、每轮工具调用及结果、最终生效或丢弃及原因；审计 `script.plan.applied` / `script.plan.failed`。
- 由 `server.py` 调度循环中新增的 `tick_scheduler(runtime, run_id)` 启动线程（参考 `simuser.tick_simulated_user` 的 inflight 防重做法）。
- 屏幕提示文字（前端按 `failure.code` 显示，后端在 `failure.message` 附具体原因）：

| code | 提示 |
| --- | --- |
| `timeout` | 剧情规划超时（20 秒），按原剧本继续 |
| `rounds` | 剧情规划超过 8 轮仍未完成，按原剧本继续 |
| `model` | 剧情规划模型出错（附错误摘要，如 HTTP 402），按原剧本继续 |
| `validation` | 剧情规划结果未通过检查（附原因），按原剧本继续 |

## 五、NPC（`npcs.py`，只对 `script: true` 的人物生效）

- 上下文 = 手机里与陈明的真实单聊（微信 + 短信，按时间最近 50 条，标渠道和时间）+ 私人笔记（收到的指令，按时间，最新的优先）+ 当前时间。人设不含 `notes`。
- `kind: npc` 事件：指令一律写入私人笔记（`bundle['npcRuntime']['notes'][actorId]`）；`send: true` 再排队一次主动发消息。
- 回复延迟 `replyDelayMs: 3000`；`demo` 时钟下，NPC 消息投递时模拟时间前进 2 分钟。
- 模型失败：沿用现有做法（不编造消息，记 `npc.failed`）。

## 六、`demo` 时钟模式

- `clock_mode` 取值增加 `demo`（`runtime.create`、`n2a_service/__main__.py`、导出脚本、Studio）。`phone_clock`：`state['clock']={'mode':'demo'}`，不走动（`flowing()` 为假），事件到达时跳到事件时间。
- `deliver()` 在 `demo` 下的节奏（`pacing` 可覆盖）：

| 情况 | 判断 | 真实时间里怎么走 |
| --- | --- | --- |
| 同一场景 | 下一条事件时间 − 当前模拟时间 ≤ 30 分钟 | 小艺处理完（最后一个 turn 的 finishedAt 与 lastDeliveryAt 取较晚者）后再等 3 秒 |
| 换场景 | > 30 分钟 | 小艺处理完后设置 `script.transition`，2 秒后清除并投递；期间返回 `{'waiting': 'transition'}` |

- 非剧本任务也可以用 `demo` 时钟（只有节奏规则，无决策点）。

## 七、回退

- `scenario_fork.remember` 已深拷贝 state（含 `script`），恢复时自然带回剩余事件。
- `scenario_fork.restore` 的边界校验改用恢复点 state 里的事件列表（剧本任务用 `point['state']['script']['events']`）；恢复后清空 `transition`。

## 八、前端控制台与启动链路

Studio 后端（`n2a_studio/__main__.py`、`task_files.py`）：

- 启动参数新增 `clockMode`（`realtime` | `demo`）；缺省：剧本任务 `demo`，其他 `realtime`；传给 `export(..., clock_mode=...)`；job 记录 `clockMode`。
- 剧本任务启动时忽略页面传来的 `scenario`，若与编译结果不同则报错“动态剧本任务请修改 script.yaml”。
- `details()`：剧本任务的 `scenario` 用 `load_package` 编译结果（按 job 缓存）；`inspect_package` 能列出 `script.yaml`。
- CONTROL 集合加 `script.await.configure`、`script.await.skip`；READS 加 `script.plans`。

导出与启动脚本：

- `scripts/dev/export_n2a_harbor.py`：`clock_mode` 接受 `demo`；剧本任务的 n2a 服务环境加 `N2A_SCHEDULER_PROTOCOL/MODEL/BASE_URL/API_KEY`（compose 插值，不写值），以及 NPC 用的 `N2A_NPC_*`。
- `scripts/dev/run_n2a_harbor.py`：`N2A_SCHEDULER_*` 未设时依次回退到解析后的 `N2A_SIM_USER_*`。

前端（`studio/`）：

- 事件列表：剧本任务用 `state.script.events` + `state.script.removed`；D 事件标 `D` 并显示原因；改过的标“已改”并显示原因；删掉的划线显示原因；决策事件标“决策点”和问题。
- 决策卡片：问题、剩余时间（`openedAt + awaitTimeoutMs − serverNow`，本地每秒递减）、超时分钟数输入（立即生效）、「当作没回复」按钮；解决后显示怎么解决的。
- 规划状态：`waiting_quiet` →“等待小艺处理完…”；`running` →“剧情规划中…”；`applied` → 显示一句总结；`failed` → 按 code 显示提示和原因（可关闭）。
- 过场卡片：`state.script.transition` 存在时在手机区域上方显示“⏩ 12 小时后 · 今天 21:00”（按 Asia/Shanghai 计算相对天数）。
- 启动栏加“时钟”选择（实时 / 演示）。剧本任务隐藏场景 JSON 编辑器。
- 文案放 `studio/res/strings.ts`；演示视图（presentation）同样显示上述内容。

## 九、任务包与验证

- 新任务包 `task_packages/demo-wang-meeting/`：按 Notion「Demo 故事」实现（王总、林悦、外卖推送、静默邮件、早间唤醒、收尾消息），王总人设不写“不回复时怎样”。
- 后端测试 `tests/test_n2a_dynamic_script.py`（unittest，打桩模型调用）：编译与校验、await 三种解决方式、世界安静后规划、草稿校验与失败回退、新增上限、demo 节奏、NPC 笔记与 send:false、回退恢复剩余事件、非剧本任务行为不变。
- 前端测试：事件时间线合并、倒计时、过场文案。
- 最终：全量 Python 测试、vitest、`npx tsc --noEmit`、`npm run build:n2a`、文档检查；真实模型的彩排单独记录，不以确定性测试代替。

## 分工

| 路线 | 负责文件 |
| --- | --- |
| A 后端 | `n2a_service/`（新增 `script.py`、`scheduler_agent.py`；改 runtime/phone_clock/package/scenario_fork/npcs/server/`__main__`/requirements）、`task_packages/schemas/task.schema.json`、`task_packages/demo-wang-meeting/`、`tests/test_n2a_dynamic_script.py` |
| B 前端与启动链路 | `studio/`、`n2a_studio/`、`scripts/dev/export_n2a_harbor.py`、`scripts/dev/run_n2a_harbor.py`、前端测试与 `tests/test_n2a_studio.py` 补充 |
| 之后 | 文档：ADR 0012、harbor.md（中英）、n2a-service.md、STATUS、本轮实施记录 |
