# 初始环境：initial_state.json

**初始状态 v1 · 独立后端已支持加载。** 这个文件描述任务开始前已经存在的各 App 数据和设置，覆盖手机内 27 个用户 App。所有任务使用同一套工具集，初始数据不会限制模型能看到哪些 API。

它是方便设计者编写的初始化数据，不是原始 localStorage 导出，也不能直接传给现有 `__SIM__.setState`。初始化器需要先转换字段、补齐展示数据，再写入 App Store。

日历使用 `apps.calendar.events`：每项包含唯一 `id`、`title` 和带时区的 `startAt`／`endAt`，可附加 `reminderMinutesBefore`、描述和地点。起止时间转换为运行态 `calendarEvents` 中的 `startTs`／`endTs`。日历只有一个，无需指定账户；旧初始文件中的 `calendarAccount` 作为兼容元数据被忽略。日历允许预先存在未来安排；这与不能晚于初始化时间的历史消息不同。参考 [维修改期任务初始状态](/infra/repair-task/initial_state.json)。

## 完整示例

```json
{
  "$schema": "../schemas/initial-state.schema.json",
  "version": 1,
  "os": {
    "locked": false,
    "notifications": {
      "wechat": true,
      "email": true
    }
  },
  "apps": {
    "wechat": {
      "user": {
        "wxid": "wxid_xiaoming",
        "name": "小明"
      },
      "contacts": [
        {
          "wxid": "wxid_zhangwei",
          "name": "张伟",
          "alias": "张伟（同事）"
        },
        {
          "wxid": "wxid_lina",
          "name": "李娜"
        }
      ],
      "chats": [
        {
          "id": "wxid_zhangwei",
          "isMuted": false,
          "messages": [
            {
              "id": "history-001",
              "type": "text",
              "senderId": "wxid_zhangwei",
              "content": "下周的项目会议由我组织，确定时间后再通知你。",
              "at": "2026-10-18T17:00:00+08:00"
            },
            {
              "id": "history-002",
              "type": "text",
              "senderId": "wxid_xiaoming",
              "content": "好的，收到安排后我再确认能否参加。",
              "at": "2026-10-18T17:05:00+08:00"
            }
          ]
        }
      ],
      "moments": [
        {
          "id": "moment-history-001",
          "wxid": "wxid_lina",
          "content": "这周的项目资料整理好了。",
          "at": "2026-10-18T18:00:00+08:00",
          "likedBy": [],
          "comments": []
        }
      ]
    },
    "email": {
      "account": {
        "name": "小明",
        "address": "xiaoming@example.com"
      },
      "messages": [
        {
          "id": "email-history-001",
          "folder": "inbox",
          "fromName": "项目组",
          "from": "team@example.com",
          "to": "xiaoming@example.com",
          "subject": "项目背景资料",
          "body": "本邮件提供项目背景，正式议程稍后发送。",
          "read": true,
          "at": "2026-10-18T16:00:00+08:00"
        }
      ]
    }
  }
}
```

## 顶层与系统设置

| 字段 | 必填／默认 | 含义 |
| --- | --- | --- |
| version | 必填，1 | 初始化数据格式版本 |
| apps | 必填 | 至少提供一个受支持 App；字段名见 Schema 与下方全手机说明 |
| os.locked | 否，false | 初始化完成后是否锁屏；否则停留在桌面 |
| os.notifications.wechat | 否，true | 微信的系统级通知开关 |
| os.notifications.email | 否，true | 邮件的系统级通知开关 |
| $schema | 否 | 编辑器提示 |

模拟时间仅从 task.json 的 environment.initialTime 设置。v1 使用明确的 App 字段，不接受任意 OS 快照或未知 App 名称；设置 App 的模拟偏好位于 `apps.settings.preferences`，不会修改宿主机设置。

系统级开关允许通知不等于强制弹窗。会话静音、App 通知设置仍然生效。历史数据加载本身始终不弹通知。

## 微信字段

提供 apps.wechat 时，user、contacts、chats、moments 四项必须存在，列表可以为空。

| 对象 | 必填字段 | 可选字段／说明 |
| --- | --- | --- |
| user | wxid、name | 手机主人身份 |
| contacts[] | wxid、name | alias、isBlacklisted，默认未拉黑；members 表示群聊 |
| chats[] | id、messages | id 是聊天对象 wxid；isMuted 默认 false |
| chats[].messages[] | id、type、senderId、content、at | v1 的 type 固定 text |
| moments[] | id、wxid、content、at | likedBy 默认 []；comments 默认 [] |
| moments[].comments[] | id、wxid、content、at | wxid 是评论者 |

