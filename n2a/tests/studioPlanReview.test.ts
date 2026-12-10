import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,expect,it} from 'vitest';
import {changeLine,changeTime,excerpt,planReview,reviewedPlan,transitionParts,transitionText} from '../studio/dynamicScript';
import {PhoneTransition,ScriptPanel} from '../studio/ScriptPanel';
import type {FinishedPlan,PhoneState,PlanChange,SceneTransition,ScriptState} from '../shared/types';

const at=(local:string)=>Date.parse(local+':00+08:00');
const NOW=at('2026-10-19T09:00');
const change=(extra:Partial<PlanChange>):PlanChange=>({op:'add',id:'D01',kind:'wechat',who:'李航',reason:'r',before:null,after:null,...extra});
const plan=(extra:Partial<FinishedPlan>={}):FinishedPlan=>({id:'P1',status:'applied',trigger:'step',summary:'李航回进度，林悦提早说家长会',rounds:1,failure:null,simAt:NOW,ops:[],changes:[],...extra});
const CHANGES:PlanChange[]=[
  change({op:'add',after:{time:'2026-10-19T13:50',kind:'wechat',from:'lihang',body:'预算表数据我两点前更新好，先发你已有的部分'}}),
  change({op:'update',id:'S04',kind:'email',who:'赵敏（王总助理）',before:{time:'2026-10-20T07:30',kind:'email',subject:'会议改到 15:00',body:'王总的会改到下午三点'},
    after:{time:'2026-10-20T07:10',kind:'email',subject:'会议改到 14:30',body:'王总的会改到下午两点半'}}),
  change({op:'remove',id:'S05',kind:'checkin',who:null,before:{time:'2026-10-20T07:45',kind:'checkin',text:'早上看看今天有什么要提醒陈明的'}}),
];
function script(extra:Partial<ScriptState>={}):ScriptState{
  return {version:1,events:[],meta:{},removed:[],awaitTimeoutMs:300000,await:null,planning:null,plans:[],transition:null,nextDynamicId:1,...extra};
}
const review=(extra:Partial<SceneTransition>={}):SceneTransition=>({kind:'review',planId:'P1',planStatus:'applied',changeCount:3,eventId:null,fromSimAt:NOW,toSimAt:NOW,startedAt:1,durationMs:6000,...extra});

describe('plan change lines',()=>{
  it('formats additions, field diffs and removals with times relative to the plan day',()=>{
    expect(CHANGES.map(c=>changeLine(c,NOW))).toEqual([
      '新增：13:50 李航 微信「预算表数据我两点前更新好，先发你已有…」',
      '改：赵敏（王总助理）的邮件（明天 07:30） · 时间 明天 07:30→明天 07:10 · 主题「会议改到 14:30」 · 内容「王总的会改到下午两点半」',
      '删除：明天 07:45 小艺检查「早上看看今天有什么要提醒陈明的」',
    ]);
  });
  it('dates times without a reference and beyond 后天, and quotes one short line',()=>{
    expect(changeTime('2026-10-22T09:05',NOW)).toBe('10月22日 09:05');
    expect(changeTime('2026-10-19T18:00')).toBe('10月19日 18:00');
    expect(excerpt('第一行\n  第二行')).toBe('第一行 第二行');
    expect(excerpt('一二三四五',3)).toBe('一二三…');
  });
  it('names notification apps, NPC actions and silence changes',()=>{
    expect(changeLine(change({kind:'notification',who:'alipay',after:{time:'2026-10-19T12:00',kind:'notification',title:'红包',body:'满 30 减 8'}}),NOW))
      .toBe('新增：12:00 支付宝 通知「满 30 减 8」');
    expect(changeLine(change({op:'update',kind:'npc',who:'林悦',before:{time:'2026-10-20T17:00',kind:'npc',instruction:'问家长会'},
      after:{time:'2026-10-20T17:00',kind:'npc',instruction:'问家长会',silent:true}}),NOW)).toBe('改：林悦的行动（明天 17:00） · 静默 是');
  });
});

