import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,expect,it} from 'vitest';
import {groupTraces,handlingTurn,turnStatus} from '../studio/traceGroups';
import {AgentTraces} from '../studio/AgentTraces';
import {activityItems,toolPresentation} from '../studio/activityModel';
import type {AgentTurn,Detail,Trace} from '../shared/types';

const trace=(type:string,turnId:string,extra:Partial<Trace>={}):Trace=>({type,turnId,realAt:100,...extra});
const turn=(id:string,extra:Partial<AgentTurn>={}):AgentTurn=>({id,eventId:'event-2',inputId:'input',status:'running',...extra});

describe('Studio turn timeline',()=>{
  it('separates two turns for the same event and associates tools without event IDs',()=>{
    const groups=groupTraces([
      trace('input','first',{eventId:'event-2'}),
      trace('input','feedback',{eventId:'event-2'}),
      trace('tool','first',{name:'first-only'}),
      trace('tool','feedback',{name:'feedback-only'}),
    ],[turn('first',{queuedAt:1}),turn('feedback',{queuedAt:2}),turn('queued',{queuedAt:3,status:'queued'})]);
    expect(groups.map(g=>g.id)).toEqual(['first','feedback','queued']);
    expect(groups[0].traces.filter(t=>t.type==='tool').map(t=>t.name)).toEqual(['first-only']);
    expect(groups[1].traces.filter(t=>t.type==='tool').map(t=>t.name)).toEqual(['feedback-only']);
    expect(turnStatus(groups[2])).toBe('queued');
  });

  it('shows a merged input inside the turn it joined',()=>{
    const primary=turn('first',{queuedAt:1,inputIds:['input','input-2'],mergedTurnIds:['second']});
    const merged=turn('second',{queuedAt:2,eventId:'event-3',inputId:'input-2',status:'merged',mergedInto:'first'});
    const groups=groupTraces([trace('input','first',{eventId:'event-2'})],[primary,merged]);
    expect(groups.map(g=>g.id)).toEqual(['first']);
    expect(handlingTurn(merged,[primary,merged])?.id).toBe('first');
    expect(handlingTurn(primary,[primary,merged])?.id).toBe('first');
  });

  it('does not mistake terminal runtime records after a result for another turn',()=>{
    const groups=groupTraces([
      trace('runtime','one',{runtime:{source:'hermes.runtime',status:'running'}}),
      trace('result','one',{completion:{summary:'done',outcome:'completed'}}),
      trace('runtime','one',{runtime:{source:'hermes.runtime',status:'completed'}}),
    ]);
    expect(groups).toHaveLength(1);
    expect(turnStatus(groups[0])).toBe('completed');
    expect(turnStatus({...groups[0],turn:turn('one',{status:'timeout'})})).toBe('timeout');
  });

  it('renders a progress overview with folded operations and one final answer',()=>{
    const traces=[trace('input','one',{input:{content:'hello'}}),
      trace('result','one',{completion:{summary:'FINAL ANSWER',finalResponse:'FINAL ANSWER',outcome:'completed'}}),
      trace('runtime','one',{runtime:{source:'hermes.runtime',status:'completed'}})];
    const detail={job:{status:'running'},state:null,traces,modelTurns:{one:{source:'hermes.trajectory',turnId:'one',apiCalls:2,rounds:[
      {index:1,reply:'',tools:[{name:'lookup',arguments:{id:'mail'},response:{ok:true,data:[]}}]},
      {index:2,reply:'FINAL ANSWER',tools:[]},
    ]}}} as unknown as Detail;
    const html=renderToStaticMarkup(React.createElement(AgentTraces,{detail,started:true}));
    expect(html).toContain('第 1 次处理');expect(html).toContain('1 项进展');
    expect(html).toContain('调用参数');expect(html).toContain('工具返回结果');
    expect(html).toContain('&quot;data&quot;: []');
    // Raw diagnostics retain the original answer, but the visible final card is unique.
    expect(html.match(/data-activity-kind="final"/g)).toHaveLength(1);
    expect(html).toContain('<details class="activity-json"><summary>');
    expect(html).not.toContain('<details class="activity-json" open');
    expect(html).not.toContain('class="trace runtime"');
    expect(html).toContain('<details class="activity-step-details"><summary>');
    expect(html).not.toContain('<details class="activity-step-details" open');
    expect(html.indexOf('activity-step-details')).toBeLessThan(html.indexOf('模型交互 1'));
    expect(html.indexOf('已完成')).toBeLessThan(html.indexOf('处理结果'));
  });

  it('keeps failed and empty returns visible without inventing model rounds',()=>{
    const detail={job:{status:'running'},state:null,traces:[
      trace('tool','one',{name:'broken',response:{ok:false,error:'not found'}}),
      trace('tool','one',{name:'empty',response:{ok:true,data:[]}}),
      trace('result','one',{completion:{summary:'failed',outcome:'failed'}}),
    ]} as unknown as Detail;
    const html=renderToStaticMarkup(React.createElement(AgentTraces,{detail,started:true}));
    expect(html).toContain('调用失败');expect(html).toContain('not found');
    expect(html).toContain('&quot;data&quot;: []');
    expect(html).not.toContain('模型交互 1');
    expect(html).not.toContain('data-activity-kind="reply"');
  });
});


