import {record,toolOutput,toolRequest,type ActivityItem} from './activityModel';
import * as TimeService from '@n2a/phone/time';
import {activityAppNames,strings as s} from '../shared/res/strings';

export type ActivityRecovery={failed:ActivityItem;resolved:ActivityItem;adjustment?:string};
const canonical=(value:unknown):string=>Array.isArray(value)?'['+value.map(canonical).join(',')+']'
  :value&&typeof value==='object'?'{'+Object.keys(record(value)).sort().map(key=>JSON.stringify(key)+':'+canonical(record(value)[key])).join(',')+'}'
  :JSON.stringify(value)??'undefined';
const isKeyed=(method:string)=>method==='agent.briefings.upsert'||method==='agent.followups.schedule';
const readApps=new Set([...Object.keys(activityAppNames),'wechat','feishu','email','sms','calendar','ctrip','railway12306','system','phone','notifications','context']);
const readOnly=(method:string)=>/\.(?:list|get|info|search)$/.test(method)
  &&(readApps.has(method.split('.')[0])||['agent.proposals.list','agent.proposals.get','agent.briefings.list','agent.followups.list'].includes(method));
function scheduledTime(value:unknown){
  if(typeof value!=='string'||!value.includes('T')||!/(Z|[+-]\d\d:\d\d)$/.test(value))return;
  const time=TimeService.parseToTimestamp(value);
  return Number.isFinite(time)&&time>0?time:undefined;
}
export function canCorrectInternally(item:ActivityItem){
  if(!item.call)return false;
  const {method,params}=toolRequest(item.call);
  return isKeyed(method)&&typeof params.key==='string'&&!!params.key.trim();
}
function identity(item:ActivityItem){
  if(!item.call)return;
  const {method,params}=toolRequest(item.call);
  if(isKeyed(method))return canCorrectInternally(item)?method+':'+String(params.key).trim():undefined;
  // Reads may recover the identical query. External writes and unknown tools do not.
  if(readOnly(method))return method+':'+canonical(params);
}
function validResult(item:ActivityItem){
  if(!item.call||toolOutput(item.call).ok!==true)return false;
  const {method,params}=toolRequest(item.call),data=record(toolOutput(item.call).data);
  if(method==='agent.briefings.upsert')return data.key===String(params.key).trim()&&Number.isInteger(data.version)&&Number(data.version)>0;
  if(method==='agent.followups.schedule')return data.key===String(params.key).trim()&&typeof data.id==='string'
    &&['scheduled','delivered'].includes(String(data.status))&&Number.isFinite(data.dueAt)
    &&data.dueAt===scheduledTime(params.at)&&scheduledTime(params.at)!==undefined;
  return readOnly(method);
}
function adjustment(failed:ActivityItem,resolved:ActivityItem){
  const a=toolRequest(failed.call!),b=toolRequest(resolved.call!);
  if(a.method==='agent.followups.schedule'){
    const oldTime=scheduledTime(a.params.at),newTime=scheduledTime(b.params.at);
    if(oldTime!==undefined&&newTime!==undefined&&oldTime!==newTime){
      const format=(time:number)=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(time);
      return s.activityFollowupAdjusted.replace('{before}',format(oldTime)).replace('{after}',format(newTime));
    }
    if(a.params.reason!==b.params.reason)return s.activityPlanAdjusted;
  }
  if(a.method==='agent.briefings.upsert'){
    // Correcting source references/version is bookkeeping. Changed content is disclosed.
    const fields=['domain','title','conclusion','basis','next','validUntil','followupId'];
    if(fields.some(field=>canonical(a.params[field])!==canonical(b.params[field])))return s.activityBriefingAdjusted;
  }
}
/** Reconcile only later proven results for the same object within this one turn. */
export function activityRecoveries(items:ActivityItem[]):ActivityRecovery[]{
  const tools=items.filter(item=>item.kind==='tool'&&item.call);
  const later=new Map<string,ActivityItem>(),recoveries:ActivityRecovery[]=[];
  for(let index=tools.length-1;index>=0;index--){
    const item=tools[index],key=identity(item);
    if(!key)continue;
    if(validResult(item))later.set(key,item);
    else if(toolOutput(item.call!).ok===false){
      const resolved=later.get(key);
      if(resolved)recoveries.push({failed:item,resolved,adjustment:adjustment(item,resolved)});
    }
  }
  return recoveries.reverse();
}
