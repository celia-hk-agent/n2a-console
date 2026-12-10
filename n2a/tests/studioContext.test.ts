import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it} from 'vitest';
import {AgentContext} from '../studio/AgentContext';
import type {Detail} from '../shared/types';

const detail = (extra: Partial<Detail> = {}) => ({
  job:{status:'finished', engine:'codex'},
  agentContext:{source:'acp.initialization',runId:'run',taskSystemPrompt:'N2A TASK',systemPrompt:'N2A TASK',messages:[],conversationHistory:[]},
  ...extra,
} as Detail);
const render = (value: Detail) => renderToStaticMarkup(React.createElement(AgentContext, {detail:value, started:true}));

describe('Studio native context evidence', () => {
  it('shows Codex base and developer instructions separately with source and session', () => {
    const html = render(detail({agentNativeContext:{version:1,agent:'codex',sessionId:'native-session',source:'codex.session_meta',sourceFile:'agent/sessions/rollout.jsonl',recordedAt:'2026-10-22T01:00:00Z',sections:[{kind:'base',text:'CODEX BASE'},{kind:'developer',text:'DEVELOPER INSTRUCTIONS'}]}}));
    for (const text of ['N2A TASK','Agent 原生系统上下文','CODEX BASE','DEVELOPER INSTRUCTIONS','agent/sessions/rollout.jsonl','native-session','2026-10-22T01:00:00Z']) expect(html).toContain(text);
    expect(html).not.toContain('Hermes 基础提示词');
    expect(html).not.toContain('未保存可匹配');
  });
  it('labels Claude system evidence as captured after its first model request', () => {
    const html = render(detail({agentNativeContext:{version:1,agent:'claude-code',sessionId:'claude-session',source:'claude-code.api-request',sourceFile:'agent/sessions/projects/-app/session.jsonl',requestId:'first-request',sections:[{kind:'system',text:'CLAUDE SYSTEM'}]}}));
    expect(html).toContain('CLAUDE SYSTEM');expect(html).toContain('first-request');
    expect(html).toContain('不属于就绪前快照');
  });
  it('does not pretend that absent native evidence means an empty system prompt', () => {
    expect(render(detail())).toContain('这不代表 Agent 没有系统提示词');
    expect(render(detail({job:{status:'running'} as Detail['job']}))).toContain('通常在首轮处理后可查看');
  });
  it('keeps Hermes merged prompt labeled accurately and does not invent a capture time', () => {
    const value = detail();
    value.agentContext = {...value.agentContext!,source:'hermes.initialization',systemPrompt:'HERMES AND N2A',hermesSystemPrompt:'HERMES AND N2A'};
    const html = render(value);
    expect(html).toContain('HERMES AND N2A');expect(html).toContain('已包含 N2A 任务上下文');
    expect(html).not.toContain('<time');expect(html).not.toContain('尚未采集');
  });
});
