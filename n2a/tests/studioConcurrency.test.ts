import {describe,expect,it,vi} from 'vitest';
import {experimentControls} from '../studio/experimentControls';
import type {Job} from '../shared/types';

describe('experiment controls',()=>{
  const jobs=[{id:'a',status:'running'},{id:'b',status:'preparing'},{id:'old',status:'finished'}] as Job[];
  it('targets the selected experiment, never the first active one',()=>{
    expect(experimentControls(jobs,'b').activeJob?.id).toBe('b');
    expect(experimentControls(jobs,'old').activeJob).toBeUndefined();
    expect(experimentControls(jobs,'').activeJob).toBeUndefined();
  });
  it('allows another launch while jobs run until server capacity is exhausted',()=>{
    expect(experimentControls(jobs,'a',{active:2,limit:10,available:8}).full).toBe(false);
    expect(experimentControls(jobs,'a',{active:10,limit:10,available:0}).full).toBe(true);
    expect(experimentControls(jobs,'a',{active:9,limit:10,available:1}).full).toBe(false);
  });
});

it('establishes one browser session before parallel API requests',async()=>{
  vi.resetModules();
  let release!:()=>void;
  const waiting=new Promise<void>(resolve=>{release=resolve;});
  const fetch=vi.fn(async(url:string)=>{
    if(url.endsWith('/session'))await waiting;
    return new Response(JSON.stringify({ok:true,data:[]}),{headers:{'Content-Type':'application/json'}});
  });
  vi.stubGlobal('fetch',fetch);
  try{
    const {api}=await import('../shared/api');
    const calls=[api('jobs'),api('capacity'),api('tasks')];
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe('/api/studio/session');
    release();await Promise.all(calls);
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(fetch.mock.calls.filter(([url])=>url.endsWith('/session'))).toHaveLength(1);
  }finally{vi.unstubAllGlobals();}
});
