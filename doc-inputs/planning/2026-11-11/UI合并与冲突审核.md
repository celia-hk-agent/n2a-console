# 手机 UI 合并与冲突审核（2026-11-11）

## 合并对象与当前结果

- 目标基线：`codex/voice-real-only`，`cc5224c7`（含统一日历、DeepSeek、真实电话、事件前回滚和最新进展时间线）。
- 同事分支：`origin/codex/celia-product-plan`，`8a5f5f00`，当晚更新的小艺 V3 `2026.11.11.7`。
- 本地合并分支：`codex/merge-mobile-ui-20261111`，位于相邻 `N2A-Center-ui-merge` 工作目录。
- 上游共有 423 个变更文件；Git 报告 37 个冲突文件，其中包含可重新生成的 schema、目录和 ZIP。已逐类解决并保留双方提交历史，没有未解决的 Git 冲突标记。
- UI 合并提交为 `5cf3c59d`。用户已授权由集成维护者决定此前三项取舍；已按下述策略将本地 `codex/voice-real-only` 快进至 `b1e60c33`（后续文档提交以分支 HEAD 为准），保留其未提交工作。不推送，不更新家庭服务器。

## 已直接确定并处理的冲突

| 范围 | 采用的结果与依据 |
| --- | --- |
| 新手机界面 | 合入鸿蒙桌面图标/小组件、常驻负一屏、小艺 V3、原地输入、短动作请求与批量确认；原版和历史 renderer 保留其身份与兼容入口 |
| 真实电话 | 保留主线的 CallController、音频激活、父页面铃声、microphone/autoplay、忙碌时的独立挂断许可与任务定义的传输选择；新 UI 不接管或扩大电话授权 |
| 日历 | 保留一次全量查询和全局 ID，不恢复 calendarAccount。新 Luma 初始数据、手动改日历事件和测试调用一起适配；账户区分不再用于限定可见日程 |
| 回滚与只读认领 | 合并原生 checkpoint/restore 和 claim recovery。restoring 的控制命令先于空轮询；普通恢复认领在 restoring 时拒绝。只读快照目录保留边界/idle 元数据，否则会错误隐藏可回滚项 |
| 存储 | 同时保留主线内容寻址快照与同事的观察投影，读写边界不替换恢复点的完整内容；失败写入不能进入观察缓存 |
| 飞书同名接口 | 保留主线分页返回对象与搜索能力，不改成简化数组。为新任务的 fixture 根数据添加投影，供现有 API 和手机 App 读取；消息仍在其实际来源写入，审批/改稿沿用版本和回执。新旧任务的输入格式均保留 |
| NPC 短信/微信 | 修复合并后空闲轮询提前返回造成的漏调度；存在该类世界角色的任务继续进入原调度事务 |
| API 与文档 | 保留完整工具目录与官方 DeepSeek 选项，同时加入新 UI 所需字段；339 项 API 的中文说明和来源审计同步。下载包由合并后的权威 schema 重新生成，不择一覆盖二进制 ZIP |
| 既有测试 | 修正旧测试中直接调用 React hook、假定品牌硬编码、缺少新 renderer 依赖的 mock，以及旧 API 数量/返回结构断言；没有为过测试回退产品行为 |

兼容边界详见 [ADR 0008](../../n2a/docs/engineering/decisions/0008-mobile-ui-mainline-compatibility.md)、[服务契约](../../n2a/docs/api/n2a-service.md)、[飞书/观察契约](../../n2a/docs/api/observations.md)。

## 已确定的处理决定

用户授权上述取舍由集成维护者决定，三项均已定案，不再保留待审核要求。

| 项 | 最终处理 | 依据 |
| --- | --- | --- |
| 1. 默认任务 | 保留 `parking-move-human-task`；Luma/互动任务通过任务选择器或明确链接进入 | UI 更新不应改变原来真实通话的启动语境；新界面的演示使用独立入口即可 |
| 2. 相邻后端改动 | 与 UI 一并合入观察缓存、只读投影、认领恢复及原生初始化兼容；保留此前针对回滚、NPC、完整手机 API 的修复 | 新界面、数据来源和回执依赖这些契约；现在拆开会重新组合未经验证的接口。完整组合已有单元/集成验证，真实模型和弱网验收仍单独记录 |
| 3. 主目录未提交工作 | 先保存完整 tracked 补丁/文件及 untracked 文件摘要，再逐文件三方衔接；将本地工作分支快进到 UI 集成提交，原有实验接入/导出工作继续保持未提交 | 已检查共同修改的六个文件：runtime/storage 的流式写入、两份回归测试均可合并；Harbor 文档保留双方章节；导出收集超时取现有 300 秒。其余 Claude/OpenClaw、科学园脚本和研究输出保持原状，未混入 UI 提交 |

