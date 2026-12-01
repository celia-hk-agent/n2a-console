/**
 * Pure model for the Studio operator event calendar (dynamic-script tasks): one column per simulated day, the current
 * phone time, the next delivery, EventScheduleAgent changes (from script.meta / script.removed / script.plans) and the
 * live sources outside the script that also move the clock (小艺 follow-ups, legacy NPC replies). Read-only.
 */
import type {PhoneState,Scenario,ScriptEventMeta,ScriptState} from '../shared/types';
import {activityAppNames,calendarStrings as t,scriptStrings as st} from '../shared/res/strings';
import * as TimeService from '@n2a/phone/time';

type Event=Scenario['events'][number];
export type CalendarKind='wechat'|'sms'|'email'|'notification'|'npc'|'checkin'|'followup'|'npcReply'|'other';
export type CalendarStatus='delivered'|'pending'|'removed'|'cancelled';
/** One EventScheduleAgent edit of an event: author-format fields before and after it. */
export type CalendarRevision={planId:string|null;reason:string;planSummary:string|null;before:Record<string,unknown>;after:Record<string,unknown>;fields:string[]};
export type CalendarPlanNote={planId:string|null;reason:string|null;planSummary:string|null};
export type CalendarItem={
  key:string;id:string;at:number;kind:CalendarKind;who:string;summary:string;
  /** 'script': the live or removed script timeline; others are not part of the script but also advance the clock. */
  source:'script'|'followup'|'npcReply';
  status:CalendarStatus;
  /** The next delivery among the script and the live sources. */
  next:boolean;
  /** Delivered, removed, cancelled, or already in the past and not the next delivery. */
  dim:boolean;
  silent:boolean;npcOnly:boolean;mustKeep:boolean;
  changes:('added'|'modified'|'removed')[];
  added?:CalendarPlanNote;removed?:CalendarPlanNote;revisions:CalendarRevision[];
  /** Full text fields for the detail view (field key -> value). */
  fields:[string,string][];
  notes?:string;question?:string;event?:Event;
};
export type CalendarDay={key:string;label:string;items:CalendarItem[];
  /** Position of the current-time line in `items` (items before it are at or before now), or null on other days. */
  nowAt:number|null};
export type CalendarModel={now:number;days:CalendarDay[];nextKey:string|null;nowDay:string};

/** Optional snapshot fields the calendar reads; absent in older runs. */
type NpcRequest={id:string;wxid?:string;text?:string;reply?:string;status:string;dueAt:number;sentAt?:number};
type CalendarState=PhoneState&{npcs?:{requests?:NpcRequest[]}|null;script?:ScriptState&{people?:Record<string,{name?:string}>}};

const SHANGHAI=8*3600000,DAY=86400000;
const pad=(n:number)=>String(n).padStart(2,'0');
/** Asia/Shanghai has no daylight saving; dynamic scripts only support this zone. */
export function dayKey(ms:number){const d=TimeService.fromTimestamp(ms+SHANGHAI);return `${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}-${pad(d.getUTCDate())}`;}
export function dayTitle(ms:number){const d=TimeService.fromTimestamp(ms+SHANGHAI);return `${d.getUTCMonth()+1}/${d.getUTCDate()} ${st.weekdays[d.getUTCDay()]}`;}
export function clockText(ms:number){const d=TimeService.fromTimestamp(ms+SHANGHAI);return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;}
export const dayStart=(ms:number)=>Math.floor((ms+SHANGHAI)/DAY)*DAY-SHANGHAI;

const KIND_BY_TYPE:Record<string,CalendarKind>={'wechat.receive':'wechat','sms.receive':'sms','email.receive':'email','app.notification':'notification','agent.checkin':'checkin','npc.act':'npc'};
const oneLine=(value:unknown)=>String(value??'').replace(/\s+/g,' ').trim();
const str=(value:unknown)=>typeof value==='string'?value:value==null?'':JSON.stringify(value);

