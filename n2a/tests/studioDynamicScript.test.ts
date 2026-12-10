import {describe,expect,it} from 'vitest';
import {activeTransition,awaitRemainingMs,dayLabel,formatCountdown,gapLabel,manualDemo,ownerWaitOf,ownerWaitText,pendingStep,planFailureText,planningView,runningText,timelineRows,transitionParts,transitionText} from '../studio/dynamicScript';
import {eventTimeline} from '../studio/eventTimeline';
import type {OwnerWait,PhoneState,Scenario,ScriptEventMeta,ScriptState} from '../shared/types';

const at=(local:string)=>Date.parse(local+':00+08:00');
const event=(id:string,time:string)=>({id,at:time+':00+08:00',type:'wechat.receive',mode:'notify',data:{content:id}});
const meta=(extra:Partial<ScriptEventMeta>={}):ScriptEventMeta=>({kind:'wechat',source:{},mustKeep:false,notes:'',await:null,origin:'author',reason:null,planId:null,changes:[],...extra});
function script(extra:Partial<ScriptState>={}):ScriptState{
  return {version:1,events:[],meta:{},removed:[],awaitTimeoutMs:300000,await:null,planning:null,plans:[],transition:null,nextDynamicId:1,...extra};
}

describe('dynamic script timeline',()=>{
  it('merges live and removed events by time with author, dynamic, changed and decision marks',()=>{
    const state={receipts:[],inbox:[],notifications:[],script:script({
      events:[event('S01_invite','2026-10-19T09:00'),event('D01','2026-10-19T12:00'),event('S03_school','2026-10-20T08:00')],
      meta:{S01_invite:meta({mustKeep:true,await:{question:'陈明怎么答复王总',resolvedWhen:[{owner_replied:'wang'}]}}),
        D01:meta({origin:'event_schedule_agent',reason:'王总没等到回复，主动追问',planId:'P1'}),
        S03_school:meta({changes:[{planId:'P1',reason:'先改到早上',before:{}},{planId:'P2',reason:'家长会提前',before:{time:'2026-10-20T19:00'}}]})},
      removed:[{event:event('S02_lunch','2026-10-19T12:00'),meta:meta(),planId:'P1',reason:'午饭邀约与会议冲突'}]})} as unknown as PhoneState;
    const rows=timelineRows(null,state);
    expect(rows.map(r=>r.event.id)).toEqual(['S01_invite','D01','S02_lunch','S03_school']);
    expect(rows[0].mark).toEqual({question:'陈明怎么答复王总',mustKeep:true});
    expect(rows[1].mark).toEqual({dynamic:'王总没等到回复，主动追问'});
    expect(rows[2].mark).toEqual({removed:'午饭邀约与会议冲突'});
    expect(rows[3].mark).toEqual({changed:'家长会提前'});
  });

  it('drops decision marks while stepping manually on the demo clock, keeps them for 连续运行 and the realtime clock',()=>{
    const base={receipts:[],inbox:[],notifications:[],script:script({events:[event('S02','2026-10-19T09:00')],
      meta:{S02:meta({await:{question:'陈明怎么答复王总',resolvedWhen:[{owner_replied:'wang'}]}})}})};
    const manual={...base,auto:false,clock:{mode:'demo'}} as unknown as PhoneState;
    expect(manualDemo(manual)).toBe(true);
    expect(timelineRows(null,manual)[0].mark).toEqual({});
    for(const other of [{...base,auto:true,clock:{mode:'demo'}},{...base,auto:false,clock:{mode:'realtime',wallAt:0}}] as unknown as PhoneState[]){
      expect(manualDemo(other)).toBe(false);
      expect(timelineRows(null,other)[0].mark).toEqual({question:'陈明怎么答复王总'});
    }
  });

  it('leaves ordinary scenario tasks unchanged',()=>{
    const scenario={events:[{id:'a',at:'2026-08-10T08:30:00+08:00',type:'x',data:{}}]} as unknown as Scenario;
    const state={receipts:[],inbox:[],notifications:[]} as unknown as PhoneState;
    expect(timelineRows(scenario,state)).toEqual(eventTimeline(scenario,state).map(event=>({event})));
    expect(timelineRows(scenario,state)[0].mark).toBeUndefined();
  });
});

