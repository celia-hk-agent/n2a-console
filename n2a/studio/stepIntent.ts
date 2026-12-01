import type {PhoneState,Scenario,StepIntent} from '../shared/types';

/** Presentation only. The real event and input still come from the service. */
export function stepIntent(state:PhoneState|undefined|null,scenario:Scenario|undefined|null):StepIntent|undefined {
  if(!state||state.readOnly||!state.agentReady||!['ready','running'].includes(state.phase))return;
  if(state.turns.some(t=>['queued','running'].includes(t.status))||state.userMessageInteractions?.some(i=>i.status==='pending'))return;
  let index=state.index;
  let event=scenario?.events[index];
  while(event?.type==='user.proposal.decide'){
    const target=(event.data.target as {eventId?:string}|undefined)?.eventId;
    const matching=state.proposals.filter(p=>target&&[p.eventId,p.updatedByEventId].includes(target));
    const pending=matching.some(p=>p.status==='pending');
    const decided=matching.some(p=>p.decisionSource==='manual'&&['approve','reject'].includes(p.decision??''));
    if(state.userPolicy!=='inactive'&&(pending||!decided))break;
    event=scenario?.events[++index];
  }
  if(!event)return;
  if(event.type==='user.message'&&state.userInputMode==='visual')return {id:crypto.randomUUID(),runId:state.runId,eventId:event.id,kind:'message'};
  if(event.type==='user.proposal.decide'){
    const target=(event.data.target as {eventId?:string}|undefined)?.eventId;
    const proposals=state.proposals.filter(p=>p.status==='pending'&&target&&[p.eventId,p.updatedByEventId].includes(target));
    if(proposals.length===1)return {id:crypto.randomUUID(),runId:state.runId,eventId:event.id,kind:'decision',proposalId:proposals[0].id,decision:String(event.data.decision)};
  }
}