describe('plan review card',()=>{
  it('shows the summary and the change lines, or 剧情无需调整, or 按原剧本继续 with the reason',()=>{
    const changed=planReview(plan({changes:CHANGES}));
    expect([changed.tone,changed.title,changed.note,changed.lines.length]).toEqual(['changed','剧情已调整','李航回进度，林悦提早说家长会',3]);
    expect(planReview(plan({summary:'离线模式：未修改剧本'}))).toEqual({tone:'none',title:'剧情无需调整',note:'离线模式：未修改剧本',lines:[]});
    expect(planReview(plan({status:'failed',summary:null,failure:{code:'timeout',message:''}})))
      .toEqual({tone:'failed',title:'按原剧本继续',note:'剧情规划超时（90 秒），按原剧本继续',lines:[]});
  });
  it('falls back to ops for plans recorded before change lists existed',()=>{
    const old=plan({changes:undefined,ops:[{op:'add',id:'D01',reason:'李航回进度'},{op:'remove',id:'S05',reason:'多余'}]});
    expect(planReview(old).lines).toEqual(['新增：D01 · 李航回进度','删除：S05 · 多余']);
  });
  it('labels the review transition in the sidebar and for screen readers',()=>{
    expect(transitionText(review())).toBe('剧情已调整 · 3 处');
    expect(transitionText(review({changeCount:0}))).toBe('剧情无需调整');
    expect(transitionText(review({planStatus:'failed',changeCount:0}))).toBe('按原剧本继续');
    expect(transitionParts(review()).gap).toBe('剧情已调整 · 3 处');
  });
});

describe('phone overlay and history',()=>{
  const state=(transition:SceneTransition|null,plans:FinishedPlan[])=>({script:script({transition,plans})}) as unknown as PhoneState;
  it('renders the review card on the phone for the transition plan only',()=>{
    const s=state(review(),[plan({changes:CHANGES})]);
    expect(reviewedPlan(s,review())?.id).toBe('P1');
    const html=renderToStaticMarkup(React.createElement(PhoneTransition,{state:s}));
    expect(html).toContain('phone-transition is-review is-changed');
    expect(html).toContain('剧情已调整');
    expect(html).toContain('新增：13:50 李航 微信');
    expect(html).toContain('animation-duration:6000ms');
    expect(reviewedPlan(s,review({planId:'other'}))).toBeNull();
  });
  it('caps the phone list and says how many more changed',()=>{
    const many=Array.from({length:8},(_,i)=>change({id:`D0${i}`,after:{time:'2026-10-19T12:00',kind:'wechat',body:`第 ${i} 条`}}));
    const html=renderToStaticMarkup(React.createElement(PhoneTransition,{state:state(review({changeCount:8}),[plan({changes:many})])}));
    expect(html.match(/<li>/g)?.length).toBe(6);
    expect(html).toContain('还有 2 处改动');
  });
  it('keeps a jump or planning cover unchanged',()=>{
    const html=renderToStaticMarkup(React.createElement(PhoneTransition,{state:state({kind:'planning',eventId:null,fromSimAt:NOW,toSimAt:NOW,startedAt:1,durationMs:null},[])}));
    expect(html).toContain('is-planning'); expect(html).toContain('正在安排剧情…');
  });
  it('lists every finished plan newest first in the script panel',()=>{
    const s=script({plans:[plan({changes:CHANGES}),plan({id:'P2',status:'failed',summary:null,failure:{code:'model',message:'HTTP 500'},simAt:at('2026-10-19T18:30')})]});
    const html=renderToStaticMarkup(React.createElement(ScriptPanel,{script:s,disabled:false,manual:true,onCall:()=>{}}));
    expect(html).toContain('剧情调整记录（2）');
    expect(html.indexOf('按原剧本继续')).toBeLessThan(html.indexOf('新增：13:50 李航'));
    expect(html).toContain('10月19日 18:30 规划');
    expect(html).toContain('剧情规划模型出错，按原剧本继续：HTTP 500');
  });
});
