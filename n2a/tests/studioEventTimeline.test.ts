import {expect,it} from 'vitest';
import {eventTimeline} from '../studio/eventTimeline';
import type {PhoneState,Scenario} from '../shared/types';

it('shows actual supplier notifications and Agent follow-ups alongside silent checkpoints',()=>{
  const scenario={events:[{id:'checkpoint',at:'2026-08-10T08:30:00+08:00',type:'system.checkpoint',mode:'silence',data:{}}]} as Scenario;
  const state={receipts:[{eventId:'wake',type:'agent.followup',mode:'follow_up',outcome:'woken',dynamic:true,timestamp:1786320000000},
    {eventId:'issued',type:'service.notification',mode:'notify',outcome:'notified',dynamic:true,timestamp:1786321200000}],
    inbox:[{id:'i1',eventId:'wake',kind:'follow_up',content:'继续办理'}],
    notifications:[{id:'n1',eventId:'issued',title:'换开完成',body:'已出票'}]} as PhoneState;
  const rows=eventTimeline(scenario,state);
  expect(rows.map(e=>e.id)).toEqual(['wake','issued','checkpoint']);
  expect(rows[0].mode).toBe('follow_up');
  expect(rows[0].data.content).toBe('继续办理');
  expect(rows[1].data.subject).toBe('换开完成');
  expect(eventTimeline(scenario,null)).toEqual(scenario.events);
});
