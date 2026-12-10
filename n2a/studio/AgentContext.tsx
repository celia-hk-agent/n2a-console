import React from 'react';
import type {Detail} from '../shared/studioTypes';
import {strings as s} from '../shared/res/strings';

const fmt = (value: unknown) => JSON.stringify(value, null, 2);

export function AgentContext({detail, started}: {detail?: Detail; started: boolean}) {
  const context = detail?.agentContext;
  const native = detail?.agentNativeContext;
  const hermesPrompt = context?.source === 'hermes.initialization' ? context.systemPrompt : undefined;
  const taskPrompt = context?.taskSystemPrompt || detail?.systemContext || (context?.systemPromptScope ? context.systemPrompt : undefined);
  const tools = context?.tools ?? detail?.agentTools;
  const finished = !!detail && ['failed', 'stopped', 'finished'].includes(detail.job.status);
  return <div className="agent-context-pane">
    <h3>{s.initialContextTitle}</h3>
    <p>{s.initialContextHint}</p>
    {context ? <div className="context-meta"><span>{s.contextRecorded}</span>{typeof context.capturedAt === 'number' && Number.isFinite(context.capturedAt) && <time>{new Intl.DateTimeFormat('zh-CN', {dateStyle:'short', timeStyle:'medium'}).format(context.capturedAt)}</time>}<code>{context.runId}</code></div> :
      <p className="context-notice" role="status">{!started ? s.contextNotStarted : detail?.state?.agentReady || finished ? s.contextLegacy : s.contextPreparing}</p>
    }
    {taskPrompt && <details open><summary>{s.taskPrompt}</summary><pre>{taskPrompt}</pre></details>}
    {started && <details open><summary>{s.nativePrompt}</summary>
      {native ? <>
        <p>{native.agent === 'codex' ? s.nativeCodexHint : native.agent === 'openclaw' ? s.nativeOpenClawHint : s.nativeClaudeHint}</p>
        <div className="context-meta"><span>{s.nativeSource}</span><code>{native.source}</code><code>{native.sourceFile}</code></div>
        {native.recordedAt && <div className="context-meta"><span>{s.nativeRecordedAt}</span><time dateTime={native.recordedAt}>{native.recordedAt}</time></div>}
        <div className="context-meta"><span>{s.nativeSession}</span><code>{native.sessionId}</code>{native.requestId && <><span>{s.nativeRequest}</span><code>{native.requestId}</code></>}</div>
        {native.sections.map((section, index) => <div key={index}><h4>{({base:s.nativeBase, developer:s.nativeDeveloper, system:s.nativeSystem})[section.kind]} · {index + 1}</h4><pre>{section.text}</pre></div>)}
      </> : hermesPrompt ? <>
        <p>{s.nativeHermesHint}</p><div className="context-meta"><span>{s.nativeSource}</span><code>agent/n2a/initial-context.json · {context?.source}</code></div><pre>{hermesPrompt}</pre>
      </> : <p className="context-notice" role="status">{finished ? s.nativeMissing : s.nativePending}</p>}
    </details>}
    {context && <>
      <details><summary>{s.initialMessages}</summary><p>{s.initialMessagesHint}</p><pre>{fmt(context.messages)}</pre><h4>{s.initialHistory}</h4><pre>{fmt(context.conversationHistory)}</pre></details>
      <details><summary>{s.contextConfiguration}</summary><pre>{fmt(context.configuration)}</pre></details>
    </>}
    {tools && <details><summary>{s.contextTools} · {tools.length}</summary><p>{s.contextToolsHint}</p>{tools.map(tool=><details className="context-tool" key={tool.function.name}><summary>{tool.function.name}</summary><p>{tool.function.description}</p><pre>{fmt(tool)}</pre></details>)}</details>}
  </div>;
}
