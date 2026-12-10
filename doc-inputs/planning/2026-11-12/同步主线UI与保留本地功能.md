# 同步主线 UI 与保留本地功能（2026-11-12）

本轮基线：本地 `b8809828`，远端 main `b6d2973c`。整合分支 `codex/sync-main-ui-20261112`。这是本地源码整合，未推送、未部署家庭服务器。原目录的并行实验代码保持未提交，通过私有备份与三方衔接保存。

## 已确定的行为

| 范围 | 整合结果 |
| --- | --- |
| 呈现隔离 | 采用 main 的按需加载与 OS 呈现插槽；只有选择小艺才加载其页面、样式与桌面图标/小组件；原版默认保留 |
| 输入与切换 | 保留同一 run、iframe、提案、回执；模拟用户键入、输入法组合、草稿、进行中请求、未知投递会阻止切换，延迟加载完成时重新检查；失败安全回退 |
| 信息时效 | 用 Runtime 模拟时钟、validUntil 与 stale 计算当前/历史；历史详情保留来源与标记，不把旧结论当当前事实 |
| 动画与资源 | 带入减少动态修复、构建期 sdcard 清单；保留导入带 .ts 后缀时的 adapter 循环规避和原系统指示条标识 |
| 单一飞书数据 | 新任务、事件、工具、审批、UI 与回放统一使用 phoneApps.feishu；旧上传包的 root feishu 在创建新运行时一次性迁移，保留 ID，双来源拒绝；冻结历史运行不重写 |
| 模型行为 | 通用 Agent prompt 不强制写简报；Luma 所需呈现说明由剧本/上下文提供；工具权限、批准和回执不变 |
| 本地能力 | 保留无 calendarAccount 的一次全量日历、DeepSeek 官方凭证路由、Agent＋环境事件前回滚、真实通话及独立挂断、原生认领恢复与观察缓存 |
| 导出 | 保留证据收集 300 秒、判官 30 秒；并行任务的流式写入/证据修复独立保持未提交 |

## 兼容性与证据

新 UI 版本 `2026.11.12.local.1`。合并生成的下载包由统一 schema 重建，五个确定性回放由实际 Runtime 重跑生成，不拼接旧状态。339 项 API 保留，新增提示说明只解释 actionRequest 的意图边界。旧日历账户参数和飞书双事实来源不会随 main 回归。

[ADR 0009](../../n2a/docs/engineering/decisions/0009-optional-ui-native-state.md) 记录状态所有权与旧包迁移；正式契约见 [UI](../../n2a/docs/api/ui-variants.md)、[观察与飞书](../../n2a/docs/api/observations.md)、[服务](../../n2a/docs/api/n2a-service.md)。独立源码验证：479 项 Python、731 项子测试通过；99 个前端文件、562 项测试通过；TypeScript、生产构建和 23 项原生会话/private_exec 测试通过。补充旧包/新 UI 启动/Agent 上下文 54 项通过；文档检查器 10 项通过，88 份注册文档通过。原目录组合后的验证另行记录，不与独立源码结果混算。

当前 Work 设置禁用浏览器自动化，本轮不把静态构建/HTTP 或同事历史浏览器证据算作新的视觉、键盘和手势验收。未调用真实模型、未拨打 PSTN，也未变更冻结实验/家庭服务器。

## 当前本地实验入口

原静态构建位于忽略目录 `n2a/runs/ui-builds/main-sync-20261112/dist-n2a`。3299 当前切换为完整 Studio，真实实验使用以下不带 review 参数的入口。

- [小艺真实实验](http://127.0.0.1:3299/studio.html?ui=xiaoyi-v3&task=interaction-task)
- [原版真实实验](http://127.0.0.1:3299/studio.html?ui=original&task=interaction-task)

工作台可以配置并启动实际实验；只读回放需显式选择 review=reference。连接与真实运行验收见 [入口修复记录](真实实验入口与Studio代理修复.md)。家庭服务器没有发布本次修改；浏览器几何、键盘和手势仍需手工验证。

## 原工作目录衔接结果

已将 `codex/voice-real-only` 快进至整合提交 `c2fd3455`，保留 14 份原有 tracked 改动和 371 个 untracked 文件，四个同名改动经三方衔接。索引未混入其他实验工作，私有原文件/补丁与校验日志保存在忽略目录 `n2a/runs/main-integration-20261112/`。

组合后的实际工作目录全量回归：483 passed，732 subtests passed；Harbor 相关 59 项、文档前端 13 项通过。验证身份、构建摘要及日志哈希见 [验证清单](evidence/main-ui-sync-validation.json)。四个 HTML 入口、19 个入口资源和五份回放通过静态 HTTP 检查；浏览器/模型/真机限制仍如前述。
