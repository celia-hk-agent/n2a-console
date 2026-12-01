import type {PhoneState,Scenario} from '../shared/types';
import * as TimeService from '@n2a/phone/time';

/** Merge recorded background deliveries with the author's fixed checkpoints. */
export function eventTimeline(scenario:Scenario|null|undefined,state:PhoneState|null|undefined):Scenario['events'] {
  const events=[...(scenario?.events??[])];
  const known=new Set(events.map(e=>e.id));
  for(const receipt of state?.receipts??[]){
    if(known.has(receipt.eventId)||receipt.timestamp===undefined)continue;
    const input=state?.inbox.find(i=>i.eventId===receipt.eventId);
    const notice=state?.notifications.find(n=>n.eventId===receipt.eventId);
    events.push({id:receipt.eventId,at:TimeService.fromTimestamp(receipt.timestamp).toISOString(),
      type:receipt.type??input?.kind??'event',mode:receipt.mode,
      data:{subject:notice?.title,content:input?.content??notice?.body??''}});
    known.add(receipt.eventId);
  }
  return events.sort((a,b)=>TimeService.parseToTimestamp(a.at)-TimeService.parseToTimestamp(b.at)
    || Number(!state?.receipts.some(r=>r.eventId===a.id))-Number(!state?.receipts.some(r=>r.eventId===b.id)));
}
