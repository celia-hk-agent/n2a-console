import {describe,expect,it} from 'vitest';
import {stepPresentation,summarizeActivity,type ActivityStep} from '../studio/activitySummary';
import {toolPresentation,toolRequest,type ActivityItem} from '../studio/activityModel';

const tool=(id:string,method:string,response:unknown={ok:true,data:[]},params:Record<string,unknown>={}):ActivityItem=>({
  id,kind:'tool',call:{name:'n2a_app_email',arguments:{request:{method,params}},response},
});
const step=(items:ActivityItem[],mode?:string)=>summarizeActivity(items,mode)[0] as ActivityStep;

describe('User-facing Agent progress',()=>{
  it('groups consecutive reads across model rounds without losing the original operations',()=>{
    const items=[tool('first','email.messages.list'),{...tool('second','email.messages.get'),round:2},tool('third','calendar.events.list')];
    const blocks=summarizeActivity(items) as ActivityStep[];
    expect(blocks).toHaveLength(2);
    expect(blocks[0].items).toEqual(items.slice(0,2));
    expect(stepPresentation(blocks[0],null,true).title).toBe('查阅相关邮件');
    expect(stepPresentation(blocks[1],null,true).title).toBe('核对日程安排');
  });

  it('keeps public explanations and final replies in their recorded order',()=>{
    const explanation:ActivityItem={id:'note',kind:'reply',text:'我再核对一下日期。'};
    const final:ActivityItem={id:'final',kind:'final',text:'已经整理好了。'};
    const blocks=summarizeActivity([tool('one','email.messages.list'),explanation,tool('two','calendar.events.list'),final]);
    expect(blocks.map(b=>b.kind)).toEqual(['step','reply','step','final']);
    expect(blocks[1]).toBe(explanation);expect(blocks[3]).toBe(final);
  });

  it('updates one stable progress step when a live call finishes and another call arrives',()=>{
    const pending=tool('one','email.messages.list');delete pending.call!.response;
    const before=step([pending]);
    expect(stepPresentation(before,null,true)).toMatchObject({title:'查阅相关邮件',status:'pending'});
    const after=step([{...pending,call:{...pending.call!,response:{ok:true,data:[]}}},tool('two','email.messages.get')]);
    expect(after.id).toBe(before.id);expect(after.items).toHaveLength(2);
    expect(stepPresentation(after,null,true).status).toBe('success');
  });

  it('keeps the current phase running across results and marks it complete only after advancing or ending',()=>{
    const pending=tool('one','email.messages.list');delete pending.call!.response;
    const before=step([pending]);
    expect(stepPresentation(before,null,true,true)).toMatchObject({title:'查阅相关邮件',status:'pending'});
    pending.call!.response={ok:true,data:[]};
    const returned=step([pending]);
    expect(stepPresentation(returned,null,true,true)).toMatchObject({title:'查阅相关邮件',status:'pending'});
    const nextCall=tool('two','email.messages.get');delete nextCall.call!.response;
    const continuing=step([pending,nextCall]);
    expect(continuing.id).toBe(before.id);
    expect(stepPresentation(continuing,null,true,true).status).toBe('pending');
    nextCall.call!.response={ok:true,data:{}};
    const finished=step([pending,nextCall]);
    expect(stepPresentation(finished,null,true,true).status).toBe('pending');
    expect(stepPresentation(finished,null,true,false).status).toBe('success');
    expect(stepPresentation(finished,null,false,true).status).toBe('success');
  });

  it('does not hide an unfinished parallel operation or failed result when the next phase starts',()=>{
    const pending=tool('one','email.messages.list');delete pending.call!.response;
    expect(stepPresentation(step([pending]),null,true,false).status).toBe('pending');
    expect(stepPresentation(step([pending]),null,false,false).status).toBe('missing');
    const failed=step([tool('two','email.messages.get',{ok:false,error:'unavailable'})]);
    expect(stepPresentation(failed,null,true,true)).toMatchObject({status:'error',description:'这一步有操作未能完成，可展开查看原因。'});
    expect(stepPresentation(failed,null,false,false).status).toBe('error');
  });

  it('shows errors and incomplete evidence instead of claiming completion',()=>{
    const failed=step([tool('one','email.messages.list'),tool('two','email.messages.get',{ok:false,error:'HTTP 502'})]);
    expect(stepPresentation(failed,null,true)).toMatchObject({status:'error',title:'查阅相关邮件',description:'这一步有操作未能完成，可展开查看原因。'});
    const missing=tool('missing','email.messages.get');delete missing.call!.response;
    expect(stepPresentation(step([missing]),null,false)).toMatchObject({status:'missing',title:'查阅相关邮件'});
    expect(stepPresentation(step([tool('legacy','email.messages.get',[])]),null,false).status).toBe('recorded');
  });

  it('describes approval-mode writes as preparing a proposal before and after the result',()=>{
    const item=tool('write','email.messages.send',undefined,{to:'person@example.com'});delete item.call!.response;
    const pending=step([item],'approval');
    expect(stepPresentation(pending,null,true).title).toBe('准备待确认方案');
    item.call!.response={ok:true,data:{id:'p',status:'pending',summary:'确认后发送行程',actions:[{method:'email.messages.send'}]}};
    expect(stepPresentation(step([item]),null,true)).toMatchObject({title:'准备方案 · 确认后发送行程',context:'确认后发送行程'});
    expect(stepPresentation(step([item]),null,true).title).not.toContain('已发送');
  });

  it('uses the same action title and distinguishes successful and failed sends by status',()=>{
    expect(stepPresentation(step([tool('send','email.messages.send',{ok:true,data:{id:'mail'}})],'direct'),null,false)).toMatchObject({title:'发送邮件',status:'success'});
    expect(stepPresentation(step([tool('send','email.messages.send',{ok:false,error:'denied'})],'direct'),null,false)).toMatchObject({title:'发送邮件',status:'error'});
  });

  it('does not confuse submitting an unpaid reservation with a paid booking',()=>{
    const result=stepPresentation(step([tool('book','railway12306.orders.book',{ok:true,data:{status:'pending',paymentStatus:'unpaid'}})],'direct'),null,true);
    expect(result.title).toBe('提交预订安排');
  });

  it('does not mistake notification acknowledgement for a proposal in approval mode',()=>{
    const item:ActivityItem={id:'ack',kind:'tool',call:{name:'n2a_notifications_dismiss',arguments:{id:'notice'},response:{ok:true,data:{dismissed:true}}}};
    expect(stepPresentation(step([item],'approval'),null,true).title).toBe('了解任务信息');
  });

  it('distinguishes communication writes from reading those apps',()=>{
    expect(stepPresentation(step([tool('post','wechat.moments.post')],'direct'),null,true).title).toBe('处理微信中的事项');
    expect(stepPresentation(step([tool('delete','contacts.people.delete')],'direct'),null,true).title).toBe('整理联系人');
    expect(stepPresentation(step([tool('request','ctrip.waivers.request')],'direct'),null,true).title).toBe('调整出行安排');
  });

  it('accepts serialized requests and MCP content envelopes while preserving errors',()=>{
    const call={name:'mcp__n2a_service__n2a_app_email',arguments:JSON.stringify({request:{method:'email.messages.list',params:{folder:'inbox'}}}),response:{content:[{type:'text',text:JSON.stringify({ok:true,data:[]})}]}};
    expect(toolRequest(call)).toMatchObject({method:'email.messages.list',params:{folder:'inbox'}});
    expect(toolPresentation(call).status).toBe('success');
    expect(toolPresentation({...call,response:{...call.response,isError:true}}).status).toBe('error');
    expect(toolPresentation({...call,response:{isError:true}}).status).toBe('error');
  });

  it('uses neutral language for unknown operations and does not use IDs as an overview',()=>{
    const item:ActivityItem={id:'unknown',kind:'tool',call:{name:'mcp__server__vendor_execute_v42',arguments:{id:'internal-987'},response:{ok:true}}};
    const view=stepPresentation(step([item]),null,false);
    expect(view).toMatchObject({title:'处理相关事项',context:''});
    expect(view.title).not.toContain('vendor');
  });
});


