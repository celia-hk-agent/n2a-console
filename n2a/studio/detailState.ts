import type {Detail,PhoneUpdate} from '../shared/studioTypes';

/** Action feedback updates only the phone; existing evidence stays visible. */
export function mergePhoneUpdate(previous:Detail|undefined,phone:PhoneUpdate):Detail|undefined {
  if(!previous||previous.job.id!==phone.job.id)return previous;
  return mergeDetail(previous,{...previous,...phone});
}

/** A full-detail request started before action feedback must not rewind it. */
export function mergePolledDetail(previous:Detail|undefined,next:Detail,requestedVersion:number,currentVersion:number):Detail|undefined {
  return requestedVersion===currentVersion?mergeDetail(previous,next):previous;
}

/** Keep the mounted phone during a temporary snapshot outage, within one job. */
export function mergeDetail(previous:Detail|undefined,next:Detail):Detail {
  if(next.state)return {...next,stateStale:false};
  if(previous?.job.id!==next.job.id||!previous.state)return next;
  return {...next,state:previous.state,live:false,stateStale:true,
    checkpoints:previous.checkpoints,audit:previous.audit};
}

export function disconnectDetail(previous:Detail|undefined):Detail|undefined {
  return previous?{...previous,live:false,stateStale:!!previous.state}:previous;
}
