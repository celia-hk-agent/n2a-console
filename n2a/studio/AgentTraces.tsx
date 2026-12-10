import React,{useCallback,useLayoutEffect,useRef,useState} from 'react';
import {ArrowDown,ArrowDownToLine,Check,RefreshCw,ChevronRight,Clock3,LoaderCircle,MessageSquare,Radio,SquareTerminal,Wrench,X} from 'lucide-react';
import type {Detail} from '../shared/studioTypes';
import {groupTraces,turnStatus} from './traceGroups';
import {activityItems,toolPresentation,waitingForApproval,type ActivityItem} from './activityModel';
import {summarizeActivity,stepPresentation,type ActivityStep,type ActivityScope} from './activitySummary';
import {strings as s} from '../shared/res/strings';
import xiaoyi from '../shared/assets/xiaoyi.png';
import './activity.css';

const fmt=(v:unknown)=>JSON.stringify(v,null,2);
const time=(v?:number)=>v!==undefined&&Number.isFinite(v)?new Intl.DateTimeFormat('zh-CN',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(v):undefined;
const count=(pattern:string,v:number)=>pattern.replace('{count}',String(v));
const statuses:Record<string,string>={queued:s.queued,running:s.activityStepPending,completed:s.completed,failed:s.failed,timeout:s.timeout,interrupted:s.runtime_interrupted,cancelled:s.cancelled,unknown:s.traceUnknown};

function Activity({item,detail,active,failed}:{item:ActivityItem;detail?:Detail;active:boolean;failed:boolean}){
  if(item.kind==='tool'&&item.call){
    const view=toolPresentation(item.call,detail?.state);
    const status=view.status==='pending'&&!active?'missing':view.status;
    const Icon=status==='success'?Check:status==='error'?X:status==='pending'?Clock3:Wrench;
    return <li className={'activity-row tool '+status} data-activity-kind="tool">
      <span className="activity-node"><Icon size={15}/></span>
      <article className="activity-card">
        {item.round&&<small className="activity-round">{count(s.traceModelRound,item.round)}</small>}
        <header><strong>{view.title}</strong><span className={'activity-badge '+status}>{status==='success'?s.toolSucceeded:status==='error'?s.toolFailed:status==='pending'?s.activityCalling:status==='missing'?s.toolUnrecorded:s.toolRecorded}</span></header>
        {(view.target||view.summary)&&<p className="activity-tool-summary">{view.target&&<span>{view.target}</span>}{view.summary&&<span>{view.summary}</span>}</p>}
        <div className="activity-meta"><code>{view.method}</code>{item.at&&<time>{time(item.at)}</time>}</div>
        <details className="activity-json"><summary><ChevronRight size={13}/>{s.activityToolDetails}</summary><h5>{s.toolArguments}</h5><pre>{fmt(item.call.arguments??{})}</pre><h5>{s.toolResponse}</h5>{item.call.response!==undefined?<pre>{fmt(item.call.response)}</pre>:<p>{s.toolUnrecorded}</p>}</details>
      </article>
    </li>;
  }
  const Icon=item.kind==='input'?MessageSquare:item.kind==='final'?(failed?X:Check):SquareTerminal;
  const title=item.kind==='input'?s.activityRequest:item.kind==='final'?s.activityResult:s.activityModelNote;
  return <li className={'activity-row '+item.kind+(item.kind==='final'&&failed?' error':'')} data-activity-kind={item.kind}>
    <span className="activity-node"><Icon size={15}/></span>
    <article className="activity-card"><header><strong>{title}</strong>{item.at&&<time>{time(item.at)}</time>}</header>
      <p className={item.kind==='input'?'activity-input-text':''}>{item.text}</p>
      {item.kind==='input'&&<details className="activity-json"><summary><ChevronRight size={13}/>{s.activityInputDetails}</summary><pre>{typeof item.raw==='string'?item.raw:fmt(item.raw)}</pre></details>}
    </article>
  </li>;
}

function ProgressStep({step,detail,active,current,failed,scope}:{step:ActivityStep;detail?:Detail;active:boolean;current:boolean;failed:boolean;scope:ActivityScope}){
  const view=stepPresentation(step,detail?.state,active,current,scope);
  const Icon=['success','recovered'].includes(view.status)?Check:view.status==='error'?X:['pending','correcting'].includes(view.status)?LoaderCircle:view.status==='adjusted'?RefreshCw:SquareTerminal;
  const badge={success:s.activityStepDone,error:s.activityStepFailed,pending:s.activityStepPending,recorded:s.activityStepRecorded,missing:s.activityStepUnconfirmed,recovered:s.activityStepDone,adjusted:s.activityStepAdjusted,correcting:s.activityStepCorrecting}[view.status];
  return <li className={'activity-row progress-step '+view.status} data-activity-kind="step">
    <span className="activity-node"><Icon size={15} className={['pending','correcting'].includes(view.status)?'activity-spinner':undefined} aria-hidden="true"/></span>
    <article className="activity-card">
      <header><strong>{view.title}</strong><span className={'activity-badge '+view.status}>{badge}</span></header>
      {view.context&&<p className="activity-step-context">{view.context}</p>}
      {view.description&&<p className="activity-step-attention">{view.description}</p>}
      <details className="activity-step-details">
        <summary><ChevronRight size={14}/><span>{s.activityStepDetails}</span><small>{count(s.activityStepOperations,step.items.length)}{view.correctionCount>0?' · '+count(s.activityStepCorrections,view.correctionCount):''}</small></summary>
        {view.laterCorrection&&<p className="activity-step-context">{s.activityStepLaterCorrection}</p>}
        <ol className="activity-timeline activity-operation-list">{step.items.map(item=><Activity key={item.id} item={item} detail={detail} active={active} failed={failed}/>)}</ol>
      </details>
    </article>
  </li>;
}

export function AgentTraces({detail,started}:{detail?:Detail;started:boolean}){
  const root=useRef<HTMLDivElement>(null),content=useRef<HTMLDivElement>(null),programmatic=useRef(false),lastVersion=useRef('');
  const following=useRef(true),lastTop=useRef(0),frame=useRef<number|undefined>(undefined),touchY=useRef<number|undefined>(undefined);
  const [follow,setFollow]=useState(true),[unseen,setUnseen]=useState(false);
  const groups=groupTraces(detail?.traces??[],detail?.state?.turns);
  const rows=groups.map(g=>activityItems(g,detail?.modelTurns?.[g.id]));
  const blocks=rows.map(items=>summarizeActivity(items,detail?.task?.execution?.replyMode));
  const isLive=detail?.job.status==='running'||detail?.job.status==='preparing';
  const version=JSON.stringify(groups.map((g,i)=>[g.id,turnStatus(g),waitingForApproval(g,detail?.state),rows[i].map(r=>[r.id,r.text,r.round,r.at,r.call])]));
  const pinLatest=useCallback(()=>{
    const el=root.current;if(!el)return;
    if(frame.current!==undefined)cancelAnimationFrame(frame.current);
    programmatic.current=true;el.scrollTop=el.scrollHeight;lastTop.current=el.scrollTop;
    // Native scroll events may arrive after the first animation frame.
    frame.current=requestAnimationFrame(()=>{frame.current=requestAnimationFrame(()=>{programmatic.current=false;frame.current=undefined;});});
  },[]);
  function pause(){following.current=false;programmatic.current=false;setFollow(false);}
  function resume(){following.current=true;setFollow(true);setUnseen(false);pinLatest();}
  useLayoutEffect(()=>{
    following.current=true;lastVersion.current='';setFollow(true);setUnseen(false);
  },[detail?.job.id]);
  useLayoutEffect(()=>{
    if(lastVersion.current===version)return;
    lastVersion.current=version;
    if(!following.current){setUnseen(true);return;}
    pinLatest();setUnseen(false);
  },[version,pinLatest]);
  useLayoutEffect(()=>{
    const el=root.current,body=content.current;if(!el||!body)return;
    // Async model/tool rendering and viewport changes also alter the bottom.
    const observer=new ResizeObserver(()=>{if(following.current)pinLatest();});
    observer.observe(el);observer.observe(body);
    return()=>{observer.disconnect();if(frame.current!==undefined)cancelAnimationFrame(frame.current);};
  },[pinLatest]);
  const steps=blocks.reduce((n,items)=>n+items.filter(item=>item.kind==='step').length,0);
  return <div ref={root} className="trace-pane activity-feed" data-follow={follow} tabIndex={0} onWheel={e=>{if(e.deltaY<0)pause();}} onKeyDown={e=>{if(e.target===e.currentTarget&&['ArrowUp','PageUp','Home'].includes(e.key))pause();}} onTouchStart={e=>{touchY.current=e.touches[0]?.clientY;}} onTouchMove={e=>{const y=e.touches[0]?.clientY;if(y!==undefined&&touchY.current!==undefined&&y>touchY.current)pause();touchY.current=y;}} onPointerDown={e=>{const el=e.currentTarget;if(e.target===el&&e.clientX>=el.getBoundingClientRect().right-Math.max(14,el.offsetWidth-el.clientWidth))pause();}} onClickCapture={e=>{const target=e.target;if(target instanceof Element){const details=target.closest('summary')?.parentElement;if(details instanceof HTMLDetailsElement&&!details.open&&details.matches('.activity-json,.activity-step-details'))pause();}}} onScroll={()=>{const el=root.current;if(!el)return;const down=el.scrollTop>lastTop.current+.5;lastTop.current=el.scrollTop;if(programmatic.current)return;const atBottom=el.scrollHeight-el.scrollTop-el.clientHeight<4;if(!following.current&&down&&atBottom){following.current=true;setFollow(true);setUnseen(false);}}}>
    <div className="activity-toolbar"><div><span className={'activity-live'+(isLive?' active':'')}><Radio size={13}/>{isLive?s.activityLive:s.activityHistory}</span><small>{count(s.activityStepCount,steps)}</small></div>
      <button className={follow?'selected':''} aria-pressed={follow} onClick={()=>follow?pause():resume()}><ArrowDownToLine size={14}/>{follow?s.activityFollowing:s.activityFollow}</button>
    </div>
    <div ref={content} className="activity-content">
    {!groups.length?<div className="empty-inspector"><img src={xiaoyi} alt=""/><h3>{started?s.emptyLogs:s.noJob}</h3><p>{s.noJobHint}</p></div>:<p className="activity-guide">{s.activityEvidenceHint}</p>}
    {groups.map((group,index)=>{
      const status=turnStatus(group),stopped=detail?.job.status==='stopped'&&['running','queued'].includes(status);
      const active=!stopped&&isLive&&['running','queued'].includes(status),approval=!active&&waitingForApproval(group,detail?.state);
      const state=stopped?'cancelled':status;
      const failed=['failed','timeout','interrupted'].includes(state);
      const items=blocks[index];
      const currentStep=items.filter(item=>item.kind==='step').at(-1)?.id;
      const source=detail?.state?.inbox?.find(i=>i.id===group.turn?.inputId);
      const trigger=source?.kind==='notification'?s.activityFromNotice:source?.kind==='user_message'?s.activityFromUser:source?.kind==='user_decision'?s.activityFromDecision:source?.kind==='follow_up'?s.activityFromFollowup:source?.kind==='checkin'?s.activityFromCheckin:s.activityStart;
      return <details className={'activity-turn '+state} key={(detail?.job.id??'')+':'+group.id} open data-turn-id={group.id}>
        <summary className="activity-turn-heading"><span className="activity-turn-index">{String(index+1).padStart(2,'0')}</span><span><strong>{count(s.activityTurnTitle,index+1)}</strong><small>{trigger}{(group.turn?.inputIds?.length??0)>1&&' · '+count(s.activityMergedInputs,group.turn!.inputIds!.length)}</small></span><span className={'activity-badge '+(approval?'approval':state)}>{stopped?s.stopped:approval?s.awaitApproval:statuses[status]??status}</span></summary>
        <div className="activity-turn-body">
          <ol className="activity-timeline">{items.map(item=>item.kind==='step'?<ProgressStep key={item.id} scope={{turnId:group.id,eventId:group.eventId,operations:rows[index]}} step={item} detail={detail} active={active} current={item.id===currentStep} failed={failed}/>:<Activity key={item.id} item={item} detail={detail} active={active} failed={failed}/>)}</ol>
          {active&&<div className="activity-working" role="status"><span/>{status==='queued'?s.queued:s.activityWorking}</div>}
          {!items.length&&!active&&<p className="activity-guide">{s.traceInputWaiting}</p>}
          {approval&&<p className="activity-approval-note"><Clock3 size={14}/>{s.activityApprovalHint}</p>}
          <details className="activity-json activity-diagnostics"><summary><ChevronRight size={13}/>{s.traceRaw}</summary><pre>{fmt({turn:group.turn,traces:group.traces,model:detail?.modelTurns?.[group.id]})}</pre></details>
        </div>
      </details>;
    })}
    </div>
    {!follow&&unseen&&<button className="activity-jump" onClick={resume}><ArrowDown size={15}/>{s.activityNewRecords}</button>}
  </div>;
}