describe('Live activity projection',()=>{
  it('keeps live tool calls after a partially written model trajectory, without duplicating matching calls',()=>{
    const group=groupTraces([
      trace('tool','one',{name:'n2a_email_messages_list',arguments:{folder:'inbox'},response:{ok:true,data:[]}}),
      trace('tool','one',{name:'n2a_email_messages_get',arguments:{id:'mail'},response:{ok:true,data:{subject:'agenda'}}}),
    ])[0];
    const items=activityItems(group,{source:'hermes.trajectory',turnId:'one',rounds:[{index:1,reply:'先查看邮件。',tools:[{name:'n2a_email_messages_list',arguments:{folder:'inbox'}}]}]});
    expect(items.map(i=>i.kind)).toEqual(['reply','tool','tool']);
    expect(items.filter(i=>i.kind==='tool').map(i=>i.call?.name)).toEqual(['n2a_email_messages_list','n2a_email_messages_get']);
    expect(items[1].call?.response).toEqual({ok:true,data:[]});
  });
  it('matches repeated identical calls by occurrence instead of collapsing separate operations',()=>{
    const call={name:'lookup',arguments:{a:1,b:2}};
    const group=groupTraces([trace('tool','one',{...call,response:{ok:true,data:[1]}}),trace('tool','one',{...call,response:{ok:true,data:[2]}})])[0];
    const items=activityItems(group,{source:'acp.activity',turnId:'one',rounds:[{index:1,reply:'',tools:[{...call,arguments:{b:2,a:1}}]}]});
    expect(items).toHaveLength(2);expect(items[0].call?.response).toEqual({ok:true,data:[1]});expect(items[1].call?.response).toEqual({ok:true,data:[2]});
  });
  it('renders App RPC calls as readable actions while retaining exact raw data',()=>{
    const call={name:'n2a_app_email',arguments:{request:{method:'email.messages.list',params:{folder:'inbox'}}},response:{ok:true,data:{items:[{id:'a'},{id:'b'}]}}};
    expect(toolPresentation(call)).toMatchObject({title:'查看邮件列表',method:'email.messages.list',status:'success',summary:'返回 2 条记录'});
    expect(call.arguments.request.params.folder).toBe('inbox');
    expect(toolPresentation({name:'unknown',response:{ok:false,error:'permission denied'}})).toMatchObject({status:'error',summary:'permission denied'});
    expect(toolPresentation({name:'unknown'}).status).toBe('pending');
  });
});


