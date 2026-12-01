import React,{useEffect,useRef,useState} from 'react';
import type {FinishedPlan,PhoneState,ScriptState} from '../shared/types';
import {activeTransition,awaitRemainingMs,formatCountdown,ownerWaitText,planFailureText,planHistory,planningView,planReview,reviewedPlan,runningText,simClock,transitionParts,transitionText} from './dynamicScript';
import {scriptStrings as t} from '../shared/res/strings';
import * as TimeService from '@n2a/phone/time';

/** Re-render each real second while a countdown or transition is visible. */
function useSecond(active:boolean){
  const [now,setNow]=useState(()=>TimeService.realNow());
  useEffect(()=>{if(!active)return;setNow(TimeService.realNow());const timer=window.setInterval(()=>setNow(TimeService.realNow()),1000);return()=>window.clearInterval(timer);},[active]);
  return now;
}

/** Decision card and planning status for dynamic-script tasks. */
export function ScriptPanel({script,owner,disabled,manual=false,onCall}:{script:ScriptState;owner?:string;disabled:boolean;
  /** Manual stepping on the demo clock: no decision card, countdown, timeout editor or owner wait (ADR 0013 amendment). */
  manual?:boolean;onCall:(method:string,params:Record<string,unknown>)=>void}){
  const open=!manual&&script.await?.status==='open'?script.await:null;
  // serverNow is paired with the real time this poll arrived; never compare it with the browser clock directly.
  const polled=useRef<{serverNow?:number;at:number}>({at:TimeService.realNow()});
  if(polled.current.serverNow!==script.serverNow)polled.current={serverNow:script.serverNow,at:TimeService.realNow()};
  const now=useSecond(!!open);
  const remaining=awaitRemainingMs(script,polled.current.at,now);
  const minutes=Math.round(script.awaitTimeoutMs/6000)/10;
  const [draft,setDraft]=useState(String(minutes));
  useEffect(()=>setDraft(String(minutes)),[minutes]);
  const plan=planningView(script);
  const [dismissed,setDismissed]=useState('');
  function configure(){
    const value=Math.round(Number(draft)*60000);
    if(!Number.isFinite(value)||value===script.awaitTimeoutMs)return setDraft(String(minutes));
    onCall('script.await.configure',{timeoutMs:Math.min(3600000,Math.max(30000,value))});
  }
  const resolution=!manual&&script.await?.status==='resolved'?script.await.resolution:null;
  return <div className="script-console">
    {open&&<section className="script-await" aria-live="polite"><header><span className="script-tag decision">{t.decisionTitle}</span><strong>{remaining>0?t.remaining.replace('{time}',formatCountdown(remaining)):t.expired}</strong></header>
      <p>{open.question}</p>
      <div className="script-await-controls"><label title={t.timeoutHelp}>{t.timeoutMinutes}<input type="number" min={0.5} max={60} step={0.5} value={draft} disabled={disabled} onChange={e=>setDraft(e.target.value)} onBlur={configure} onKeyDown={e=>{if(e.key==='Enter')configure();}}/></label>
        <button disabled={disabled} onClick={()=>onCall('script.await.skip',{})}>{t.skip}</button></div></section>}
    {resolution&&script.await&&<section className="script-await is-resolved"><header><span className="script-tag decision">{t.decisionTitle}</span><strong>{t.resolvedBy[resolution.by]??resolution.by}</strong></header><p>{script.await.question}</p></section>}
    {!manual&&script.ownerWait&&!script.ownerWait.proceeded&&<section className="script-plan is-owner-wait" role="status" title={t.ownerWaitHelp.replace('{minutes}',String(Math.round(script.ownerWait.limitMs/6000)/10))}>
      <p>{ownerWaitText(script.ownerWait,owner)}</p><button className="script-proceed" disabled={disabled} onClick={()=>onCall('script.pacing.proceed',{})}>{t.proceed}</button></section>}
    {plan&&plan.id!==dismissed&&<section className={'script-plan is-'+plan.status} role="status">
      {plan.status==='waiting_quiet'&&<p>{t.waitingQuiet}</p>}
      {plan.status==='running'&&<p>{runningText(plan)}</p>}
      {plan.status==='applied'&&<p><b>{t.applied}</b>{plan.summary?' · '+plan.summary:''}</p>}
      {plan.status==='failed'&&<p><b>{t.failedTitle}</b> {planFailureText(plan.failure)}</p>}
      {['applied','failed'].includes(plan.status)&&<button aria-label={t.dismiss} title={t.dismiss} onClick={()=>setDismissed(plan.id)}>×</button>}
    </section>}
    <PlanHistory script={script}/>
  </div>;
}

