import type {FinishedPlan,OwnerWait,PhoneState,PlanChange,Scenario,SceneTransition,ScriptEventMeta,ScriptPlanning,ScriptState} from '../shared/types';
import {eventTimeline} from './eventTimeline';
import {activityAppNames,scriptStrings as t} from '../shared/res/strings';
import {changedFields} from './scriptCalendarModel';
import * as TimeService from '@n2a/phone/time';

type Event=Scenario['events'][number];
/** Display marks for one dynamic-script row; absent for ordinary scenario tasks. */
export type ScriptMark={dynamic?:string|null;changed?:string|null;removed?:string;question?:string;mustKeep?:boolean};
export type TimelineRow={event:Event;mark?:ScriptMark};

function mark(meta:ScriptEventMeta|undefined):ScriptMark{
  if(!meta)return {};
  const result:ScriptMark={};
  if(meta.origin==='event_schedule_agent')result.dynamic=meta.reason??null;
  if(meta.changes?.length)result.changed=meta.changes.at(-1)?.reason??null;
  if(meta.await)result.question=meta.await.question;
  if(meta.mustKeep)result.mustKeep=true;
  return result;
}

/** Manual stepping on the demo clock (ADR 0013 amendment): decision points, their timeout and the owner wait play no role. */
export function manualDemo(state:PhoneState|null|undefined){
  return state?.clock?.mode==='demo'&&!state.auto;
}

/** Script tasks list the live timeline plus removed events; others keep the recorded scenario timeline unchanged. */
export function timelineRows(scenario:Scenario|null|undefined,state:PhoneState|null|undefined):TimelineRow[]{
  const script=state?.script;
  if(!script)return eventTimeline(scenario,state).map(event=>({event}));
  // While stepping manually on the demo clock an event's await block is ignored, so it is not marked as a decision point.
  const marked=(meta:ScriptEventMeta|undefined)=>{const m=mark(meta);if(manualDemo(state))delete m.question;return m;};
  const rows:TimelineRow[]=script.events.map(event=>({event,mark:marked(script.meta[event.id])}));
  // Removed rows sort by their original time; live rows win ties so delivery order stays readable.
  const removed=script.removed.map(r=>({event:r.event,mark:{...marked(r.meta),removed:r.reason}}));
  const at=(e:Event)=>TimeService.parseToTimestamp(e.at);
  return [...rows.map((r,i)=>({r,i,live:0})),...removed.map((r,i)=>({r,i,live:1}))]
    .sort((a,b)=>at(a.r.event)-at(b.r.event)||a.live-b.live||a.i-b.i).map(x=>x.r);
}

/** Server-relative countdown; the local real clock only measures time since the poll that carried serverNow. */
export function awaitRemainingMs(script:ScriptState,polledAt:number,realNow:number){
  const open=script.await;
  if(!open||open.status!=='open')return 0;
  const serverNow=(script.serverNow??polledAt)+Math.max(0,realNow-polledAt);
  return Math.max(0,open.openedAt+script.awaitTimeoutMs-serverNow);
}

export function formatCountdown(ms:number){
  const seconds=Math.ceil(ms/1000),m=Math.floor(seconds/60),s=seconds%60;
  return `${m}:${String(s).padStart(2,'0')}`;
}

export function gapLabel(ms:number){
  const minutes=Math.max(1,Math.round(ms/60000));
  if(minutes<60)return t.minutesLater.replace('{n}',String(minutes));
  if(minutes<24*60){
    // Exact within a day: a 1.5-hour jump reads 1 小时 30 分钟后, not a rounded 2 小时后.
    const h=Math.floor(minutes/60),m=minutes%60;
    return m?t.hoursMinutesLater.replace('{h}',String(h)).replace('{m}',String(m)):t.hoursLater.replace('{n}',String(h));
  }
  const hours=Math.round(minutes/60);
  if(hours%24===0)return t.wholeDaysLater.replace('{d}',String(hours/24));
  return t.daysLater.replace('{d}',String(Math.floor(hours/24))).replace('{h}',String(hours%24));
}

const SHANGHAI=8*3600000,DAY=86400000;
/** Asia/Shanghai has no daylight saving, so a fixed offset gives exact calendar days. */
const shanghai=(ms:number)=>TimeService.fromTimestamp(ms+SHANGHAI);
const dayNumber=(ms:number)=>Math.floor((ms+SHANGHAI)/DAY);
const pad=(n:number)=>String(n).padStart(2,'0');