describe('decision countdown',()=>{
  const open=(extra:Partial<ScriptState>={})=>script({serverNow:1_000_000,await:{eventId:'S01',question:'q',resolvedWhen:[],openedAt:900_000,openedSimAt:0,status:'open',resolution:null},...extra});
  it('uses openedAt + awaitTimeoutMs − serverNow, then subtracts local real time since the poll',()=>{
    expect(awaitRemainingMs(open(),50,50)).toBe(200_000);
    expect(awaitRemainingMs(open(),50,3_050)).toBe(197_000);
    expect(awaitRemainingMs(open({awaitTimeoutMs:60_000}),50,50)).toBe(0);
    expect(awaitRemainingMs(open(),50,10)).toBe(200_000);
    expect(awaitRemainingMs(script({serverNow:1}),0,0)).toBe(0);
  });
  it('formats minutes and seconds',()=>{
    expect(formatCountdown(200_000)).toBe('3:20');
    expect(formatCountdown(59_001)).toBe('1:00');
    expect(formatCountdown(0)).toBe('0:00');
  });
});

describe('scene transition',()=>{
  it('describes the time gap',()=>{
    expect(gapLabel(30*60000)).toBe('30 分钟后');
    expect(gapLabel(12*3600000)).toBe('12 小时后');
    expect(gapLabel(26*3600000)).toBe('1 天 2 小时后');
    expect(gapLabel(24*3600000)).toBe('1 天后');
    expect(gapLabel(90*60000)).toBe('1 小时 30 分钟后');
  });
  it('labels days relative to the source time in Asia/Shanghai',()=>{
    const from=at('2026-10-19T23:30');
    expect(dayLabel(from,at('2026-10-19T23:50'))).toBe('今天');
    expect(dayLabel(from,at('2026-10-20T00:10'))).toBe('明天');
    expect(dayLabel(from,at('2026-10-21T08:00'))).toBe('后天');
    expect(dayLabel(from,at('2026-10-23T08:00'))).toBe('周五 10-23');
  });
  it('renders the overlay text',()=>{
    expect(transitionText({eventId:'S05',fromSimAt:at('2026-10-19T09:00'),toSimAt:at('2026-10-19T21:00'),startedAt:0})).toBe('⏩ 12 小时后 · 今天 21:00');
    expect(transitionText({eventId:'S06',fromSimAt:at('2026-10-19T21:00'),toSimAt:at('2026-10-20T07:30'),startedAt:0})).toBe('⏩ 10 小时 30 分钟后 · 明天 07:30');
  });
});

