# 真实实验入口与 Studio 代理修复

日期：2026-11-12。源码基线 449fbfa9。本轮修复本地真实实验入口，不更新家庭服务器。

## 根因与修改

3299 原来运行 Python 静态文件服务器：HTML 正常，但 /api/studio/session 和 tasks 返回 text/html 的 404。前端将 HTML 解析为 JSON，报 Unexpected token '<'，任务包/Agent/模型选项因初始化请求失败而为空。此前提供的 review=reference 链接也只进入只读回放，不是实际实验工作台。

合并后的开发配置只代理 /api/n2a，遗漏工作台实际使用的 /api/studio。修复为同时代理两类 API 和媒体资源，保持未知 Origin 不被信任。API/上传客户端统一处理非 JSON 响应，保留后端结构化错误；握手失败后可重新连接。

3299 改为完整 Python Studio，保留历史实验与旧构建。配置读取本机私有模型文件，原 Agent/模型及角色默认值不变，加入用户此前授权的 DeepSeek 官方备用凭证。未改电话授权，也不为验证拨打真实线路。

## 真实实验入口

[小艺真实实验工作台](http://127.0.0.1:3299/studio.html?ui=xiaoyi-v3&task=interaction-task)。此链接不带 review 参数。任务、Agent、模型和启动控制均来自实际服务；显式加 review=reference 才进入只读回放。

启动与开发命令见 [本地运行手册](../../n2a/docs/engineering/local-operations.md)。新验收覆盖真实 session/cookie、目录/初始状态、容器就绪和一轮真实模型回复；两轮真实验收通过，详情如下。历史回放/HTTP 200 不能代替模型验收。

## 实际验收结果

- 完整服务：3299 为 Python Studio，3302 为其独立语音回调端口；已有历史任务保留。session、tasks 和 task?id=interaction-task 均为 200 application/json。
- 目录：14 个内置任务，Hermes/Codex/Claude Code/OpenClaw 四种 Agent；保留当前默认 gpt-5.6-sol，DeepSeek 官方选项可用。未把目录可见等同于所有 harness/模型验收。
- 开发代理：3301 的 session、tasks 和初始状态实际转发成功；未知 Origin 返回 403，原同源边界保留。测试代理进程在验收后停止。
- 真实模型：Hermes 分别使用 DeepSeek 官方 deepseek-flash 与当前默认 gpt-5.6-sol，容器及原生 Agent 就绪，提交真实输入，两个 turn 均 completed，回复「真实实验连接正常：2026-10-19」。模拟日期来自 interaction-task，不是宿主日期。两份验收实验独立保留并主动停止，实际电话数量均为 0。
- 回归：100 文件/566 项前端测试通过；服务/Agent 相关 50 项 Python 与 24 子测试通过；新增连接与并发 7 项通过；TypeScript 与生产构建通过。89 份文档检查及语言/路由 13 项通过。

deepseek-flash：`studio-d65e9d602fd0`，就绪 23.005 秒，总体验证 35.151 秒。
gpt-5.6-sol：`studio-2553e64471c4`，就绪 19.264 秒，总体验证 37.116 秒。

结果身份与日志哈希见 [验收清单](evidence/live-studio-validation.json)。未执行 PSTN/麦克风/真机验收或完整场景评分；本轮不推送、不发布家庭服务器。浏览器自动化仍由本机 Work 设置禁用，HTTP/API 和真实模型结果不冒充浏览器几何验收。
