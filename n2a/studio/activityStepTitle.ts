import type {ActivityStep} from './activitySummary';
import {record,toolOutput,toolRequest,type ActivityItem} from './activityModel';
import type {PhoneState} from '../shared/types';
import {activityStepActions,strings as s} from '../shared/res/strings';

export type ActivityScope={turnId?:string;eventId?:string;operations?:ActivityItem[]};
export const activityTitleLimit=20;
const text=(value:unknown)=>typeof value==='string'?value
  .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'')
  .replace(/\b(?:wxid_[\w-]+|(?:proposal|turn|notification|input)-[a-f\d]{16,})\b/gi,'')
  .replace(/[（(]\s*[）)]/g,'').replace(/\s+/g,' ').trim():'';
const rows=(value:unknown)=>Array.isArray(value)?value.map(record):[];
function recipient(params:Record<string,unknown>,state?:PhoneState|null){
  if(typeof params.wxid==='string'){
    const contact=state?.contacts?.find(c=>c.wxid===params.wxid);
    return text(contact?.alias||contact?.name);
  }
  if(typeof params.chatId==='string'){
    const chat=rows(state?.phoneApps?.feishu?.chats).find(c=>c.id===params.chatId);
    return text(chat?.title);
  }
  return '';
}
/** Use only named objects in the actual request/recorded result; never raw bodies or IDs. */
function operationSubject(item:ActivityItem,state:PhoneState|null|undefined,topicKey:string){
  const {method,params,args}=toolRequest(item.call!),output=toolOutput(item.call!);
  const result=output.ok===false?undefined:output.data,data=record(result),patch=record(params.patch);
  const actionRows=rows(args.actions??data.actions),action=actionRows.length===1?actionRows[0]:undefined;
  const actionParams=record(action?.params);
  if(method.startsWith('agent.proposals.')||['plan','reviewPlan','withdraw'].includes(topicKey)){
    const summary=text(args.actionRequest)||text(data.actionRequest)||text(args.summary)||text(data.summary);
    if(summary)return summary;
    const proposals=rows(result);
    if(proposals.length===1){const subject=text(proposals[0].actionRequest)||text(proposals[0].summary);if(subject)return subject;}
    const target=recipient(actionParams,state);
    if(target)return target;
  }
  for(const candidate of [params.title,params.subject,patch.title,data.title,data.subject]){
    if(text(candidate))return text(candidate);
  }
  // An individual returned object is identifiable; a bulk list has no implied winner.
  const listed=rows(Array.isArray(result)?result:data.items);
  if(listed.length===1){
    const subject=text(listed[0].subject)||text(listed[0].title);
    if(subject)return subject;
  }
  if(method.startsWith('email.')&&typeof params.id==='string'){
    const email=state?.emails?.find(e=>e.id===params.id);
    if(email)return email.subject;
  }
  return recipient(params,state)||text(params.query);
}
/** Exact turn context is a fallback; a later notification never renames an earlier step. */
function sourceSubject(state:PhoneState|null|undefined,scope:ActivityScope){
  if(!state)return '';
  const turn=state.turns?.find(t=>t.id===scope.turnId);
  const eventId=turn?.eventId??scope.eventId;
  const note=state.notifications?.find(n=>turn?.notificationId?n.id===turn.notificationId:!!eventId&&n.eventId===eventId);
  return text(note?.title);
}
function bounded(value:string,limit=activityTitleLimit){
  const chars=Array.from(value);
  if(limit<=0)return '';
  return chars.length<=limit?value:chars.slice(0,limit-1).join('')+'…';
}
export function specificStepTitle(step:ActivityStep,state?:PhoneState|null,scope:ActivityScope={}){
  const subjects=[...new Set(step.items.map(item=>operationSubject(item,state,step.topic.key)).filter(Boolean))];
  const subject=subjects[0]||sourceSubject(state,scope);
  if(!subject)return bounded(step.topic.label);
  const action=(activityStepActions as Record<string,string>)[step.topic.key]??step.topic.label;
  const head=s.activitySpecificTitle.replace('{action}',action).replace('{subject}','');
  const suffix=subjects.length>1?s.activitySubjects.replace('{subject}','').replace('{count}',String(subjects.length)):'';
  const budget=activityTitleLimit-Array.from(head+suffix).length;
  return bounded(head+bounded(subject,budget)+suffix);
}
