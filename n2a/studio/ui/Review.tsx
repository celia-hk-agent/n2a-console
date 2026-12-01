import {useAppStrings} from '@n2a/phone';
import {optionalUIStrings,optionalUIStringsEn} from '@n2a/phone';
import React, {useEffect, useState} from 'react';
import {Phone} from '../Phone';
import type {PhoneState} from '../../shared/types';
import {resolveUI,uiOptions} from '@n2a/phone';
import {c} from '@n2a/phone';
import {useXStrings} from '@n2a/phone';

type Replay={provenance:string;title:string;taskId:string;defaultStage?:number;stages:{id:string;title:string;state:PhoneState}[]};
const tasks=[{id:'interaction-task',label:''},{id:'meeting-task',label:c.reviewMeeting},{id:'japan-flight-hotel-task',label:c.reviewTravel},{id:'luma-day-task',label:c.reviewLuma},{id:'luma-world-task',label:''}];
const unavailable=async()=>{throw new Error(c.readOnly);};

/** Isolated read-only fixtures. No Studio session or Agent is launched here. */
export function UIReview(){
  const x=useXStrings(), neutral=useAppStrings(optionalUIStrings,optionalUIStringsEn);
  const query=new URLSearchParams(location.search);
  const [task,setTask]=useState(tasks.some(t=>t.id===query.get('task'))?query.get('task')!:'meeting-task');
  const [ui,setUI]=useState(resolveUI(query.get('ui')??'original'));
  const [stage,setStage]=useState(0),[replay,setReplay]=useState<Replay>(),[error,setError]=useState('');
  useEffect(()=>{
    const controller=new AbortController();setReplay(undefined);setStage(0);setError('');
    fetch('/ui-replays/'+task+'.json',{signal:controller.signal}).then(r=>{if(!r.ok)throw new Error(c.reviewMissing);return r.json();}).then((data:Replay)=>{if(data.provenance!=='deterministic-runtime-replay')throw new Error(c.reviewMissing);setReplay(data);const requested=query.get('stage'),index=Number(requested);setStage(query.get('task')===task&&requested!==null&&Number.isInteger(index)&&index>=0&&index<data.stages.length?index:data.defaultStage??0);}).catch(e=>{if(e.name!=='AbortError')setError(String(e));});
    return()=>controller.abort();
  },[task]);
  const current=replay?.stages[stage];
  return <div className="studio ui-review">
    <header className="topbar"><a className="brand" href="/studio.html">N<span>2</span>A</a><nav><span className="review-badge">{c.reference}</span><a className="framework-docs" href={'/studio.html?task='+task+'&ui='+ui}>{c.liveRun} ↗</a></nav></header>
    <section className="studio-intro"><div><span className="eyebrow">UI DESIGN REVIEW</span><h1>{c.reviewTitle}</h1><p>{c.reviewHint}</p></div></section>
    <section className="launchbar"><label>{c.scenario}<select value={task} onChange={e=>setTask(e.target.value)}>{tasks.map(t=><option key={t.id} value={t.id}>{t.id==='interaction-task'?neutral.interactionTask:t.id==='luma-world-task'?x.reviewWorld:t.label}</option>)}</select></label><label>{c.ui}<select value={ui} onChange={e=>setUI(resolveUI(e.target.value))}>{uiOptions(ui).map(v=><option key={v.id} value={v.id} hidden={v.selectable===false} disabled={v.selectable===false}>{v.label}</option>)}</select></label><label>{c.stage}<select value={stage} onChange={e=>setStage(Number(e.target.value))}>{replay?.stages.map((s,i)=><option key={s.id} value={i}>{i+1}. {s.title}</option>)}</select></label></section>
    {error&&<p className="alert error" role="alert">{error}</p>}
    <main className="review-layout"><aside><p className="eyebrow">{c.reference}</p><h2>{replay?.title}</h2><p>{c.reviewEvidence}</p><ol>{replay?.stages.map((s,i)=><li key={s.id}><button aria-current={stage===i?'step':undefined} onClick={()=>setStage(i)}><span>{String(i+1).padStart(2,'0')}</span>{s.title}</button></li>)}</ol></aside><section>{current&&<Phone key={task} initialSurface={query.get('surface')==='home'?'home':ui==='xiaoyi-v3'?'notifications':'board'} state={{...current.state,readOnly:true}} disabled hangupEnabled={false} uiVersion={ui} onUIChange={setUI} writable={false} onDecide={unavailable} onCall={unavailable}/>}</section></main>
  </div>;
}