describe('Tool invocation lifecycle',()=>{
 it('renders a phase at tool start and keeps its spinner until the next phase starts or the turn finishes',()=>{
  const traces=[trace('tool_start','one',{operationId:'op1',name:'n2a_app_email',arguments:{request:{method:'email.messages.list',params:{}}}})];
  const state={turns:[turn('one')],proposals:[]};
  const detail={job:{id:'live',status:'running'},state,traces} as unknown as Detail;
  const render=()=>renderToStaticMarkup(React.createElement(AgentTraces,{detail,started:true}));
  const phases=()=>render().match(/class="activity-row progress-step [^"]+"/g);
  expect(render()).toContain('查阅相关邮件');
  expect(render()).not.toContain('已查阅相关邮件');
  expect(render()).toContain('activity-spinner');
  expect(phases()).toEqual(['class="activity-row progress-step pending"']);
  traces.push(trace('tool','one',{operationId:'op1',response:{ok:true,data:[]}}));
  expect(phases()).toEqual(['class="activity-row progress-step pending"']);
  traces.push(trace('tool_start','one',{operationId:'op2',name:'n2a_app_calendar',arguments:{request:{method:'calendar.events.list',params:{}}}}));
  expect(phases()).toEqual(['class="activity-row progress-step success"','class="activity-row progress-step pending"']);
  traces.push(trace('tool','one',{operationId:'op2',response:{ok:true,data:[]}}));
  expect(phases()).toEqual(['class="activity-row progress-step success"','class="activity-row progress-step pending"']);
  state.turns[0].status='finished';
  expect(phases()).toEqual(['class="activity-row progress-step success"','class="activity-row progress-step success"']);
  expect(render()).not.toContain('activity-spinner');
 });

 it('keeps one stable item from tool start to response',()=>{
  const group=groupTraces([trace('tool_start','one',{operationId:'op1',name:'lookup',arguments:{id:'x'}})])[0];
  const pending=activityItems(group,undefined);expect(pending).toHaveLength(1);expect(pending[0].call?.response).toBeUndefined();
  group.traces.push(trace('tool','one',{operationId:'op1',name:'lookup',arguments:{id:'x'},response:{ok:true,data:[]}}));
  const completed=activityItems(group,undefined);expect(completed).toHaveLength(1);expect(completed[0].id).toBe(pending[0].id);expect(completed[0].call?.response).toEqual({ok:true,data:[]});
 });
});


describe('reconciled progress rendering',()=>{
 const args={key:'review',domain:'work',title:'评审材料',conclusion:'待确认',basis:'来源',next:'等回复',validUntil:'2026-10-31T12:00:00+08:00',expectedVersion:0,sources:[{kind:'notification',id:'n1'}]};
 const attempt=(id:string,tid:string,ok:boolean)=>trace('tool',tid,{operationId:id,name:'n2a_agent_briefings_upsert',arguments:args,response:ok?{ok:true,data:{key:'review',version:1}}:{ok:false,error:'Unknown briefing source: message-original'}});
 it('shows the successful current outcome and retains a failed attempt inside closed operation details',()=>{
  const detail={job:{id:'demo',status:'finished'},state:{turns:[turn('one',{status:'finished',outcome:'completed'})],proposals:[]},traces:[attempt('a','one',false),attempt('b','one',true)]} as unknown as Detail;
  const html=renderToStaticMarkup(React.createElement(AgentTraces,{detail,started:true}));
  expect(html).toContain('class="activity-row progress-step recovered"');expect(html).toContain('已处理');expect(html).toContain('含1次调整');
  expect(html).toContain('Unknown briefing source: message-original');expect(html).toContain('class="activity-row tool error"');
  expect(html).not.toContain('class="activity-row progress-step error"');expect(html).not.toContain('有操作未完成');
  expect(html).toContain('<details class="activity-step-details">');expect(html).not.toContain('<details class="activity-step-details" open');
 });
 it('does not retroactively clear a failed input using success from a separate user turn',()=>{
  const detail={job:{id:'demo',status:'finished'},state:{turns:[turn('one',{status:'finished'}),turn('two',{inputId:'other',status:'finished'})],proposals:[]},traces:[attempt('a','one',false),attempt('b','two',true)]} as unknown as Detail;
  const html=renderToStaticMarkup(React.createElement(AgentTraces,{detail,started:true}));
  expect(html).toContain('class="activity-row progress-step error"');expect(html).not.toContain('class="activity-row progress-step recovered"');
 });
});
