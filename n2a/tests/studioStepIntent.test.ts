import {expect,it} from 'vitest';
import {stepIntent} from '../studio/stepIntent';
import type {PhoneState,Proposal,Scenario} from '../shared/types';
const state=()=>({runId:'r',phase:'running',agentReady:true,index:0,userInputMode:'visual',turns:[],proposals:[],userMessageInteractions:[]} as unknown as PhoneState);
const scenario=(type='user.message',data:Record<string,unknown>={content:'hello'})=>({events:[{id:'e',type,data}]} as Scenario);
it('opens visual input without creating an input, turn or receipt',()=>{
  const before=state(),original=structuredClone(before);
  expect(stepIntent(before,scenario())).toMatchObject({runId:'r',eventId:'e',kind:'message'});
  expect(before).toEqual(original);
  expect(stepIntent({...before,userInputMode:'direct'},scenario())).toBeUndefined();
});
it('does not prepare inactive, ended, busy, disconnected or missing events',()=>{
  for(const patch of [{readOnly:true},{agentReady:false},{phase:'completed'},{phase:'timeout'},{phase:'failed'},{turns:[{status:'running'}]},{turns:[{status:'queued'}]},{userMessageInteractions:[{status:'pending'}]},{index:1}])
    expect(stepIntent({...state(),...patch} as PhoneState,scenario())).toBeUndefined();
  expect(stepIntent(null,scenario())).toBeUndefined();
  expect(stepIntent(state(),null)).toBeUndefined();
  expect(stepIntent(state(),scenario('wechat.receive'))).toBeUndefined();
});
it('marks only an unambiguous pending proposal, including revisions, without deciding it',()=>{
  const before=state();before.proposals=[{id:'p',status:'pending',eventId:'first',updatedByEventId:'revision'} as Proposal];
  const event=scenario('user.proposal.decide',{target:{eventId:'revision'},decision:'reject'});
  expect(stepIntent(before,event)).toMatchObject({kind:'decision',proposalId:'p',decision:'reject'});
  expect(before.proposals[0].status).toBe('pending');
  expect(stepIntent({...before,proposals:[...before.proposals,{...before.proposals[0],id:'other'}]},event)).toBeUndefined();
  expect(stepIntent({...before,proposals:[{...before.proposals[0],status:'rejected'}]},event)).toBeUndefined();
  expect(stepIntent(before,scenario('user.proposal.decide',{decision:'reject'}))).toBeUndefined();
});
it('prepares the next visual message behind consecutive skipped decisions',()=>{
  const before=state();
  before.proposals=[{id:'p',status:'rejected',eventId:'source',decision:'reject',decisionSource:'manual'} as Proposal];
  const events={events:[
    {id:'skip-1',type:'user.proposal.decide',data:{target:{eventId:'source'},decision:'approve'}},
    {id:'skip-2',type:'user.proposal.decide',data:{target:{eventId:'source'},decision:'reject'}},
    {id:'next',type:'user.message',data:{content:'hello'}}
  ]} as Scenario;
  expect(stepIntent(before,events)).toMatchObject({eventId:'next',kind:'message'});
  expect(before.index).toBe(0);
  expect(stepIntent({...before,userPolicy:'inactive',proposals:[{...before.proposals[0],status:'pending'}]},events)).toMatchObject({eventId:'next',kind:'message'});
  expect(stepIntent({...before,proposals:[{...before.proposals[0],status:'pending'}]},events)).toMatchObject({eventId:'skip-1',kind:'decision'});
});