export function dayLabel(fromSimAt:number,toSimAt:number){
  const diff=dayNumber(toSimAt)-dayNumber(fromSimAt);
  if(diff===0)return t.today;
  if(diff===1)return t.tomorrow;
  if(diff===2)return t.dayAfter;
  const date=shanghai(toSimAt);
  return `${t.weekdays[date.getUTCDay()]} ${pad(date.getUTCMonth()+1)}-${pad(date.getUTCDate())}`;
}

/** Title of a plan review: changed (with a count), nothing to change, or the original script continues. */
export function reviewTitle(status:'applied'|'failed'|undefined,count:number){
  if(status==='failed')return t.review.failed;
  return count?`${t.review.changed} · ${t.review.count.replace('{n}',String(count))}`:t.review.none;
}

export function transitionText(transition:SceneTransition){
  const date=shanghai(transition.toSimAt);
  if(transition.kind==='review')return reviewTitle(transition.planStatus,transition.changeCount??0);
  if(transition.kind==='planning')return `${t.planningCover} · ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
  return `⏩ ${gapLabel(transition.toSimAt-transition.fromSimAt)} · ${dayLabel(transition.fromSimAt,transition.toSimAt)} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}

/** Phone overlay lines: the gap big, then the delivered day, time and weekday ("今天 13:00 · 周一"). */
export function transitionParts(transition:SceneTransition){
  const date=shanghai(transition.toSimAt),day=dayLabel(transition.fromSimAt,transition.toSimAt);
  const clock=`${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`,weekday=t.weekdays[date.getUTCDay()];
  if(transition.kind==='review')return {gap:reviewTitle(transition.planStatus,transition.changeCount??0),when:`${t.planningNow} ${day} ${clock} · ${weekday}`};
  // A manual step planning first: the jump is not known yet, so show the current time under 正在安排剧情….
  if(transition.kind==='planning')return {gap:t.planningCover,when:`${t.planningNow} ${day} ${clock} · ${weekday}`};
  // Beyond 后天 the day label already carries the weekday and date.
  return {gap:`⏩ ${gapLabel(transition.toSimAt-transition.fromSimAt)}`,when:day.startsWith(weekday)?`${day} ${clock}`:`${day} ${clock} · ${weekday}`};
}

/** The pending transition of a demo-clock run: script runs keep it in `script`, others in `clock`. */
export function activeTransition(state:PhoneState|null|undefined){
  if(state?.script)return state.script.transition;
  return state?.clock?.mode==='demo'?state.clock.transition??null:null;
}

/** The operator's 执行下一个 still in progress (plan, transition or a short wait), if any. */
export function pendingStep(state:PhoneState|null|undefined){
  if(state?.script)return state.script.step??null;
  return state?.clock?.mode==='demo'?state.clock.step??null:null;
}

export function ownerWaitOf(state:PhoneState|null|undefined):OwnerWait|null{
  if(state?.script)return state.script.ownerWait??null;
  return state?.clock?.mode==='demo'?state.clock.ownerWait??null:null;
}

/** Status line for a scene change waiting for the owner: proposals first, otherwise a script NPC still replying. */
export function ownerWaitText(wait:OwnerWait,owner?:string){
  const n=wait.proposalIds.length;
  return n?t.ownerWaitProposals.replace('{owner}',owner||t.ownerFallback).replace('{n}',String(n)):t.ownerWaitNpc;
}

export function planFailureText(failure:ScriptPlanning['failure']){
  if(!failure)return t.failureUnknown;
  const hint=t.failure[failure.code]??t.failureUnknown;
  return failure.message?`${hint}：${failure.message}`:hint;
}

/** The active plan while it waits or runs; otherwise the latest finished plan. */
export function planningView(script:ScriptState):ScriptPlanning|undefined{
  const current=script.planning;
  if(current&&['waiting_quiet','running'].includes(current.status))return current;
  return current??script.plans.at(-1);
}

/** Status line for a running plan: an external plan nobody has claimed yet means the host worker is not picking it up. */
export function runningText(plan:ScriptPlanning){
  return plan.executor==='external'&&!plan.claimedAt?t.waitingWorker:t.running;
}

