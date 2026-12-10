import type {PhoneState} from '../shared/types';
import type {ModelTurn,ModelToolCall} from '../shared/studioTypes';
import type {TraceGroup} from './traceGroups';
import apiTitles from '../shared/res/apiTitles.json';
import {strings as s} from '../shared/res/strings';

type RecordValue=Record<string,unknown>;
export const record=(v:unknown):RecordValue=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as RecordValue:{};
function decoded(value:unknown):unknown{
  if(typeof value!=='string')return value;
  try{return JSON.parse(value);}catch{return value;}
}
function canonical(value:unknown):string{
  if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
  if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(record(value)[k])).join(',')+'}';
  return JSON.stringify(value)??'undefined';
}
export type ActivityItem={id:string;kind:'input'|'reply'|'tool'|'final';text?:string;raw?:unknown;call?:ModelToolCall;round?:number;at?:number};

/** Join recorded model rounds with live tool records, including a live suffix. */
export function activityItems(group:TraceGroup,model:ModelTurn|undefined):ActivityItem[]{
  const inputs=group.traces.filter(t=>t.type==='input');
  const starts=new Set(group.traces.filter(t=>t.type==='tool_start'&&t.operationId).map(t=>t.operationId));
  const tools=group.traces.flatMap((trace,index)=>{
    if(trace.type==='tool_start'){
      const end=group.traces.find(t=>t.type==='tool'&&t.operationId===trace.operationId);
      return [{trace:{...trace,response:end?.response},index,used:false}];
    }
    return trace.type==='tool'&&(!trace.operationId||!starts.has(trace.operationId))?[{trace,index,used:false}]:[];
  });
  const result=group.traces.filter(t=>t.completion).at(-1);
  const final=result?.completion?.finalResponse||result?.completion?.summary||group.turn?.finalResponse||group.turn?.summary;
  const items:ActivityItem[]=inputs.map((t,i)=>({id:'input:'+i,kind:'input',text:inputText(t.input),raw:t.input,at:t.realAt}));
  const last=model?.rounds.at(-1);
  for(const round of model?.rounds??[]){
    if(round.reply)items.push({id:'reply:'+round.index,kind:round===last&&round.reply===final?'final':'reply',text:round.reply,round:round.index});
    for(const call of round.tools){
      const match=tools.find(t=>!t.used&&t.trace.name===call.name&&canonical(decoded(t.trace.arguments)??{})===canonical(decoded(call.arguments)??{}));
      if(match)match.used=true;
      items.push({id:match?'tool:'+match.index:'model-tool:'+(call.toolCallId??round.index+':'+items.length),kind:'tool',round:round.index,at:match?.trace.realAt,
        call:{...call,response:call.response??match?.trace.response}});
    }
  }
  for(const {trace,index,used} of tools)if(!used)items.push({id:'tool:'+index,kind:'tool',at:trace.realAt,call:{name:trace.name??s.tool,arguments:trace.arguments,response:trace.response}});
  if(final&&!items.some(i=>i.kind==='final'))items.push({id:'final',kind:'final',text:final,at:result?.realAt??group.turn?.finishedAt});
  return items;
}

export function inputText(value:unknown):string{
  const parsed=decoded(value),v=record(parsed);
  if(typeof parsed==='string')return parsed;
  const input=record(v.input),notification=record(v.notification);
  for(const text of [v.content,input.content,notification.body])if(typeof text==='string'&&text)return text;
  return s.activityInputRecorded;
}

const methods:Record<string,string>={
  'system.info':s.activityInspectPhone,'phone.tools.list':s.activityFindTools,
  'notifications.list':s.activityReadNotifications,'notifications.markRead':s.activityReadNotice,'notifications.dismiss':s.activityDismissNotice,
  'wechat.contacts.list':s.activityFindContact,'wechat.chats.list':s.activityReadChats,'wechat.messages.list':s.activityReadMessages,
  'wechat.messages.send':s.activitySendMessage,'wechat.moments.list':s.activityReadMoments,
  'email.messages.list':s.activityReadEmails,'email.messages.get':s.activityReadEmail,'email.messages.reply':s.activityReplyEmail,
  'agent.proposals.list':s.activityReadSuggestions,'agent.proposals.get':s.activityReadSuggestion,
  'agent.proposals.submit':s.activityPrepareSuggestion,'agent.proposals.update':s.activityUpdateSuggestion,'agent.proposals.cancel':s.activityCancelSuggestion,
  'calendar.events.list':s.activityReadCalendar,'calendar.events.create':s.activityAddCalendar,'calendar.events.update':s.activityUpdateCalendar,
};
export function toolRequest(call:ModelToolCall){
  const args=record(decoded(call.arguments)),request=record(decoded(args.request));
  const rawName=(call.name.split('__').at(-1)??call.name).replace(/^n2a_/,'');
  const nativeMethod=Object.keys(apiTitles).find(method=>method.replaceAll('.','_')===rawName);
  const method=typeof request.method==='string'?request.method:typeof args.method==='string'?args.method:nativeMethod??rawName.replaceAll('_','.');
  const params=Object.keys(request).length?record(decoded(request.params)):typeof args.method==='string'?record(decoded(args.params)):args;
  return {method,params,args,grouped:typeof request.method==='string'};
}

export function toolOutput(call:ModelToolCall){
  const output=record(decoded(call.response));
  // MCP trajectories can retain their text-content envelope instead of the HTTP result.
  if(Array.isArray(output.content)){
    for(const block of output.content){
      const parsed=record(decoded(record(block).text));
      if(typeof parsed.ok==='boolean')return output.isError===true?{...parsed,ok:false}:parsed;
    }
  }
  if(output.isError===true)return {...output,ok:false};
  return output;
}

export function toolPresentation(call:ModelToolCall,state?:PhoneState|null){
  const {method,params}=toolRequest(call);
  const contact=typeof params.wxid==='string'?state?.contacts?.find(c=>c.wxid===params.wxid):undefined;
  const email=typeof params.id==='string'?state?.emails?.find(e=>e.id===params.id):undefined;
  const target=contact?.alias||contact?.name||email?.subject;
  const output=toolOutput(call);
  let status:'success'|'error'|'pending'|'recorded'=call.response===undefined?'pending':'recorded';
  if(output.ok===true)status='success';else if(output.ok===false)status='error';
  const data=output.data,rows=Array.isArray(data)?data:Array.isArray(record(data).items)?record(data).items:undefined;
  const summary=status==='error'?(typeof output.error==='string'?output.error:output.error?JSON.stringify(output.error):s.toolFailed).slice(0,180):Array.isArray(rows)?s.activityItemCount.replace('{count}',String(rows.length)):undefined;
  return {title:methods[method]??(apiTitles as Record<string,string>)[method]??call.name,target,method,status,summary};
}

export function waitingForApproval(group:TraceGroup,state?:PhoneState|null){
  return !!state?.proposals.some(p=>p.status==='pending'&&!p.needsReview&&((!!group.turn?.inputId&&p.sourceInputId===group.turn.inputId)||(!!group.eventId&&(p.eventId===group.eventId||p.updatedByEventId===group.eventId))));
}
