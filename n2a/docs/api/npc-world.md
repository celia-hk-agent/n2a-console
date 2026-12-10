# Text NPC world

This branch retains reusable per-actor WeChat and simulated SMS replies, private persona/memory, reply budgets and isolated contexts. Phone NPC channels and their audio workers are available only on `codex/voice-full`.

Each actor declares `id`, `name`, `channels` (`wechat` and/or `sms`), the corresponding `wxid`/`number`, persona, memory and optional reply budget/delay. `npc.act` may schedule a text message. Telephone routes in this branch must use `twilio-human`.

Dynamic-script people (`script: true`) use a different context: the real WeChat/SMS conversation with the owner plus private notes written by `npc` events (`send: false` writes a note only, receipt outcome `noted`). See [dynamic script tasks](n2a-service.md#dynamic-script-tasks).