/** Author time `YYYY-MM-DDTHH:MM` (Asia/Shanghai) relative to the plan's phone day: 18:00, 明天 07:30 or 10月22日 09:00. */
export function changeTime(time:unknown,refSimAt?:number){
  if(typeof time!=='string')return '';
  const ms=TimeService.parseToTimestamp(time+':00+08:00'),date=shanghai(ms);
  const clock=`${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
  const diff=refSimAt===undefined?null:dayNumber(ms)-dayNumber(refSimAt);
  if(diff===0)return clock;
  if(diff===1)return `${t.tomorrow} ${clock}`;
  if(diff===2)return `${t.dayAfter} ${clock}`;
  return `${date.getUTCMonth()+1}月${date.getUTCDate()}日 ${clock}`;
}

/** One line of quoted text: whitespace collapsed, at most `limit` characters. */
export function excerpt(value:unknown,limit=18){
  if(typeof value!=='string')return '';
  const chars=[...value.replace(/\s+/g,' ').trim()];
  return chars.length>limit?chars.slice(0,limit).join('')+'…':chars.join('');
}

const quote=(value:unknown)=>{const text=excerpt(value);return text?`「${text}」`:'';};
const kindName=(kind:string)=>t.reviewKinds[kind]??kind;
function whoName(change:PlanChange){
  if(change.kind==='notification'&&change.who)return (activityAppNames as Record<string,string>)[change.who]??change.who;
  return change.who;
}
/** What the event says, for add/remove lines: an email's subject, otherwise its body, text or NPC instruction. */
const gist=(source:Record<string,unknown>)=>source.kind==='email'?source.subject:source.body??source.text??source.instruction;

const DIFF_FIELDS=['time','title','subject','body','text','instruction','channel','silent'] as const;
/** Field-level diff of an updated event: 时间 18:30→18:00 · 内容「…」. */
function fieldDiff(before:Record<string,unknown>,after:Record<string,unknown>,refSimAt?:number){
  const parts:string[]=[],changed=new Set(changedFields(before,after));
  for(const field of DIFF_FIELDS){
    if(!changed.has(field))continue;
    const label=t.reviewFields[field==='title'?'subject':field];
    if(field==='time')parts.push(`${label} ${changeTime(before.time,refSimAt)}→${changeTime(after.time,refSimAt)}`);
    else if(field==='silent')parts.push(`${label} ${after.silent?t.reviewFields.on:t.reviewFields.off}`);
    else if(field==='channel')parts.push(`${label} ${kindName(String(after.channel??''))}`);
    else parts.push(`${label}${quote(after[field])}`);
  }
  return parts;
}

/** Display line for one change, e.g. 新增：13:50 李航 微信「…」 / 改：林悦的微信（18:30）· 时间 18:30→18:00 / 删除：…. */
export function changeLine(change:PlanChange,refSimAt?:number){
  const who=whoName(change),kind=kindName(change.kind);
  if(change.op==='update'&&change.before&&change.after){
    const owner=change.kind==='checkin'||!who?kind:t.review.of.replace('{who}',who).replace('{kind}',kind);
    return [`${t.review.update}：${owner}（${changeTime(change.before.time,refSimAt)}）`,...fieldDiff(change.before,change.after,refSimAt)].join(' · ');
  }
  const subject=change.kind==='checkin'?kind:[who,kind].filter(Boolean).join(' ');
  const source=change.after??change.before??{};
  return `${t.review[change.op==='add'?'add':'remove']}：${changeTime(source.time,refSimAt)} ${subject}${quote(gist(source))}`;
}

export type PlanReview={tone:'changed'|'none'|'failed';title:string;note:string|null;lines:string[]};

/** The 剧情已调整 card of a finished plan, shared by the phone overlay and the script panel history. Older plans
 * without `changes` fall back to their ops (event id and the planner's reason). */
export function planReview(plan:FinishedPlan):PlanReview{
  if(plan.status==='failed')return {tone:'failed',title:t.review.failed,note:planFailureText(plan.failure),lines:[]};
  const lines=plan.changes?plan.changes.map(c=>changeLine(c,plan.simAt))
    :(plan.ops??[]).map(o=>`${t.review[o.op==='add'?'add':o.op==='remove'?'remove':'update']}：${o.id} · ${o.reason}`);
  return {tone:lines.length?'changed':'none',title:lines.length?t.review.changed:t.review.none,note:plan.summary||null,lines};
}

/** The finished plan a review transition shows. */
export function reviewedPlan(state:PhoneState|null|undefined,transition:SceneTransition|null|undefined){
  if(transition?.kind!=='review')return null;
  return state?.script?.plans.find(p=>p.id===transition.planId)??null;
}

/** Finished plans for the script panel's history, newest first. */
export function planHistory(script:ScriptState){
  return [...script.plans].reverse();
}

/** Phone time as M月D日 HH:mm (Asia/Shanghai), for dating plans in the history. */
export function simClock(simAt:number){
  const date=shanghai(simAt);
  return `${date.getUTCMonth()+1}月${date.getUTCDate()}日 ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}
