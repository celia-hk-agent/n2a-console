import type {Capacity,Job} from '../shared/studioTypes';

export function experimentControls(jobs:Job[],selectedId:string,capacity?:Capacity){
  return {
    activeJob:jobs.find(job=>job.id===selectedId&&['preparing','running','stopping'].includes(job.status)),
    full:!!capacity&&capacity.available===0,
  };
}