导出超时的 300 秒仅用于 Harbor `verifier.collect` 的证据收集，判官自身仍为 30 秒；任务执行预算、模型、评分与自动重试策略均未改。保留这一上限可避免长实验的证据导出被 UI 分支的 180 秒覆盖。已验证 12 份原有 tracked 改动与 371 个 untracked 文件得到保留；六个同名改动完成衔接。为保持已保留的中文部署记录在文档站点中一致，额外同步了其中文视图和来源哈希，这两项也保持未提交。原工作区仍包含其他任务的未提交工作，不将它描述为干净发布版本。

本机私有备份位于集成工作目录的 `n2a/runs/main-integration-20261111/`，包含三方输入、原始补丁和校验摘要，不进入 Git；第三方实验输出不移动、不重写。后续仅把 UI 集成提交作为正式源码基线，其他工作可独立提交。

普通 UI 默认仍为 original，新小艺通过选择器或 `ui=xiaoyi-v3` 启用。这里只保持兼容默认值；不需要为了查看新 UI 改写旧实验。

## 本地验证

| 检查 | 实际结果 |
| --- | --- |
| Python 全量 `pytest -q n2a/tests` | 465 passed，719 subtests passed |
| 前端全量 `vitest run` | 93 个文件，528 项全部通过 |
| TypeScript `tsc --noEmit` | 通过 |
| Harbor 原生会话/检查点/private_exec/driver | 29 项通过；补充交叉边界用例后 34 项通过 |
| 新旧飞书数据、改稿回执与一次发送；回滚轮询 requestId | 包含在上述测试及补充边界测试中 |
| 原生 worker/private_exec 的 ty | 通过 |
| 前端生产构建 | 通过；保留原有大分块提醒，未为本轮合并实施性能优化 |
| 文档 registry/链接/同步检查 | 60 份注册文档及暂存检查通过；检查器 10 项测试通过；文档前端补充 13 项测试通过 |

可分享的验证摘要和构建/日志摘要哈希见 [合并验证清单](evidence/mobile-ui-merge-validation.json)。该清单记录单元/集成与静态 HTTP 检查，不包含浏览器或真实模型验收。

Harbor 的完整 Ruff 检查仍报告 6 处现有的宽异常捕获规则（协议错误回传/清理/轨迹导出边界）；本轮未将这些处理改成另一种失败语义。排除 BLE001/S110 后其余规则通过，格式检查完成。

本地浏览器自动化被 Work 设置禁用，因此没有宣称已完成合并版本的截图、键盘几何、滑动和真实通话视觉验收。同事分支的历史截图仅作参考。真实模型、运营商电话与家庭服务器均未在本轮重测或发布。

## 可打开的预览

本地生产构建预览只绑定 127.0.0.1:3298。只读回放使用明确标记的确定性 fixture，界面可浏览，但按钮不发送业务动作：

- [小艺全景回放](http://127.0.0.1:3298/studio.html?review=reference&ui=xiaoyi-v3&task=luma-world-task)
- [小艺桌面回放](http://127.0.0.1:3298/studio.html?review=reference&ui=xiaoyi-v3&task=luma-world-task&surface=home)
- [原版同任务对照](http://127.0.0.1:3298/studio.html?review=reference&ui=original&task=luma-world-task)

这是本机源码候选的预览，不是家庭服务器发布。生产构建位于忽略目录 `n2a/runs/ui-builds/mobile-merge-20261111/dist-n2a`。在候选仓库根目录执行以下命令可重启预览：

```bash
python3 -m http.server 3298 --bind 127.0.0.1 --directory n2a/runs/ui-builds/mobile-merge-20261111/dist-n2a
```

已通过 HTTP 检查三个 HTML 入口、回放 JSON（15 阶段）及 22 个页面引用资源。使用生产构建是为了同时提供回放和公共资源；开发模式的代理需要另一个 Studio 服务，不能单独作为本轮静态预览。

## 取舍落地后的复验

原本地 `codex/voice-real-only` 已快进，原有未提交工作经三方衔接保留。对这个实际工作目录重新执行 Python 全量回归：469 passed，720 subtests passed；Claude/OpenClaw/原生会话与文件执行相关 59 项、文档前端 13 项通过。独立集成源码的导出 14 项和生产构建通过。完整源码身份、未提交补丁摘要、结果与日志哈希见 [决定落实验证清单](evidence/mobile-ui-integration-decisions-validation.json)。此前 528 项前端与 TypeScript 结果属于 UI 合并；此轮没有修改前端实现，未重复记作新一轮全量验证。
