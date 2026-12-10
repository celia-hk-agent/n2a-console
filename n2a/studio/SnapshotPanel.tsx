import {useState} from 'react';
import {LoaderCircle,RotateCcw} from 'lucide-react';
import type {Detail} from '../shared/studioTypes';
import {strings as s} from '../shared/res/strings';

export function SnapshotPanel({detail,busy,onView,onRestore,snapshot}:{detail?:Detail;snapshot?:unknown;busy:boolean;onView:(seq:number)=>void;onRestore:(seq:number)=>Promise<void>}){
  const [target,setTarget]=useState<number>();
  const rollback=detail?.state?.rollback;
  const restoring=rollback?.status==='queued';
  const idle=!detail?.state?.turns?.some(t=>t.status==='running'||t.status==='queued');
  const available=detail?.job.status==='running'&&idle&&!busy&&!restoring;
  const label=(stage:string)=>(s as Record<string,string>)[stage]??stage;
  return <div className="snapshot-pane">
    <p>{s.checkpointHelp}</p>
    {detail?.job.engine!=='hermes'&&<p>{s.rollbackHermesOnly}</p>}
    {rollback&&<div className={'snapshot-restore-status '+rollback.status} role="status">
      {restoring&&<LoaderCircle size={16} className="activity-spinner" aria-hidden="true"/>}
      <span>{restoring?s.rollbackRunning:rollback.status==='failed'?s.rollbackFailed:s.rollbackCompleted.replace('{event}',detail?.checkpoints.find(c=>c.seq===rollback.seq)?.eventId??String(rollback.seq))}</span>
      {rollback.error&&<small>{rollback.error}</small>}
      {rollback.status==='failed'&&<button disabled={busy} onClick={()=>void onRestore(rollback.seq)}>{s.rollbackRetry}</button>}
    </div>}
    {!detail?.checkpoints.length&&<p>{s.noSnapshots}</p>}
    {detail?.checkpoints.map(c=><div className="snapshot-row" key={c.seq}>
      <span>◈</span><div><strong>{c.eventId}</strong><small>{label(c.stage)}</small></div>
      <button onClick={()=>onView(c.seq)}>{s.checkpoint}</button>
      {c.stage==='before_event'&&<button disabled={!available||!c.restorable||rollback?.status==='failed'} title={!c.restorable?s.rollbackUnavailable:!idle?s.rollbackWait:undefined} onClick={()=>setTarget(c.seq)}><RotateCcw size={13}/>{s.rollbackAction}</button>}
      {target===c.seq&&<div className="snapshot-confirm">
        <strong>{s.rollbackConfirmTitle.replace('{event}',c.eventId)}</strong>
        <p>{s.rollbackConfirmHelp}</p>
        <button disabled={!available} className="primary" onClick={()=>{setTarget(undefined);void onRestore(c.seq);}}>{s.rollbackConfirm}</button>
        <button disabled={busy} onClick={()=>setTarget(undefined)}>{s.rollbackCancel}</button>
      </div>}
    </div>)}
    {snapshot!==undefined&&<pre>{JSON.stringify(snapshot,null,2)}</pre>}
  </div>;
}