describe('specific concise progress titles',()=>{
  const native=(method:string,params:Record<string,unknown>,response?:unknown):ActivityItem=>({id:method,kind:'tool',call:{name:'n2a_'+method.replaceAll('.','_'),arguments:params,...(response===undefined?{}:{response})}});
  it('uses Agent-authored subject metadata during execution, before any result exists',()=>{
    const item=native('agent.proposals.submit',{summary:'陈可的晚餐安排',actions:[{method:'wechat.messages.send',params:{wxid:'peer'}}]});
    expect(stepPresentation(step([item]),null,true,true)).toMatchObject({title:'准备方案 · 陈可的晚餐安排',status:'pending'});
    const briefing=native('agent.briefings.upsert',{key:'work',title:'评审材料更新'});
    expect(stepPresentation(step([briefing]),null,true,true).title).toBe('整理简报 · 评审材料更新');
  });
  it('prefers the Agent short action request to its verbose proposal narration',()=>{
    const item=native('agent.proposals.submit',{actionRequest:'回复陈可确认晚餐',summary:'陈可刚刚问了今天晚上是否有空一起吃饭，我想先给出这样一个回复方案'});
    expect(stepPresentation(step([item]),null,true).title).toBe('准备方案 · 回复陈可确认晚餐');
  });
  it('uses an exact recorded proposal for review instead of a fixed generic heading',()=>{
    const item=native('agent.proposals.get',{id:'p1'},{ok:true,data:{id:'p1',summary:'周敏的评审改期方案',actions:[]}});
    expect(stepPresentation(step([item]),null,false).title).toBe('核对方案 · 周敏的评审改期方案');
  });
  it('resolves people and named objects, without displaying raw IDs',()=>{
    const state={contacts:[{wxid:'wxid_0',name:'陈可'}],phoneApps:{feishu:{chats:[{id:'group_12',title:'Atlas项目组'}]}}} as unknown as import('../shared/types').PhoneState;
    expect(stepPresentation(step([native('wechat.messages.list',{wxid:'wxid_0'})]),state,true).title).toBe('查阅微信 · 陈可');
    expect(stepPresentation(step([native('feishu.messages.list',{chatId:'group_12'})]),state,true).title).toBe('查阅飞书 · Atlas项目组');
    const unknown=stepPresentation(step([native('wechat.messages.list',{wxid:'private-internal-987'})]),state,true);
    expect(unknown.title).toBe('查看微信中的相关信息');expect(unknown.title).not.toContain('987');
  });
  it('ties a fallback subject to this turn rather than the newest notification',()=>{
    const state={turns:[{id:'old',eventId:'e1',notificationId:'n1'}],notifications:[{id:'n1',eventId:'e1',title:'评审时间调整'},{id:'n2',eventId:'e2',title:'信用卡账单'}]} as unknown as import('../shared/types').PhoneState;
    const item=native('agent.proposals.list',{});
    expect(stepPresentation(step([item]),state,true,true,{turnId:'old'}).title).toBe('核对方案 · 评审时间调整');
    expect(stepPresentation(step([item]),state,true,true).title).toBe('核对已有方案');
    expect(stepPresentation(step([item]),state,true,true,{eventId:'e2'}).title).toBe('核对方案 · 信用卡账单');
  });
  it('does not expose message bodies or assume the first result in a bulk list is the subject',()=>{
    const item=native('agent.interaction.respond',{kind:'answer',text:'机密正文不应成为标题'});
    expect(stepPresentation(step([item]),null,true).title).toBe('整理回复');
    const list=native('email.messages.list',{}, {ok:true,data:[{id:'one',subject:'无关邮件'},{id:'two',subject:'另一封邮件'}]});
    expect(stepPresentation(step([list]),null,false).title).toBe('查阅相关邮件');
  });
  it('keeps names and subjects while leaving addresses and opaque IDs in disclosure',()=>{
    const item=native('agent.proposals.submit',{summary:'项目组（team@example.com）评审材料确认 wxid_internal_123'});
    const title=stepPresentation(step([item]),null,true).title;
    expect(title).toBe('准备方案 · 项目组评审材料确认');expect(title).not.toContain('@');expect(title).not.toContain('wxid');
  });
  it('bounds Chinese, English and emoji titles to 20 Unicode code points, including the ellipsis',()=>{
    for(const title of ['临时评审材料与客户会议时间更新'.repeat(9),'A very long calendar subject '.repeat(10),'🧭会议🌧️'.repeat(20)]){
      const item=native('agent.briefings.upsert',{title});
      const label=stepPresentation(step([item]),null,true).title;
      expect(Array.from(label).length).toBeLessThanOrEqual(20);expect(label.endsWith('…')).toBe(true);expect(label).not.toContain('\uFFFD');
    }
  });
  it('keeps the multiple-subject count visible even when the first subject is long',()=>{
    const items=[tool('one','email.messages.get',{ok:true,data:{subject:'评审材料版本与客户时间都发生了变化，需要确认'}}),tool('two','email.messages.get',{ok:true,data:{subject:'另一封邮件'}})];
    const title=stepPresentation(step(items),null,false).title;
    expect(Array.from(title).length).toBeLessThanOrEqual(20);expect(title.endsWith('等2项')).toBe(true);
  });
  it('preserves the phase identity, errors and approval wording when adding concrete subjects',()=>{
    const item=tool('same','email.messages.send',undefined,{subject:'评审材料'});delete item.call!.response;
    const before=step([item],'approval'),beforeView=stepPresentation(before,null,true,true);
    item.call!.response={ok:false,error:'connection failed'};
    const after=step([item],'approval'),afterView=stepPresentation(after,null,true,true);
    expect(after.id).toBe(before.id);expect(beforeView.title).toBe(afterView.title);expect(beforeView.status).toBe('pending');expect(afterView.status).toBe('error');
    expect(afterView.title.startsWith('准备方案')).toBe(true);expect(afterView.title).not.toContain('已发送');
  });
});