/** Scene-change line above the phone while the demo clock jumps forward. */
export function TransitionCard({state}:{state?:PhoneState|null}){
  const transition=activeTransition(state);
  if(!transition)return null;
  return <div className="script-transition" role="status" aria-live="polite">{transitionText(transition)}</div>;
}

/** Full-screen scene change on the phone itself (normal and presentation views share the mounted phone). */
export function PhoneTransition({state}:{state?:PhoneState|null}){
  const transition=activeTransition(state);
  if(!transition)return null;
  const reviewed=reviewedPlan(state,transition);
  if(reviewed)return <PhoneReview key={transition.startedAt} plan={reviewed} durationMs={transition.durationMs??6000}/>;
  const {gap,when}=transitionParts(transition);
  // Keyed by start so a new jump restarts the entrance and progress animation.
  const planning=transition.kind==='planning';
  return <div key={transition.startedAt} className={'phone-transition'+(planning?' is-planning':'')} role="status" aria-live="polite" aria-label={t.transitionLabel+' '+gap+' '+when}>
    <div className="phone-transition-card"><strong>{gap}</strong><span>{when}</span>
      {/* Planning has no known length: an indeterminate bar until the jump itself is announced. */}
      <i className="phone-transition-progress" style={planning?undefined:{animationDuration:(transition.durationMs??3500)+'ms'}} aria-hidden="true"/></div></div>;
}

const PHONE_REVIEW_LINES=6;
/** 剧情已调整 on the phone after a manual step's plan, before the jump (ADR 0013 amendment 2). */
function PhoneReview({plan,durationMs}:{plan:FinishedPlan;durationMs:number}){
  const review=planReview(plan);
  const shown=review.lines.slice(0,PHONE_REVIEW_LINES),hidden=review.lines.length-shown.length;
  return <div className={'phone-transition is-review is-'+review.tone} role="status" aria-live="polite">
    <div className="phone-transition-card phone-review-card"><strong>{review.title}</strong>
      {review.note&&<p className="phone-review-note">{review.note}</p>}
      {shown.length>0&&<ul className="phone-review-lines">{shown.map((line,i)=><li key={i}>{line}</li>)}
        {hidden>0&&<li className="is-more">{t.review.more.replace('{n}',String(hidden))}</li>}</ul>}
      <i className="phone-transition-progress" style={{animationDuration:durationMs+'ms'}} aria-hidden="true"/></div></div>;
}

/** Every finished plan's change list, newest first, for review after the phone moved on. */
function PlanHistory({script}:{script:ScriptState}){
  const plans=planHistory(script);
  if(!plans.length)return null;
  return <details className="script-plan-history"><summary>{t.review.history.replace('{n}',String(plans.length))}</summary>
    <ol>{plans.map(plan=>{const review=planReview(plan);
      return <li key={plan.id} className={'is-'+review.tone}><header><b>{review.title}</b>{plan.simAt!==undefined&&<span>{t.review.at.replace('{time}',simClock(plan.simAt))}</span>}</header>
        {review.note&&<p>{review.note}</p>}
        {review.lines.length>0&&<ul>{review.lines.map((line,i)=><li key={i} title={plan.changes?.[i]?.reason?t.reason+plan.changes[i].reason:undefined}>{line}</li>)}</ul>}</li>;})}</ol></details>;
}
