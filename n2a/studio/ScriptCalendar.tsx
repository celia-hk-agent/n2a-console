import React,{useEffect,useMemo,useRef,useState} from 'react';
import type {PhoneState,Scenario} from '../shared/types';
import {calendarModel,clockText,dayTitle,itemTags,type CalendarItem,type CalendarModel} from './scriptCalendarModel';
import {calendarStrings as t} from '../shared/res/strings';
import './scriptCalendar.css';

const show=(value:unknown)=>value===undefined||value===null||value===''?t.none:typeof value==='string'?value:JSON.stringify(value);
const fieldLabel=(key:string)=>t.fields[key]??key;

/** Operator-only event calendar for dynamic-script tasks: day columns, the phone's current time and plan changes. */
export function ScriptCalendar({state,scenario}:{state?:PhoneState|null;scenario?:Scenario|null}){
  const model=useMemo(()=>calendarModel(state,scenario),[state,scenario]);
  const [openKey,setOpenKey]=useState<string|null>(null);
  const scroller=useRef<HTMLDivElement>(null);
  const scrolledRun=useRef<string|null>(null);
  function toNow(){
    const box=scroller.current;if(!box)return;
    const column=box.querySelector<HTMLElement>(`[data-day="${model.nowDay}"]`);
    const anchor=box.querySelector<HTMLElement>('.cal-now')??box.querySelector<HTMLElement>('.cal-card.is-next');
    const outer=box.getBoundingClientRect();
    if(column)box.scrollLeft+=column.getBoundingClientRect().left-outer.left-8;
    if(anchor)box.scrollTop+=anchor.getBoundingClientRect().top-outer.top-outer.height/3;
  }
  // Scroll to "now" once per run, after the first render that has a current time.
  const run=state?.runId??'preview';
  useEffect(()=>{if(scrolledRun.current===run||!model.days.length)return;scrolledRun.current=run;toNow();},[run,model.days.length]);
  const open=openKey?model.days.flatMap(d=>d.items).find(x=>x.key===openKey)??null:null;
  return <section className="script-calendar" aria-label={t.title}>
    <header className="cal-head"><strong>{t.title}</strong>{model.now>0&&<span className="cal-head-now">{t.now} {dayTitle(model.now)} {clockText(model.now)}</span>}
      <button type="button" onClick={toNow} disabled={!model.days.length}>{t.toNow}</button></header>
    {model.days.length?<div className="cal-scroll" ref={scroller} tabIndex={0} role="region" aria-label={t.title}>
      <div className="cal-days">{model.days.map(day=><div key={day.key} className={'cal-day'+(day.key===model.nowDay?' is-today':'')} data-day={day.key}>
        <h3 className="cal-day-title">{day.label}</h3>
        <div className="cal-day-items">
          {day.items.length===0&&day.nowAt===null&&<p className="cal-empty">{t.empty}</p>}
          {day.items.map((item,i)=><React.Fragment key={item.key}>{day.nowAt===i&&<NowLine now={model.now}/>}<Card item={item} onOpen={()=>setOpenKey(item.key)}/></React.Fragment>)}
          {day.nowAt===day.items.length&&<NowLine now={model.now}/>}
        </div></div>)}</div>
    </div>:<p className="cal-empty">{t.empty}</p>}
    {open&&<CalendarDetail item={open} model={model} onClose={()=>setOpenKey(null)}/>}
  </section>;
}

function NowLine({now}:{now:number}){
  return <div className="cal-now" role="note" aria-label={t.now+' '+clockText(now)}><span>{t.now} {clockText(now)}</span></div>;
}

function Card({item,onOpen}:{item:CalendarItem;onOpen:()=>void}){
  const classes=['cal-card','kind-'+item.kind,item.next&&'is-next',item.dim&&'is-dim',item.status==='removed'&&'is-removed',item.status==='cancelled'&&'is-cancelled',
    (item.silent||item.npcOnly)&&'is-quiet',item.source!=='script'&&'is-external'].filter(Boolean).join(' ');
  return <button type="button" className={classes} onClick={onOpen} aria-current={item.next?'step':undefined}
    title={item.source==='followup'?t.followupHint:item.source==='npcReply'?t.npcReplyHint:undefined}>
    <span className="cal-card-top"><time>{clockText(item.at)}</time><span className="cal-kind">{t.kinds[item.kind]??item.kind}</span>
      {item.next?<span className="cal-next">{t.status.next}</span>:item.status==='delivered'?<span className="cal-done" aria-label={t.status.delivered}>✓</span>:null}</span>
    {item.who&&<span className="cal-who">{item.who}</span>}
    <span className="cal-summary">{item.summary}</span>
    {itemTags(item).length>0&&<span className="cal-tags">{itemTags(item).map(tag=><span key={tag.id} className={'cal-tag tag-'+tag.id}>{tag.label}</span>)}</span>}
  </button>;
}