describe('phone transition overlay',()=>{
  it('shows the gap big and the delivered day, time and weekday',()=>{
    // 2026-11-19 demo: a follow-up at 13:00 was delivered while the side line announced the 18:30 event.
    expect(transitionParts({eventId:null,kind:'source',fromSimAt:at('2026-10-19T09:06'),toSimAt:at('2026-10-19T13:00'),startedAt:0,durationMs:5000}))
      .toEqual({gap:'⏩ 3 小时 54 分钟后',when:'今天 13:00 · 周一'});
    expect(transitionParts({eventId:'S05',fromSimAt:at('2026-10-19T21:00'),toSimAt:at('2026-10-20T07:30'),startedAt:0}))
      .toEqual({gap:'⏩ 10 小时 30 分钟后',when:'明天 07:30 · 周二'});
    expect(transitionParts({eventId:'S09',fromSimAt:at('2026-10-19T09:00'),toSimAt:at('2026-10-23T08:00'),startedAt:0}).when).toBe('周五 10-23 08:00');
  });
  it('reads the transition and owner wait from script or demo clock state only',()=>{
    const transition={eventId:'S03',fromSimAt:0,toSimAt:1,startedAt:0};
    const wait:OwnerWait={kind:'event',eventId:'S03',fromSimAt:0,toSimAt:1,since:0,limitMs:300000,proposalIds:['p1','p2'],npc:false,proceeded:null};
    expect(activeTransition({script:script({transition})} as unknown as PhoneState)).toBe(transition);
    expect(activeTransition({clock:{mode:'demo',transition}} as unknown as PhoneState)).toBe(transition);
    expect(activeTransition({clock:{mode:'realtime',wallAt:0}} as unknown as PhoneState)).toBeNull();
    expect(activeTransition(null)).toBeNull();
    expect(ownerWaitOf({script:script({ownerWait:wait})} as unknown as PhoneState)).toBe(wait);
    expect(ownerWaitOf({clock:{mode:'demo',ownerWait:wait}} as unknown as PhoneState)).toBe(wait);
    expect(ownerWaitText(wait,'陈明')).toBe('等待陈明处理 2 条建议');
    expect(ownerWaitText({...wait,proposalIds:[],npc:true},'陈明')).toBe('等待联系人回复');
  });  it('covers a manual step that plans first with 正在安排剧情… at the current time',()=>{
    const cover={eventId:null,kind:'planning' as const,fromSimAt:at('2026-10-19T09:00'),toSimAt:at('2026-10-19T09:00'),startedAt:0,durationMs:null};
    expect(transitionParts(cover)).toEqual({gap:'正在安排剧情…',when:'现在 今天 09:00 · 周一'});
    expect(transitionText(cover)).toBe('正在安排剧情… · 09:00');
  });
  it('reads a pending manual step from script or demo clock state only',()=>{
    const step={id:'step-1',requestedAt:0,fromSimAt:0,planId:null};
    expect(pendingStep({script:script({step})} as unknown as PhoneState)).toBe(step);
    expect(pendingStep({clock:{mode:'demo',step}} as unknown as PhoneState)).toBe(step);
    expect(pendingStep({clock:{mode:'realtime',wallAt:0}} as unknown as PhoneState)).toBeNull();
    expect(pendingStep({script:script({})} as unknown as PhoneState)).toBeNull();
  });
});

describe('planning status',()=>{
  it('maps failure codes to the contract text and appends the backend reason',()=>{
    expect(planFailureText({code:'timeout',message:''})).toBe('剧情规划超时（90 秒），按原剧本继续');
    expect(planFailureText({code:'rounds',message:'8 轮'})).toBe('剧情规划超过 8 轮仍未完成，按原剧本继续：8 轮');
    expect(planFailureText({code:'model',message:'HTTP 402'})).toBe('剧情规划模型出错，按原剧本继续：HTTP 402');
    expect(planFailureText({code:'validation',message:'D01 早于当前时间'})).toBe('剧情规划结果未通过检查，按原剧本继续：D01 早于当前时间');
  });
  it('prefers the active plan, otherwise the latest finished one',()=>{
    const plan=(id:string,status:'waiting_quiet'|'running'|'applied'|'failed')=>({id,status,trigger:'S01',summary:null,rounds:0,failure:null});
    expect(planningView(script({planning:plan('P2','running'),plans:[plan('P1','applied')]}))?.id).toBe('P2');
    expect(planningView(script({plans:[plan('P1','failed'),plan('P2','applied')]}))?.id).toBe('P2');
    expect(planningView(script())).toBeUndefined();
  });
  it('says an unclaimed external plan is waiting for the host worker',()=>{
    const plan={id:'P1',status:'running' as const,trigger:'S01',summary:null,rounds:0,failure:null};
    expect(runningText(plan)).toBe('剧情规划中…');
    expect(runningText({...plan,executor:'external',claimedAt:null})).toContain('等待外部规划进程领取');
    expect(runningText({...plan,executor:'external',claimedAt:1})).toBe('剧情规划中…');
  });
});