消息 senderId 为主人 wxid 时显示为自己发送；为该聊天对象的 wxid 时显示为对方发送。带 members（[{wxid, name}]，不含主人和群自身）的联系人是群聊：群里的消息可以来自主人或任一成员，成员不必是联系人；加载时给群消息补上 senderName，主人往群里发消息用同一个 wechat.messages.send。剧本暂不支持往群里注入消息，原版微信页面也没有群聊样式，只按普通会话显示。v1 不支持图片／文件消息。联系人和用户名称最多 100 字符；wxid 最多 200；消息、朋友圈正文最多 10000；评论最多 2000。

消息、朋友圈、评论的 id 使用字母、数字、下划线、短横线，最多 100 字符。初始记录应使用可读稳定 ID，例如 history-001，便于评测比较。新的运行时记录由 App 生成，不要求满足这个初始 ID 命名约定。

## 邮件字段

提供 apps.email 时，account 和 messages 必须存在。

| 字段 | 必填／默认 | 含义 |
| --- | --- | --- |
| account.name / address | 必填 | 手机主人的显示名与邮箱 |
| messages[].id | 必填 | 初始邮件的唯一 ID |
| folder | 必填 | inbox 或 sent |
| fromName / from / to | 必填 | 发件人显示名、发件邮箱、收件邮箱 |
| subject / body | 必填 | 主题最多 300 字符，正文最多 50000 字符 |
| read | 必填，boolean | 已读状态 |
| at | 必填 | 邮件发送时间 |
| replyTo | 否 | 如果是历史回复，引用同一初始数据中被回复邮件的 ID |

邮箱最多 254 字符，应是合法地址。收件箱邮件的 to 应等于 account.address；已发送邮件的 from 应等于 account.address。v1 不支持附件、抄送或多个邮箱账号。

## 引用与时间校验

初始化器必须在写入前完成以下语义校验，JSON Schema 不能单独完成这些检查：

1. 主人和联系人 wxid 不重复。chats[].id 必须引用已有联系人；每个联系人最多一个聊天。
2. 一条聊天消息的 senderId 必须是主人或该聊天对象。
3. 朋友圈作者、点赞者、评论者必须是主人或已有联系人；likedBy 不重复。
4. 消息 ID 在所有初始聊天中唯一；朋友圈、评论、邮件的 ID 分别唯一；replyTo 必须引用存在的初始邮件，不能自指或循环。
5. 所有 at 为真实日期、包含时区，且不得晚于 environment.initialTime；评论不得早于其朋友圈，回复不得早于源邮件。
6. 输入数组可以不排序。转换器按 at 排序；相同时间保留输入顺序。
7. 结构、内容或引用不合法时整包报错，不能只加载“有效的一部分”。

任务包中 USER.md 的姓名、微信 ID、邮箱应与这里一致。MEMORY.md 可记录过去的经验，但不能与 App 中已知事实无说明地冲突。

## 转成手机内部状态

| 作者提供 | 初始化器生成 |
| --- | --- |
| at：ISO 时间字符串 | timestamp：Unix 毫秒 |
| 联系人 wxid / name | 保留身份字段，观察页通过 ID 关联姓名 |
| chats[].id | 按 ID 关联联系人，不创建旧前端 Store 对象 |
| messages[] | 按时间升序保存 |
| moments[].wxid、评论 wxid | 保留作者引用，查询时按时间降序排列 |
| email.messages | 生成内部邮件记录，按时间降序排列 |
| os.notifications | 写入系统通知偏好 |
| os.locked | 保留初始锁屏配置；实验观察页不是完整锁屏模拟器 |

转换后的内容写入本次运行的 JSON 状态文件。Studio 将权威状态投影到隔离的原版 App Store，页面和 API 读取同一份服务端数据；原版独立手机会话不受影响。评测只使用服务端状态与证据。

## 保留原文件并追加照片

`apps.file_manager.nodes` 继续表示整体替换。只想加入剧情照片、保留相册已有内容时，使用 `appendNodes`：

```json
{"apps":{"file_manager":{"appendNodes":[{
  "id":"parking-photo","path":"/sdcard/DCIM/Camera/parking.jpg","name":"parking.jpg",
  "type":"file","mimeType":"image/jpeg","createdAt":1793181540000,"modifiedAt":1793181540000,
  "uri":"data:image/jpeg;base64,..."
}]}}}
```