function CalendarDetail({item,model,onClose}:{item:CalendarItem;model:CalendarModel;onClose:()=>void}){
  const close=useRef<HTMLButtonElement>(null);
  useEffect(()=>{close.current?.focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[]);
  const status=item.next?t.status.next:t.status[item.status]??item.status;
  return <div className="cal-overlay" onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div className={'cal-detail kind-'+item.kind} role="dialog" aria-modal="true" aria-label={(t.kinds[item.kind]??item.kind)+' '+item.id}>
      <header><span className="cal-kind">{t.kinds[item.kind]??item.kind}</span><strong>{dayTitle(item.at)} {clockText(item.at)}</strong>
        <button ref={close} type="button" aria-label={t.close} title={t.close} onClick={onClose}>×</button></header>
      {itemTags(item).length>0&&<p className="cal-tags">{itemTags(item).map(tag=><span key={tag.id} className={'cal-tag tag-'+tag.id}>{tag.label}</span>)}{item.mustKeep&&<span className="cal-tag tag-keep">{t.mustKeep}</span>}</p>}
      {item.source==='followup'&&<p className="cal-hint">{t.followupHint}</p>}
      {item.source==='npcReply'&&<p className="cal-hint">{t.npcReplyHint}</p>}
      <dl className="cal-fields">
        <dt>{t.id}</dt><dd><code>{item.id}</code></dd>
        {item.who&&<><dt>{t.who}</dt><dd>{item.who}</dd></>}
        <dt>{t.state}</dt><dd>{status}{item.dim&&item.status==='pending'&&model.now>item.at?' · '+t.now+' '+clockText(model.now):''}</dd>
        {item.fields.map(([key,value])=><React.Fragment key={key}><dt>{fieldLabel(key)}</dt><dd className="cal-text">{value}</dd></React.Fragment>)}
        {item.question&&<><dt>{t.question}</dt><dd>{item.question}</dd></>}
        {item.notes&&<><dt>{t.notes}</dt><dd className="cal-text">{item.notes}</dd></>}
      </dl>
      {(item.added||item.revisions.length>0||item.removed)&&<section className="cal-history"><h4>{t.history}</h4>
        {item.added&&<div className="cal-change tag-added"><b>{t.addedBy}</b>{item.added.planId&&<code>{item.added.planId}</code>}
          {item.added.reason&&<p>{t.reason}{item.added.reason}</p>}{item.added.planSummary&&<p className="cal-plan">{t.planSummary}{item.added.planSummary}</p>}</div>}
        {item.revisions.map((rev,i)=><div key={i} className="cal-change tag-modified"><b>{t.modifiedBy}</b>{rev.planId&&<code>{rev.planId}</code>}
          <p>{t.reason}{rev.reason}</p>{rev.planSummary&&<p className="cal-plan">{t.planSummary}{rev.planSummary}</p>}
          <table className="cal-diff"><thead><tr><th>{t.field}</th><th>{t.before}</th><th>{t.after}</th></tr></thead>
            <tbody>{rev.fields.map(field=><tr key={field}><th>{fieldLabel(field)}</th><td><del>{show(rev.before[field])}</del></td><td><ins>{show(rev.after[field])}</ins></td></tr>)}</tbody></table></div>)}
        {item.removed&&<div className="cal-change tag-removed"><b>{t.removedBy}</b>{item.removed.planId&&<code>{item.removed.planId}</code>}
          {item.removed.reason&&<p>{t.reason}{item.removed.reason}</p>}{item.removed.planSummary&&<p className="cal-plan">{t.planSummary}{item.removed.planSummary}</p>}</div>}
      </section>}
    </div>
  </div>;
}

/** Keeps the previous event list reachable but collapsed for script tasks; other tasks render it unchanged. */
export function LegacyEventList({collapsed,children}:{collapsed:boolean;children:React.ReactNode}){
  if(!collapsed)return <>{children}</>;
  return <details className="legacy-event-list"><summary>{t.legacyList}</summary>{children}</details>;
}
