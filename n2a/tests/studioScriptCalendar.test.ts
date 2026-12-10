import {describe,expect,it} from 'vitest';
import {calendarModel,dayKey,dayTitle,itemTags,revisions} from '../studio/scriptCalendarModel';
import type {PhoneState,Scenario,ScriptEventMeta,ScriptState} from '../shared/types';

const at=(local:string)=>Date.parse(local+':00+08:00');
type Ev=Scenario['events'][number];
const wechat=(id:string,time:string,name:string,content:string,mode='notify'):Ev=>({id,at:time+':00+08:00',type:'wechat.receive',mode,data:{wxid:'wxid_'+name,name,content}});
const npc=(id:string,time:string,who:string,instruction:string):Ev=>({id,at:time+':00+08:00',type:'npc.act',mode:'silence',data:{npcId:who,channel:'wechat',instruction}});
const email=(id:string,time:string):Ev=>({id,at:time+':00+08:00',type:'email.receive',mode:'silence',data:{fromName:'赵敏（王总助理）',from:'zhaomin@example.com',subject:'Q4 预算会时间调整',body:'会议提前到\n下午 2 点'}});
const meta=(extra:Partial<ScriptEventMeta>={}):ScriptEventMeta=>({kind:'wechat',source:{},mustKeep:false,notes:'',await:null,origin:'author',reason:null,planId:null,changes:[],...extra});
function script(extra:Partial<ScriptState>&{people?:Record<string,{name:string}>}={}):ScriptState{
  return {version:1,events:[],meta:{},removed:[],awaitTimeoutMs:300000,await:null,planning:null,plans:[],transition:null,nextDynamicId:1,...extra} as ScriptState;
}
function phone(extra:Record<string,unknown>):PhoneState{
  return {receipts:[],contacts:[],index:0,time:at('2026-10-19T09:06'),...extra} as unknown as PhoneState;
}

