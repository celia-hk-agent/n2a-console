import {describe,expect,it} from 'vitest';
import {mergeDetail,mergePhoneUpdate,mergePolledDetail,disconnectDetail} from '../studio/detailState';
import type {Detail,PhoneState} from '../shared/types';

const phone={runId:'run-1',phase:'running',index:2} as PhoneState;
const detail=(extra:Partial<Detail>={}):Detail=>({job:{id:'job-1',status:'running'} as Detail['job'],live:true,state:phone,
  scenario:null,traces:[],checkpoints:[{seq:1,eventId:'event-1',stage:'after_event'}],launchLog:'',...extra});

describe('console snapshot continuity',()=>{
  it('shows a delivered event before slow details without discarding evidence',()=>{
    const previous=detail({launchLog:'existing log',modelTurns:{}});
    const delivered={...phone,index:3,notifications:[{id:'new-wechat'}]} as PhoneState;
    const current=mergePhoneUpdate(previous,{job:previous.job,state:delivered,live:true});
    expect(current?.state).toBe(delivered);
    expect(current?.checkpoints).toBe(previous.checkpoints);
    expect(current?.modelTurns).toBe(previous.modelTurns);
    expect(current?.launchLog).toBe('existing log');
    // A slow full response captured before Next cannot hide the new notification.
    expect(mergePolledDetail(current,previous,0,1)).toBe(current);
    const nextPoll=detail({state:{...delivered,index:4}});
    expect(mergePolledDetail(current,nextPoll,1,1)?.state?.index).toBe(4);
  });
  it('keeps the last phone read-only on failed post-action refresh and isolates jobs',()=>{
    const previous=detail();
    const unavailable={job:previous.job,state:null,live:false};
    expect(mergePhoneUpdate(previous,unavailable)).toMatchObject({state:phone,live:false,stateStale:true});
    expect(mergePhoneUpdate(previous,{...unavailable,job:{...previous.job,id:'other'}})).toBe(previous);
    expect(mergePhoneUpdate(undefined,unavailable)).toBeUndefined();
  });
  it('keeps the same phone object and evidence directory through repeated null snapshots',()=>{
    const previous=detail();
    const missing=detail({state:null,live:false,checkpoints:[]});
    let current=previous;
    for(let i=0;i<3;i++){
      current=mergeDetail(current,missing);
      expect(current.state).toBe(previous.state);
      expect(current.checkpoints).toBe(previous.checkpoints);
      expect(current.live).toBe(false);
      expect(current.stateStale).toBe(true);
    }
    expect(previous.live).toBe(true);
    expect(previous.state?.readOnly).toBeUndefined();
  });
  it('disables live controls after a failed HTTP request without discarding the view',()=>{
    const previous=detail();
    const interrupted=disconnectDetail(previous);
    expect(interrupted?.state).toBe(previous.state);
    expect(interrupted?.live).toBe(false);
    expect(interrupted?.stateStale).toBe(true);
    expect(disconnectDetail(undefined)).toBeUndefined();
  });
  it('restores fresh data and controls on the next successful snapshot',()=>{
    const recovered=detail({state:{...phone,index:3}});
    const next=mergeDetail(disconnectDetail(detail()),recovered);
    expect(next.state).toBe(recovered.state);
    expect(next.live).toBe(true);
    expect(next.stateStale).toBe(false);
  });
  it('never carries an old phone into a different job or a reset',()=>{
    const newJob=detail({job:{id:'job-2',status:'preparing'} as Detail['job'],state:null,live:false});
    expect(mergeDetail(detail(),newJob).state).toBeNull();
    expect(mergeDetail(undefined,newJob).state).toBeNull();
  });
  it('replaces retained data with the final archive while keeping it read-only',()=>{
    const archived=detail({job:{id:'job-1',status:'finished'} as Detail['job'],live:false,state:{...phone,phase:'completed',readOnly:true}});
    const next=mergeDetail(disconnectDetail(detail()),archived);
    expect(next.state).toBe(archived.state);
    expect(next.live).toBe(false);
    expect(next.stateStale).toBe(false);
  });
});