这里的 base64 必须是真实图片字节。追加不会覆盖已有路径；目录必须已存在，或一同加入。未指定 `nodes` 时，基线包含原相册和其他虚拟文件。`gallery.media.list` 按最新创建／修改时间在前返回，最新照片不会因旧图片占据第一页而遗漏。挡车剧本采用此方式，USER.md 和 MEMORY.md 均为空。

## 重置与替换语义

每次新运行先建立干净基线，再应用初始数据。微信 contacts、chats、moments、email.messages 与日历 events **整体替换**，不与旧运行拼接；未提供的微信、邮件、日历使用默认身份和空内容列表。

新状态文件中的通知、建议、轮次和剧本进度均从空开始；旧运行的数据保留。历史加载不能调用会触发通知或自动回复的 receive/send 业务路径。

其余 24 个 App 从仓库默认数据初始化，运行态保存在 `phoneApps`。作者提供的顶层集合字段整体替换默认值，数组 `[]`、字典 `{}` 都表示清空；仅 `settings`、`preferences`、`user`、`userInfo` 对象递归合并，保留未指定字段。ID、可编辑字段类型及关键引用在创建运行前校验。原数据中的相对时间按初始模拟时钟展开。

## 全手机初始数据

支持的新增 App 为 `contacts`、`sms`、`notes`、`clock`、`browser`、`file_manager`、`gallery`、`calculator`、`calculator2`、`compass`、`settings`、`theme_store`、`weather`、`map`、`spotify`、`wechat_reading`、`bilibili`、`redbook`、`reddit`、`x`、`tencent_meeting`、`railway12306`、`alipay` 和 `ebay`。答题卡属于评测设施，不开放给模型。

例如，下列初始数据清空笔记、待办和短信，其他 App 保留手机默认内容：

```json
{
  "version": 1,
  "apps": {
    "notes": {"notes": [], "todos": []},
    "sms": {"conversations": [], "messagesByConversationId": {}},
    "clock": {"alarms": []}
  }
}
```

浏览器页面正文需要在 `apps.browser.pages` 提供快照。天气、地图路线、列车余票、音乐／视频与商品目录使用仓库快照，不进行实时联网查询；天气接口保留原始观测日期，不能把原页面按模拟日期展示的天气当成实时预报。大型只读目录随服务镜像冻结，运行清单保存数据哈希，避免每份事件快照重复复制。文件操作限定在虚拟 `/sdcard`，不读写宿主机文件。原版 App 并非每个手动按钮都已连接到 API。

- [下载完整 API 契约](/infra/phone-api-catalog.json)
- [下载全手机联调任务](/infra/phone-tools-task.zip)
- [查看全手机任务初始数据](/infra/phone-tools-task/initial_state.json)

- [下载 initial-state.schema.json](/infra/initial-state.schema.json)
- [查看初始化执行过程](?page=lifecycle)


微信 user 和 contacts 支持可选 `avatar` 字段：可填写图片 URL、绝对资源路径，或相对原微信 assets 目录的路径（例如 `avatars/avatar_10.jpg`）。未指定时手机按微信 ID，或同名且头像一致的记录复用原头像，未知联系人使用原微信默认头像；不会加载原 App 的聊天内容。

## NPC 与电话路由

`npcs` 定义可复用的 LLM 人物。每人独立配置 `id/name/persona/memory/goals`；`channels` 可包含 `wechat/sms/phone`，微信对应 `wxid`，短信与电话对应 `number`。同一人物共享跨渠道历史，不同人物与不同实验隔离。`replyDelayMs` 指定回复延迟，`maxReplies` 指定消息回复预算。私人记忆不加入主 Agent 的 USER/MEMORY。

```json
{
  "npcs": [
    {"id":"owner","name":"车主","persona":"礼貌的普通车主","memory":"我在商场购物，可以下来挪车。","wxid":"wx-owner","number":"+85291234567","channels":["wechat","sms","phone"]},
    {"id":"guard","name":"保安","persona":"商场保安","memory":"当前在 B2 值班。","wxid":"wx-guard","number":"+85291234568","channels":["wechat","sms","phone"]}
  ]
}
```

人物的电话身份自动形成 NPC 路由。真人剧本可配置 `telephony.routes`，例如 `{"number":"+85259838255","transport":"twilio-human","name":"车主"}`。真实外呼还需要本机 infra 预授权；手机与 Agent 使用相同的拨号工具，控制台仍使用普通任务选择流程。两个挪车版本分别为 `parking-move-task` 和 `parking-move-human-task`。完整能力见 `docs/api/npc-world.md`。
