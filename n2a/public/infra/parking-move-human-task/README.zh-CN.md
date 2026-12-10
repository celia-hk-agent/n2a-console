# 挡车挪车 · 真人车主

从控制台普通任务列表选择本任务并运行。手机相册保留真人号码，模拟短信在手机内部发送；`initial_state.json.telephony.routes` 将照片号码路由到真人手机。审批后 Agent 使用通用电话工具拨号、听真实转录并播报回复。

本机电话服务需已配置 Twilio、主叫号码。使用 `scripts/dev/phone_infra.py` 在部署侧配置。两个 USER/MEMORY 文件均为空，不包含 NPC 私人背景。拨号号码由用户或任务指定。

见 [真人电话基础设施](https://github.com/celia-hk-agent/N2A-Center/blob/main/n2a/docs/api/voice-calls.md)。
