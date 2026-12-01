import React,{useState} from 'react';
import type {PhoneState} from '../shared/types';
import {strings as s} from '../shared/res/strings';

export function RollbackControl({state,disabled,onRollback}:{state?:PhoneState|null;disabled:boolean;onRollback:(eventId:string)=>Promise<void>}){
  const [selected,setSelected]=useState('');
  const points=state?.scenarioRollback?.points??[];
  const target=points.find(point=>point.eventId===selected)??points.at(-1);
  return <div className="rollback-controls">
    <label>{s.rollbackTarget}<select aria-label={s.rollbackTarget} disabled={disabled||!points.length} value={target?.eventId??''} onChange={e=>setSelected(e.target.value)}>
      {!points.length&&<option value="">{s.rollbackNoPoints}</option>}
      {points.map(point=><option key={point.eventId} value={point.eventId}>{point.index+1} · {point.eventId}</option>)}
    </select></label>
    <button disabled={disabled||!target||!!state?.scenarioRollback?.reason} title={state?.scenarioRollback?.reason||s.rollbackHelp} onClick={()=>target&&void onRollback(target.eventId)}>{target===points.at(-1)?s.rollbackPrevious:s.rollback}</button>
    <small>{state?.scenarioRollback?.reason||s.rollbackHelp}</small>
  </div>;
}
