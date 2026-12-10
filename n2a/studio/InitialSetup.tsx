import React from 'react';
import {strings as s} from '../shared/res/strings';
import type {Detail,TaskDefinition} from '../shared/studioTypes';

export function InitialSetup({detail, task, started, onInspect}: {detail?: Detail; task?: TaskDefinition; started: boolean; onInspect: () => void}) {
  const initialized = !!detail?.state;
  const ready = !!detail?.state?.agentReady;
  const failed = !ready && !!detail && ['failed','stopped'].includes(detail.job.status);
  const frozen = !!detail?.scenario;
  const status = ready ? s.initializationDone : failed ? s.initializationFailed : started ? s.initializing : s.initializationPending;
  const rows = [
    {title: s.initTask, description: task ? `task.json → ${task.script??task.scenario}` : 'task.json', done: frozen, active: started && !frozen},
    {title: s.initDatabase, description: s.initDatabaseHint, done: initialized, active: frozen && !initialized},
    {title: s.initContext, description: s.initContextHint, done: ready, active: initialized && !ready},
  ];
  return <section className={'initial-setup ' + (ready ? 'ready' : failed ? 'failed' : '')} aria-label={s.initialization}>
    <div className="init-heading"><span className="init-index">00</span><div><small>{s.initBeforeEvents}</small><h3>{s.initialization}</h3></div><span role="status">{status}</span></div>
    <p className="init-hint">{s.initializationHint}</p>
    <ol className="init-stages">{rows.map(row=><li key={row.title} className={row.done ? 'complete' : row.active && !failed ? 'current' : ''}><span aria-hidden="true">{row.done ? '✓' : row.active && !failed ? '◌' : '○'}</span><div><strong>{row.title}</strong><p>{row.description}</p></div></li>)}</ol>
    <button className="inspect-context" onClick={onInspect}>{s.viewAgentContext}</button>
    {task && <details><summary>{s.initDetails}</summary><dl>
      <dt>{s.initDatabase}</dt><dd><code>{task.environment.initialState}</code></dd>
      <dt>{s.initContext}</dt><dd><code>{task.agentContext.user}</code><br/><code>{task.agentContext.memory}</code></dd>
      <dt>{s.initInitialTime}</dt><dd>{task.environment.initialTime.replace('T', ' ')}</dd>
      {detail?.state?.runId && <><dt>{s.initDatabaseLocation}</dt><dd><code>{`/data/runs/${detail.state.runId}/${detail.state.storageFormat==='json'?'state.json':'n2a.sqlite'}`}</code></dd></>}
    </dl></details>}
  </section>;
}
