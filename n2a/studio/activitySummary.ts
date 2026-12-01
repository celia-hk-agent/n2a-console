import {activityRecoveries,canCorrectInternally} from './activityRecovery';
import {specificStepTitle,type ActivityScope} from './activityStepTitle';
export type {ActivityScope} from './activityStepTitle';
import type {ActivityItem} from './activityModel';
import {record,toolOutput,toolPresentation,toolRequest} from './activityModel';
import type {PhoneState} from '../shared/types';
import {activityAppNames,activitySummaries,strings as s} from '../shared/res/strings';

type Topic={key:string;label:string};
export type ActivityStep={id:string;kind:'step';topic:Topic;items:ActivityItem[]};
export type ActivityBlock=ActivityItem|ActivityStep;
export type StepStatus='success'|'error'|'pending'|'recorded'|'missing'|'recovered'|'adjusted'|'correcting';
const writeVerbs=new Set(['send','reply','create','update','delete','trash','cancel','book','pay','submit','set','add','remove','write','move','copy','schedule','dial','speak','hangup','answer','post','comment','like','activate','apply','clear','configure','connect','control','disconnect','dismiss','favorite','follow','join','leave','markRead','mkdir','react','request','restore','review','save','tracks']);

function topicFor(item:ActivityItem,replyMode?:string):Topic{
  const {method,grouped}=toolRequest(item.call!),output=toolOutput(item.call!),data=record(output.data);
  const [app]=method.split('.'),verb=method.split('.').at(-1)??'';
  // A successful tool request can mean a proposal was prepared, not that its actions ran.
  const proposal=Array.isArray(data.actions)&&typeof data.summary==='string';
  let key:keyof typeof activitySummaries|undefined;
  if(method==='agent.proposals.cancel')key='withdraw';
  else if(method.startsWith('agent.proposals.')&&!['agent.proposals.submit','agent.proposals.update'].includes(method))key='reviewPlan';
  else if(proposal||method==='agent.proposals.submit'||method==='agent.proposals.update'||(grouped&&replyMode==='approval'&&!['agent','notifications','system','phone'].includes(app)&&writeVerbs.has(verb)))key='plan';
  else if(method.startsWith('agent.briefings.'))key='briefing';
  else if(method.startsWith('context.observations.'))key='observations';
  else if(method==='agent.interaction.respond')key='respond';
  else if(method.startsWith('agent.followups.'))key=writeVerbs.has(verb)?'followup':'reviewFollowup';
  else if(method==='agent.updates.send')key='updateOwner';
  else if(method.startsWith('contacts.calls.')||method.startsWith('contacts.audio.'))key=verb==='dial'?'call':verb==='speak'?'speak':verb==='hangup'?'hangup':'reviewCall';
  else if(method.startsWith('contacts.people.')||method==='wechat.contacts.list')key=writeVerbs.has(verb)?'contactsEdit':'contacts';
  else if(method==='email.messages.send'||method==='email.messages.reply')key='sendEmail';
  else if(app==='email')key=writeVerbs.has(verb)?'emailEdit':'email';
  else if(method==='wechat.messages.send'||method==='feishu.messages.send'||method==='sms.messages.send')key='message';
  else if(app==='wechat')key=writeVerbs.has(verb)?'wechatEdit':'wechat';
  else if(app==='feishu')key='feishu';
  else if(app==='sms')key=writeVerbs.has(verb)?'smsEdit':'sms';
  else if(app==='calendar')key=writeVerbs.has(verb)?'calendarEdit':'calendar';
  else if(app==='ctrip'||app==='railway12306')key=verb==='book'||method==='ctrip.bookings.create'?'booking':writeVerbs.has(verb)?'travelEdit':'travel';
  else if(method==='alipay.payments.create')key='payment';
  else if(app==='notifications'||app==='system'||app==='phone')key='context';
  if(key)return {key,...activitySummaries[key]};
  const name=(activityAppNames as Record<string,string>)[app];
  if(name){
    const format=(pattern:string)=>pattern.replace('{app}',name);
    const text=writeVerbs.has(verb)?activitySummaries.appEdit:activitySummaries.appRead;
    return {key:app+':'+(writeVerbs.has(verb)?'edit':'read'),label:format(text.label)};
  }
  return {key:'other',...activitySummaries.other};
}

/** Group adjacent operations by user-facing purpose, retaining every original record for disclosure. */
export function summarizeActivity(items:ActivityItem[],replyMode?:string):ActivityBlock[]{
  const blocks:ActivityBlock[]=[];
  for(const item of items){
    if(item.kind!=='tool'||!item.call){blocks.push(item);continue;}
    const topic=topicFor(item,replyMode),previous=blocks.at(-1);
    if(previous?.kind==='step'&&previous.topic.key===topic.key)previous.items.push(item);
    else blocks.push({id:'step:'+item.id,kind:'step',topic,items:[item]});
  }
  return blocks;
}

const brief=(value:unknown)=>typeof value==='string'?value.replace(/\s+/g,' ').trim().slice(0,100):'';
export function stepPresentation(step:ActivityStep,state:PhoneState|null|undefined,active:boolean,current=false,scope:ActivityScope={}){
  const views=step.items.map(item=>toolPresentation(item.call!,state));
  const recoveries=activityRecoveries(scope.operations??step.items).filter(r=>step.items.some(item=>item.id===r.failed.id));
  const unresolved=step.items.filter((item,index)=>views[index].status==='error'&&!recoveries.some(r=>r.failed.id===item.id));
  const adjustments=[...new Set(recoveries.map(r=>r.adjustment).filter((text):text is string=>!!text))];
  let status:StepStatus='recorded';
  if(unresolved.length)status=active&&current&&unresolved.every(canCorrectInternally)?'correcting':'error';
  else if(views.some(view=>view.status==='pending'))status=active?'pending':'missing';
  // A returned call does not finish the phase while the model is still working.
  else if(active&&current)status=recoveries.length?'correcting':'pending';
  else if(recoveries.length)status=adjustments.length?'adjusted':'recovered';
  else if(views.every(view=>view.status==='success'))status='success';
  const effective=step.items.filter(item=>!recoveries.some(r=>r.failed.id===item.id));
  for(const recovery of recoveries)if(!effective.some(item=>item.id===recovery.resolved.id))effective.push(recovery.resolved);
  const title=specificStepTitle({...step,items:effective.length?effective:step.items},state,scope);
  const targets:string[]=[];
  for(const item of effective){
    const {params,args}=toolRequest(item.call!),output=toolOutput(item.call!),data=record(output.data);
    const view=toolPresentation(item.call!,state);
    const target=brief(step.topic.key==='plan'?(data.summary??args.summary):(view.target??params.subject??data.subject??params.query??(step.topic.key==='sendEmail'?params.to:undefined)));
    if(target&&!targets.includes(target))targets.push(target);
  }
  const attention=status==='error'?s.activityStepError:status==='missing'?s.activityStepMissing:undefined;
  const description=[attention,...adjustments].filter(Boolean).join('；')||undefined;
  return {title,status,context:targets.slice(0,2).join(' · '),description,correctionCount:recoveries.length,laterCorrection:recoveries.some(r=>!step.items.some(item=>item.id===r.resolved.id))};
}