function nameIndex(state:CalendarState){
  const script=state.script,names:Record<string,string>={};
  for(const [key,person] of Object.entries(script?.people??{}))if(person?.name)names[key]=person.name;
  // Older snapshots have no script.people: learn names from the script's own WeChat/SMS events.
  const all=[...(script?.events??[]).map(e=>({e,m:script?.meta[e.id]})),...(script?.removed??[]).map(r=>({e:r.event,m:r.meta}))];
  for(const {e,m} of all){const from=m?.source?.from;const name=e.data.name??e.data.sender;if(typeof from==='string'&&typeof name==='string'&&!names[from])names[from]=name;}
  return names;
}

function describe(event:Event,meta:ScriptEventMeta|undefined,names:Record<string,string>){
  const data=event.data,kind=(meta?.kind as CalendarKind|undefined)??KIND_BY_TYPE[event.type]??'other';
  const fields:[string,string][]=[];
  const add=(key:string,value:unknown)=>{const v=str(value);if(v)fields.push([key,v]);};
  let who='',summary='';
  if(kind==='wechat'||kind==='sms'){who=str(data.name??data.sender);summary=oneLine(data.content);add('content',data.content);}
  else if(kind==='email'){who=str(data.fromName??data.from);summary=oneLine(data.subject)+(data.body?' · '+oneLine(data.body):'');add('from_address',data.from);add('subject',data.subject);add('content',data.body);}
  else if(kind==='notification'){const app=str(data.appId);who=(activityAppNames as Record<string,string>)[app]??app;summary=oneLine(data.title)+(data.body?'：'+oneLine(data.body):'');add('title',data.title);add('content',data.body);}
  else if(kind==='npc'){const id=str(data.npcId);who=names[id]??id;summary=oneLine(data.instruction);add('channel',data.channel);add('instruction',data.instruction);}
  else if(kind==='checkin'){who=t.assistant;summary=oneLine(data.text);add('content',data.text);}
  else{summary=oneLine(data.content??data.subject??data.title??data.body??data.description);add('content',summary);}
  return {kind,who,summary,fields};
}

const planNote=(script:ScriptState|undefined,planId:string|null,reason:string|null):CalendarPlanNote=>
  ({planId,reason,planSummary:script?.plans.find(p=>p.id===planId)?.summary??null});

/** Author-format fields that differ between two versions of an event (shared with the 剧情已调整 review lines). */
export function changedFields(before:Record<string,unknown>,after:Record<string,unknown>){
  const keys=[...new Set([...Object.keys(before),...Object.keys(after)])];
  return keys.filter(k=>JSON.stringify(before[k])!==JSON.stringify(after[k]));
}

/** Each recorded change, with `after` taken from the next change's `before` or the current author source. */
export function revisions(script:ScriptState|undefined,meta:ScriptEventMeta|undefined):CalendarRevision[]{
  if(!meta?.changes?.length)return [];
  return meta.changes.map((change,i)=>{
    const before=change.before??{},after=(i+1<meta.changes.length?meta.changes[i+1].before:meta.source)??{};
    return {...planNote(script,change.planId,change.reason),reason:change.reason,before,after,fields:changedFields(before,after)};
  });
}

function scriptItems(state:CalendarState,scenario:Scenario|null|undefined):CalendarItem[]{
  const script=state.script,names=nameIndex(state);
  const delivered=new Set(state.receipts?.map(r=>r.eventId)??[]);
  const events=script?.events??scenario?.events??[];
  const item=(event:Event,meta:ScriptEventMeta|undefined,status:CalendarStatus,removed?:{planId:string;reason:string}):CalendarItem=>{
    const {kind,who,summary,fields}=describe(event,meta,names);
    const changes:CalendarItem['changes']=[];
    const added=meta?.origin==='event_schedule_agent'?planNote(script,meta.planId,meta.reason):undefined;
    if(added)changes.push('added');
    const revs=revisions(script,meta);
    if(revs.length)changes.push('modified');
    if(removed)changes.push('removed');
    return {key:(removed?'removed:':'script:')+event.id,id:event.id,at:TimeService.parseToTimestamp(event.at),kind,who,summary,source:'script',status,next:false,dim:false,
      silent:event.mode==='silence',npcOnly:kind==='npc'&&meta?.source?.send===false,mustKeep:!!meta?.mustKeep,changes,added,
      removed:removed?planNote(script,removed.planId,removed.reason):undefined,revisions:revs,fields,notes:meta?.notes||undefined,question:meta?.await?.question,event};
  };
  const live=events.map((e,i)=>item(e,script?.meta[e.id],(script?i<state.index:false)||delivered.has(e.id)?'delivered':'pending'));
  const gone=(script?.removed??[]).map(r=>item(r.event,r.meta,'removed',r));
  return [...live,...gone];
}