describe('script event calendar model',()=>{
  it('buckets events into Asia/Shanghai days sorted by time, keeping script order for ties',()=>{
    const state=phone({script:script({events:[wechat('S01','2026-10-19T09:00','王总','开会'),wechat('S02','2026-10-19T09:00','林悦','家长会'),
      wechat('S03','2026-10-19T23:59','王总','晚安'),wechat('S04','2026-10-20T00:00','林悦','早')]})});
    const model=calendarModel(state);
    expect(model.days.map(d=>[d.key,d.label,d.items.map(i=>i.id)])).toEqual([
      ['2026-10-19','10/19 周一',['S01','S02','S03']],['2026-10-20','10/20 周二',['S04']]]);
    expect(dayKey(at('2026-10-20T07:59'))).toBe('2026-10-20');
    expect(dayTitle(at('2026-10-25T12:00'))).toBe('10/25 周日');
  });

  it('places the now line, greys delivered and past events and highlights the next delivery',()=>{
    const state=phone({index:2,time:at('2026-10-19T09:06'),receipts:[{eventId:'S01'},{eventId:'S02'}],script:script({
      events:[wechat('S01','2026-10-19T08:55','王总','a'),wechat('S02','2026-10-19T09:00','王总','b'),wechat('S03','2026-10-19T18:30','林悦','c'),wechat('S04','2026-10-20T07:30','林悦','d')]})});
    const model=calendarModel(state);
    const [today,tomorrow]=model.days;
    expect(today.nowAt).toBe(2);
    expect(tomorrow.nowAt).toBeNull();
    expect(today.items.map(i=>[i.id,i.status,i.dim,i.next])).toEqual([['S01','delivered',true,false],['S02','delivered',true,false],['S03','pending',false,true]]);
    expect(model.nextKey).toBe('script:S03');
    expect(tomorrow.items[0].next).toBe(false);
  });

  it('adds an empty column for the current day and keeps a pending event at exactly now after the line',()=>{
    const later=calendarModel(phone({time:at('2026-10-21T10:00'),script:script({events:[wechat('S01','2026-10-19T09:00','王总','a')]})}));
    expect(later.days.map(d=>[d.key,d.items.length,d.nowAt])).toEqual([['2026-10-19',1,null],['2026-10-21',0,0]]);
    // Overdue but undelivered (realtime clock): still the next delivery, so not greyed.
    expect(later.days[0].items[0]).toMatchObject({next:true,dim:false});
    const exact=calendarModel(phone({time:at('2026-10-19T09:00'),script:script({events:[wechat('S01','2026-10-19T09:00','王总','a')]})}));
    expect(exact.days[0].nowAt).toBe(0);
  });

  it('marks EventScheduleAgent additions, modifications and removals from the plan history',()=>{
    const plans=[{id:'P1',status:'applied',trigger:'step',summary:'王总把会提前，林悦追问',rounds:2,failure:null,ops:[{op:'add',id:'D01',reason:'林悦追问'},{op:'update',id:'S04',reason:'会提前'},{op:'remove',id:'S05',reason:'不再需要'}]}];
    const state=phone({script:script({plans:plans as ScriptState['plans'],
      events:[npc('D01','2026-10-19T12:00','wife','追问家长会'),email('S04','2026-10-20T07:30')],
      meta:{D01:meta({kind:'npc',origin:'event_schedule_agent',reason:'林悦追问',planId:'P1',source:{kind:'npc',who:'wife',instruction:'追问家长会',send:false}}),
        S04:meta({kind:'email',source:{time:'2026-10-20T07:30',kind:'email',subject:'Q4 预算会时间调整',body:'会议提前到下午 2 点'},
          changes:[{planId:'P1',reason:'会提前',before:{time:'2026-10-20T08:00',kind:'email',subject:'Q4 预算会',body:'会议照常'}}]})},
      removed:[{event:wechat('S05','2026-10-19T20:00','王总','别忘了'),meta:meta({source:{kind:'wechat',from:'wang',body:'别忘了'}}),planId:'P1',reason:'不再需要'}],
      people:{wife:{name:'林悦'},wang:{name:'王总'}}})});
    const items=calendarModel(state).days.flatMap(d=>d.items);
    const byId=Object.fromEntries(items.map(i=>[i.id,i]));
    expect(byId.D01).toMatchObject({kind:'npc',who:'林悦',summary:'追问家长会',changes:['added'],npcOnly:true,silent:true,added:{planId:'P1',reason:'林悦追问',planSummary:'王总把会提前，林悦追问'}});
    expect(itemTags(byId.D01).map(t=>t.label)).toEqual(['新增','静默','仅告知 NPC']);
    expect(byId.S04).toMatchObject({kind:'email',who:'赵敏（王总助理）',summary:'Q4 预算会时间调整 · 会议提前到 下午 2 点',changes:['modified'],silent:true});
    expect(byId.S04.revisions).toEqual([{planId:'P1',reason:'会提前',planSummary:'王总把会提前，林悦追问',
      before:{time:'2026-10-20T08:00',kind:'email',subject:'Q4 预算会',body:'会议照常'},after:{time:'2026-10-20T07:30',kind:'email',subject:'Q4 预算会时间调整',body:'会议提前到下午 2 点'},
      fields:['time','subject','body']}]);
    expect(byId.S05).toMatchObject({key:'removed:S05',status:'removed',dim:true,next:false,changes:['removed'],removed:{planId:'P1',reason:'不再需要'}});
  });

  it('chains several revisions: each after is the next before, the last is the current source',()=>{
    const m=meta({source:{time:'C'},changes:[{planId:'P1',reason:'r1',before:{time:'A'}},{planId:'P2',reason:'r2',before:{time:'B'}}]});
    expect(revisions(script(),m).map(r=>[r.before.time,r.after.time,r.fields])).toEqual([['A','B',['time']],['B','C',['time']]]);
  });

  it('falls back to names learned from WeChat events when the snapshot has no script.people',()=>{
    const state=phone({script:script({events:[wechat('S01','2026-10-19T09:00','王总','a'),npc('S02','2026-10-19T10:00','wang','催一下'),npc('S03','2026-10-19T11:00','lihang','回复进度')],
      meta:{S01:meta({source:{kind:'wechat',from:'wang',body:'a'}}),S02:meta({kind:'npc'}),S03:meta({kind:'npc'})}})});
    expect(calendarModel(state).days[0].items.map(i=>i.who)).toEqual(['王总','王总','lihang']);
  });

  it('shows 小艺 follow-ups and legacy NPC replies as non-script items that can be the next delivery',()=>{
    const state=phone({time:at('2026-10-19T09:06'),contacts:[{name:'老张',wxid:'wxid_zhang'}],
      followups:[{id:'f1',dueAt:at('2026-10-19T17:30'),reason:'提醒陈明交需求文档意见',status:'scheduled'},{id:'f0',dueAt:at('2026-10-19T09:05'),reason:'已经提醒过',status:'delivered'},{id:'fx',dueAt:at('2026-10-19T19:00'),reason:'取消了',status:'cancelled'}],
      npcs:{requests:[{id:'r1',wxid:'wxid_zhang',text:'周末有空吗',status:'pending',dueAt:at('2026-10-19T09:09')}]},
      script:script({events:[wechat('S03','2026-10-19T18:30','林悦','家长会')]})});
    const model=calendarModel(state);
    const items=model.days[0].items;
    expect(items.map(i=>[i.id,i.source,i.status,i.next,i.dim])).toEqual([
      ['f0','followup','delivered',false,true],['r1','npcReply','pending',true,false],['f1','followup','pending',false,false],
      ['S03','script','pending',false,false],['fx','followup','cancelled',false,true]]);
    expect(items[1]).toMatchObject({who:'老张',summary:'周末有空吗',kind:'npcReply'});
    expect(itemTags(items[2]).map(t=>t.label)).toEqual(['非剧本']);
    expect(model.days[0].nowAt).toBe(1);
  });

  it('only the first undelivered live script event can be next; later script events never jump ahead',()=>{
    const state=phone({index:0,time:at('2026-10-19T09:30'),script:script({events:[wechat('S01','2026-10-19T09:00','王总','a'),wechat('S02','2026-10-19T09:20','王总','b')]})});
    const items=calendarModel(state).days[0].items;
    expect(items.map(i=>[i.id,i.next,i.dim])).toEqual([['S01',true,false],['S02',false,true]]);
  });

  it('previews the authored scenario before launch without a time line',()=>{
    const model=calendarModel(undefined,{version:2,id:'x',title:'x',events:[wechat('S01','2026-10-19T09:00','王总','a')]});
    expect(model.days.map(d=>[d.key,d.nowAt,d.items[0].next])).toEqual([['2026-10-19',null,true]]);
  });
});