function sourceItems(state:CalendarState):CalendarItem[]{
  const base={source:'followup' as const,next:false,dim:false,silent:false,npcOnly:false,mustKeep:false,changes:[],revisions:[]};
  const followups=(state.followups??[]).map(f=>({...base,key:'followup:'+f.id,id:f.id,at:f.dueAt,kind:'followup' as const,who:t.assistant,summary:oneLine(f.reason),
    status:(f.status==='delivered'?'delivered':f.status==='cancelled'?'cancelled':'pending') as CalendarStatus,fields:[['content',f.reason]] as [string,string][]}));
  const replies=(state.npcs?.requests??[]).map(r=>{
    const name=state.contacts?.find(c=>c.wxid===r.wxid)?.name??r.wxid??'NPC';
    const fields:[string,string][]=[];if(r.text)fields.push(['owner',r.text]);if(r.reply)fields.push(['content',r.reply]);
    return {...base,source:'npcReply' as const,key:'npc:'+r.id,id:r.id,at:r.dueAt,kind:'npcReply' as const,who:name,summary:oneLine(r.reply??r.text),
      status:(r.status==='delivered'?'delivered':r.status==='failed'?'cancelled':'pending') as CalendarStatus,fields};
  });
  return [...followups,...replies];
}

/** Build the calendar from a polled phone state (or, before launch, the authored scenario). */
export function calendarModel(state:PhoneState|null|undefined,scenario?:Scenario|null):CalendarModel{
  const s=(state??{receipts:[],index:0,time:0}) as CalendarState;
  const now=s.time||0;
  const items=[...scriptItems(s,scenario),...sourceItems(s)];
  // Script order is kept for equal times (the runtime delivers the live list in order).
  const order=new Map(items.map((x,i)=>[x.key,i]));
  items.sort((a,b)=>a.at-b.at||order.get(a.key)!-order.get(b.key)!);
  // Only the first undelivered live script event can be next; a live source due earlier is delivered before it.
  const scriptNext=items.find(x=>x.source==='script'&&x.status==='pending');
  const candidates=items.filter(x=>x.status==='pending'&&(x.source!=='script'||x===scriptNext));
  const next=candidates[0]??null;
  for(const x of items){x.next=x===next;x.dim=x.status!=='pending'||(x.at<now&&!x.next);}
  const byDay=new Map<string,CalendarItem[]>();
  for(const x of items){const key=dayKey(x.at);byDay.set(key,[...(byDay.get(key)??[]),x]);}
  const nowDay=dayKey(now);
  if(now&&!byDay.has(nowDay))byDay.set(nowDay,[]);
  const days=[...byDay.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([key,list])=>{
    const sample=list[0]?.at??now;
    const nowAt=key===nowDay&&now?list.filter(x=>x.at<now||(x.at===now&&x.status!=='pending')).length:null;
    return {key,label:dayTitle(sample),items:list,nowAt};
  });
  return {now,days,nextKey:next?.key??null,nowDay};
}

/** Labels shown on a card, in display order. */
export function itemTags(item:CalendarItem){
  const tags:{id:string;label:string}[]=[];
  if(item.source!=='script')tags.push({id:'external',label:t.notScript});
  for(const change of item.changes)tags.push({id:change,label:t[change]});
  if(item.silent)tags.push({id:'silent',label:t.silent});
  if(item.npcOnly)tags.push({id:'npc-only',label:t.npcOnly});
  return tags;
}
