import React, {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {api} from '../shared/api';
import {mergePhoneUpdate,mergePolledDetail,disconnectDetail} from './detailState';
import {Phone} from './Phone';
const UIReview=React.lazy(()=>import('./ui/Review').then(m=>({default:m.UIReview})));
import {uiOptions,resolveUI,type UIVersion} from '@n2a/phone';
import {c} from '@n2a/phone';
import {manualDemo,pendingStep,timelineRows} from './dynamicScript';
import {ScriptPanel,TransitionCard} from './ScriptPanel';
import {LegacyEventList,ScriptCalendar} from './ScriptCalendar';
import * as TimeService from '@n2a/phone/time';
import {stepIntent} from './stepIntent';
import {advanceScenario} from './advanceScenario';
import {experimentControls} from './experimentControls';
import {InitialSetup} from './InitialSetup';
import {AgentContext} from './AgentContext';
import {AgentTraces} from './AgentTraces';
import {SnapshotPanel} from './SnapshotPanel';
import {TaskPackage} from './TaskPackage';
import {RollbackControl} from './RollbackControl';
import {TaskUpload} from './TaskUpload';
import {ApiExplorer} from './ApiExplorer';
import {strings as s,scriptStrings as st} from '../shared/res/strings';
import type {Scenario,Catalog,Proposal,PhoneState,UserMessageReceipt,StepIntent} from '../shared/types';
import type {Job,Detail,TaskDefinition,LaunchOptions,ActionResponse,Capacity} from '../shared/studioTypes';
import {handlingTurn} from './traceGroups';
import xiaoyi from '../shared/assets/xiaoyi.png';
import './style.css';
import './presentation.css';
import '../ui/workspaceGlass.css';
const label=(key:string)=>(s as Record<string,string>)[key] ?? key;
const fmt=(value:unknown)=>JSON.stringify(value,null,2);
function App(){
  const [presentation,setPresentation]=useState(()=>new URLSearchParams(location.search).get('view')==='present');
  function changeView(value:boolean){setPresentation(value);const url=new URL(location.href);if(value)url.searchParams.set('view','present');else url.searchParams.delete('view');history.replaceState(null,'',url);}
  const [uiVersion,setUIVersion]=useState<UIVersion>(()=>resolveUI(new URLSearchParams(location.search).get('ui')));
  function selectUI(value:UIVersion){setUIVersion(value);const url=new URL(location.href);if(value==='original')url.searchParams.delete('ui');else url.searchParams.set('ui',value);history.replaceState(null,'',url);}
  const [tasks,setTasks]=useState<{id:string;title:string;source?:string}[]>([]),[taskId,setTaskId]=useState(new URLSearchParams(location.search).get('task')??'parking-move-human-task');
  const [model,setModel]=useState(''),[catalog,setCatalog]=useState<Catalog[]>([]),[jobs,setJobs]=useState<Job[]>([]);
  const [capacity,setCapacity]=useState<Capacity>();
  const [agent,setAgent]=useState('hermes'),[launchOptions,setLaunchOptions]=useState<LaunchOptions>();
  const [jobId,setJobId]=useState(new URLSearchParams(location.search).get('job')??''),[detail,setDetail]=useState<Detail>();
  const selectedJob=useRef(jobId),operation=useRef(0),phoneVersion=useRef(0);
  const [taskDefinition,setTaskDefinition]=useState<TaskDefinition>();
  const [initialState,setInitialState]=useState<PhoneState>();
  const [intent,setIntent]=useState<StepIntent>();
  const [resetTarget,setResetTarget]=useState(''),[stopping,setStopping]=useState(false),[phoneKey,setPhoneKey]=useState(0);
  const [scenarioText,setScenarioText]=useState(''),[startMode,setStartMode]=useState('manual'),[policy,setPolicy]=useState('manual'),[debug,setDebug]=useState(false);
  const [scenarioTaskId,setScenarioTaskId]=useState(''),[clockMode,setClockMode]=useState<'realtime'|'demo'>('realtime');
  const [panel,setPanel]=useState('logs'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[note,setNote]=useState('');
  const [pollError,setPollError]=useState('');
  const [message,setMessage]=useState('');
  const [checkpoint,setCheckpoint]=useState<unknown>();
  useEffect(()=>{api<LaunchOptions & {tasks:typeof tasks;catalog:Catalog[]}>('tasks').then(v=>{setTasks(v.tasks);setLaunchOptions(v);setModel(current=>current||v.model);setCatalog(v.catalog.filter(x=>!['agent.turn.finish','agent.proposals.submit','agent.proposals.update','agent.proposals.cancel'].includes(x.method)));}).catch(e=>setError(e.message));},[]);
  useEffect(()=>{let current=true;api<{scenario:Scenario;task:TaskDefinition;initialState:PhoneState}>('task?id='+encodeURIComponent(taskId)).then(v=>{if(current){setScenarioText(fmt(v.scenario));setScenarioTaskId(taskId);setTaskDefinition(v.task);setClockMode(v.task.script?'demo':'realtime');setInitialState(v.initialState);}}).catch(e=>setError(e.message));return()=>{current=false;};},[taskId]);
  useEffect(()=>{const restore=()=>{const params=new URLSearchParams(location.search),id=params.get('job')??'';setUIVersion(resolveUI(params.get('ui')));if(!id)setTaskId(params.get('task')??'parking-move-human-task');if(selectedJob.current!==id){selectedJob.current=id;operation.current++;setBusy(false);setIntent(undefined);setJobId(id);setDetail(undefined);setCheckpoint(undefined);}};window.addEventListener('popstate',restore);return()=>window.removeEventListener('popstate',restore);},[]);
  useEffect(()=>{
    let live=true,inFlight=false;setPollError('');
    const poll=async()=>{
      if(inFlight)return;
      inFlight=true;const version=phoneVersion.current;
      try{
        const [j,c]=await Promise.all([api<Job[]>('jobs'),api<Capacity>('capacity')]);if(live){setJobs(j);setCapacity(c);}
        if(jobId){
          const d=await api<Detail>('job?id='+jobId);
          if(live&&selectedJob.current===jobId)setDetail(previous=>mergePolledDetail(previous,d,version,phoneVersion.current));
        }
        if(live&&version===phoneVersion.current)setPollError('');
      }catch(e){
        if(live&&selectedJob.current===jobId&&version===phoneVersion.current){
          setPollError(e instanceof Error?e.message:String(e));setDetail(disconnectDetail);
        }
      }finally{inFlight=false;}
    };
    void poll();const timer=window.setInterval(poll,1000);
    return()=>{live=false;window.clearInterval(timer);};
  },[jobId]);
  const refreshing=!!pollError||!!detail?.stateStale;
  const state=detail?.state, closed=!!state&&['completed','timeout','failed'].includes(state.phase), live=!!detail?.live&&!refreshing&&!closed&&state?.phase!=='restoring'&&!detail?.job.stopRequested&&!jobs.find(j=>j.id===jobId)?.stopRequested&&detail?.job.status==='running';
  const playground=state?.phase==='playground';
  const {activeJob,full}=experimentControls(jobs,jobId,capacity);
  useEffect(()=>{const target=jobs.find(j=>j.id===resetTarget);if(resetTarget&&selectedJob.current!==resetTarget){setResetTarget('');return;}if(resetTarget&&target&&!['preparing','running','stopping'].includes(target.status)){selectJob('');setResetTarget('');setBusy(false);setError('');setNote(s.resetDone);setMessage('');setPhoneKey(k=>k+1);}},[jobs,resetTarget]);
  useEffect(()=>{if(detail&&detail.job.id===jobId){setDebug(detail.job.debug);setStartMode(detail.job.startMode);setPolicy(detail.job.userPolicy);setTaskId(detail.job.taskId);setClockMode(detail.job.clockMode??'realtime');setAgent(detail.job.engine??'hermes');setModel(detail.job.model);}},[detail?.job.id]);
  useEffect(()=>{setNote('');},[state?.index,state?.phase,state?.turns.filter(t=>t.status==='finished').length]);
  const stepping=!closed&&pendingStep(state);
  const active=!closed&&(state?.turns.some(t=>['running','queued'].includes(t.status))||state?.userMessageInteractions?.some(i=>i.status==='pending'));
  const taskBudget=(jobId?detail?.task:taskDefinition)?.execution?.timeoutMs;
  const displayedBudget=jobId?taskBudget:taskBudget?Math.max(taskBudget,startMode==='manual'||debug?1800000:0):undefined;
  const authored=jobId?detail?.scenario:(()=>{try{return JSON.parse(scenarioText) as Scenario;}catch{return null;}})();
  // Dynamic scripts deliver from the runtime timeline, which planning may extend or shorten.
  const scenario=state?.script?{...(authored??{version:2,id:'',title:''}),events:state.script.events}:authored;
  const scripted=!!(jobId?detail?.task:taskDefinition)?.script;
  function selectJob(id:string,selectedTask=taskId){selectedJob.current=id;operation.current++;setBusy(false);setIntent(undefined);setJobId(id);setDetail(undefined);setCheckpoint(undefined);const u=new URL(location.href);if(id)u.searchParams.set('job',id);else u.searchParams.delete('job');u.searchParams.set('task',selectedTask);if(id!==jobId||selectedTask!==taskId)u.searchParams.delete('taskFile');history.replaceState(null,'',u);}
  async function work(fn:()=>Promise<void>){const token=++operation.current;setBusy(true);setError('');setNote('');try{await fn();}catch(e){if(token===operation.current)setError(e instanceof Error?e.message:String(e));}finally{if(token===operation.current)setBusy(false);}}
  async function action<T>(m:string,p:unknown={}){
    const response=await api<ActionResponse<T>>('call',{jobId,method:m,params:p,includeState:true});
    const {phone}=response;
    if(selectedJob.current===jobId){
      // Invalidate full-detail reads that may already contain the pre-action phone.
      phoneVersion.current++;
      setDetail(previous=>mergePhoneUpdate(previous,phone));setPollError('');
    }
    return response;
  }
  async function call(m:string,p:unknown={}){
    const {result}=await action<{waiting?:string;outcome?:string}>(m,p);
    if(selectedJob.current===jobId&&result?.waiting)setNote(s.waiting+label(result.waiting));
    return result;
  }
  async function rollback(eventId:string){
    await work(async()=>{const child=await api<Job>('rollback',{jobId,eventId});
      if(selectedJob.current===jobId){phoneVersion.current++;selectJob(child.id,child.taskId);setJobs(previous=>[child,...previous.filter(j=>j.id!==child.id)]);}
    });
  }
  async function next(){
    const token=operation.current;
    const pending=stepIntent(state,scenario);setIntent(pending);
    try{
      const result=await advanceScenario(()=>call('scenario.next'),()=>selectedJob.current===jobId&&operation.current===token,
        ()=>new Promise(resolve=>window.setTimeout(resolve,100)));
      if(selectedJob.current===jobId&&operation.current===token&&!result?.waiting)setNote('');
    }
    finally{setIntent(current=>current?.id===pending?.id?undefined:current);}
  }
  const agentLabel=(id:string)=>launchOptions?.agents.find(a=>a.id===id)?.label??id;
  const availableModels=launchOptions?.agents.find(a=>a.id===agent)?.models??[];
  const validConfiguration=!!launchOptions?.agents.some(a=>a.id===agent)&&!!availableModels.includes(model);
  function launch(){void work(async()=>{const job=await api<Job>('jobs',{taskId,...(scripted?{}:{scenario:JSON.parse(scenarioText)}),clockMode,startMode,userPolicy:policy,debug,agent,model,uiVersion});selectJob(job.id);});}
  async function stopExperiment(reset=false){
    const target=activeJob?.id;
    if(!target){if(reset){selectJob('');setBusy(false);setError('');setNote(s.resetDone);setMessage('');setPhoneKey(k=>k+1);}return;}
    setStopping(true);setError('');
    try{await api('stop',{jobId:target});if(reset)setResetTarget(target);setJobs(await api<Job[]>('jobs'));}
    catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setStopping(false);}
  }
  async function phoneCall(method:string,params:Record<string,unknown>){
    if(method==='user.phone.hangup'){await api('call',{jobId,method,params});return {};}
    if(method==='user.ctrip.request'){if(!live||state?.readOnly||!['ready','running','playground'].includes(state?.phase??''))throw new Error(s.phoneReadOnly);const result=await api<unknown>('call',{jobId,method,params});return {result};}
    if(['user.phone.dial','user.phone.answer','user.sms.send'].includes(method)){const {phone}=await action(method,params);return {state:phone.state??undefined};}
    if(!live||(!['user.message.send','user.message.submit','user.wechat.read'].includes(method)&&!state?.debug&&!playground))throw new Error(s.phoneReadOnly);
    if(method==='user.wechat.read'){await api('call',{jobId,method,params});return {};}
    // A small durable receipt is sufficient to acknowledge input. The regular poll
    // updates history/tools; downloading the whole detail must not delay delivery.
    if(method==='user.message.send'||method==='user.message.submit')return {receipt:await api<UserMessageReceipt>('call',{jobId,method,params})};
    const {phone}=await action(method==='debug.event'?method:playground?'phone.api':'debug.api',method==='debug.event'?params:{method,params});
    return {state:phone.state??undefined};
  }
  async function decide(p:Proposal,decision:string,optionId?:string,messageEdits?:Record<string,string>){
    if(!live)throw new Error(s.phoneReadOnly);
    const {phone}=await action('agent.proposals.decide',{id:p.id,expectedVersion:p.version,decision,...(optionId?{optionId}:{}),...(messageEdits?{messageEdits}:{})});
    return phone.state??undefined;
  }
  function send(){void work(async()=>{await call('debug.event',{event:{type:'user.message',mode:'message',data:{content:message}}});setMessage('');});}
  return <div className={'studio'+(presentation?' is-presentation':'')}><header className="topbar"><a href="/studio.html" className="brand">N<span>2</span>A<span className="brand-divider"/> <small>{s.lab}</small></a><nav><div className="studio-view-switch" aria-label={c.view}><button aria-pressed={!presentation} onClick={()=>changeView(false)}>{c.development}</button><button aria-pressed={presentation} onClick={()=>changeView(true)}>{c.presentation}</button></div><span className="real-badge"><i/>{s.real} · {agentLabel(detail?.job.engine??agent)} · {detail?.job.model??model}</span><a href={'/studio.html?review=reference&ui='+uiVersion+'&task='+taskId}>{c.review}</a><a className="framework-docs" href="/infra.html?page=overview" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">▤</span> {s.docs} ↗</a></nav></header>
    <section className="studio-intro"><div><span className="eyebrow">SCENARIO → ACTION → EVIDENCE</span><h1>{presentation?c.demoTitle:s.title}</h1><p>{presentation?c.demoSubtitle:s.subtitle}</p></div><div className="intro-orb"><img src={xiaoyi} alt=""/></div></section>
    <section className="launchbar">
      <label>{s.task}<select value={taskId} onChange={e=>{setTaskId(e.target.value);selectJob('',e.target.value);}}>{['builtin','upload'].map(source=><optgroup key={source} label={source==='upload'?s.uploadedTasks:s.builtinTasks}>{tasks.filter(t=>(t.source??'builtin')===source).map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</optgroup>)}</select></label>
      <label title={c.uiHint}>{c.ui}<select aria-label={c.ui} value={uiVersion} onChange={e=>selectUI(resolveUI(e.target.value))}>{uiOptions(uiVersion).map(v=><option key={v.id} value={v.id} hidden={v.selectable===false} disabled={v.selectable===false}>{v.label}</option>)}</select></label>
      <label className="agent-select" title={s.launchConfigurationHelp}>{s.agent}<select name="agent" value={agent} disabled={!launchOptions||busy} onChange={e=>{setAgent(e.target.value);setModel(launchOptions?.agents.find(a=>a.id===e.target.value)?.model??'');}}>{launchOptions?.agents.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></label>
      <label className="model-select" title={s.launchConfigurationHelp}>{s.model}<select name="model" value={model} disabled={!launchOptions||busy} onChange={e=>setModel(e.target.value)}>{model&&launchOptions&&!availableModels.includes(model)&&<option value={model} disabled>{model} · {s.historicalModel}</option>}{availableModels.map(id=><option key={id} value={id}>{id}</option>)}</select></label>
      <label title={s.sessionLimitHelp}>{s.mode}<select value={startMode} onChange={e=>setStartMode(e.target.value)}><option value="manual">{s.manual}</option><option value="auto">{s.auto}</option></select></label>
      <label>{s.policy}<select value={policy} onChange={e=>setPolicy(e.target.value)}><option value="manual">{s.userManual}</option><option value="inactive">{s.userInactive}</option><option value="approve">{s.approve}</option><option value="reject">{s.reject}</option></select></label>
      <label title={s.clockHelp}>{s.clock}<select value={clockMode} onChange={e=>setClockMode(e.target.value==='demo'?'demo':'realtime')}><option value="realtime">{s.clockRealtime}</option><option value="demo">{s.clockDemo}</option></select></label>
      <label className="debug-switch" title={s.debugHelp}><input type="checkbox" checked={debug} onChange={e=>setDebug(e.target.checked)}/>{s.debug}</label>
    </section>
    <TaskUpload onUploaded={async task=>{const updated=await api<{tasks:typeof tasks}>('tasks');setTasks(updated.tasks);setTaskId(task.id);selectJob('',task.id);setError('');}}/>
    <TaskPackage taskId={taskId} jobId={jobId} scenarioText={scenarioTaskId===taskId?scenarioText:undefined}/>
    <div className="experiment-strip"><label>{s.job}<select value={jobId} onChange={e=>selectJob(e.target.value)}><option value="">{s.chooseJob}</option>{jobs.map(j=><option key={j.id} value={j.id}>{j.title} · {j.id.slice(-6)} · {label(j.status)}</option>)}</select></label>{detail && <><span className="status-chip">{label(playground?'playground':state?.phase==='timeout'?'timeout':detail.job.status)}</span><span className="saved-configuration" title={s.recordedConfiguration}>{agentLabel(detail.job.engine??'hermes')} · {detail.job.model}</span><span className="saved-ui" title={c.uiBuild}>{detail.job.ui?.id??'original'} · {detail.job.ui?.revision??'1'}</span><code>{state?.runId?.slice(-8)||detail.job.id}</code>{detail.evaluation && <strong className="score">{s.reward} {detail.evaluation.reward}</strong>}{detail.job.debug&&<span className="debug-label">{s.testOnly}</span>}{state?.interactive&&!state.scenarioCompletedAt&&<span className="debug-label">{s.interactiveRun}</span>}</>}</div>
    {error && <div className="alert error" role="alert">{error}</div>}{note&&<div className="alert" role="status">{note}</div>}{detail?.job.error&&<div className="alert error">{detail.job.error}</div>}
    <div className="recovery-controls"><button disabled={stopping||!activeJob} onClick={()=>void stopExperiment()} title={s.stopHelp}>{stopping?s.stopping:s.stop}</button><button className="reset-button" disabled={stopping||!!resetTarget} onClick={()=>void stopExperiment(true)} title={s.resetHelp}>{resetTarget?s.stopping:s.reset}</button><button className="primary launch" disabled={busy||!capacity||full||!validConfiguration||scenarioTaskId!==taskId} onClick={launch}>{jobId?s.replay:s.prepare} ↗</button><span role="status">{capacity?s.capacityUsage.replace('{active}',String(capacity.active)).replace('{limit}',String(capacity.limit)):s.loading} · {full?s.capacityFull:s.visitorHelp}</span></div>
    <main className="workbench"><section className="event-panel"><div className="panel-heading"><span className="section-number">01</span><h2>{s.events}</h2><span>{state?.index??0}/{scenario?.events.length??0}</span></div><div className="controls"><button className="primary" disabled={busy||!live||!state?.agentReady||active||!!stepping||(state?.index??0)>=(scenario?.events.length??0)} title={stepping?s.stepPending:undefined} onClick={()=>void work(next)}>▹ {s.step}</button><button disabled={busy||!live||!state?.agentReady||state.auto||playground} onClick={()=>void work(async()=>{await call('scenario.start');})}>▷ {s.all}</button><button disabled={busy||!live||(!state?.auto&&!stepping)} onClick={()=>void work(async()=>{await call('scenario.pause');})}>Ⅱ {s.pause}</button></div><RollbackControl key={jobId} state={state} disabled={busy||!live||!!active||full||!!state?.auto||!!stepping} onRollback={rollback}/><p className="readiness">{jobId?(closed?s.readOnly:playground?s.playgroundHint:state?.agentReady?s.agentReady:s.waitingReady):s.launchHint}</p>{!playground&&displayedBudget&&<p className="readiness" title={s.sessionLimitHelp}>{s.sessionLimit.replace('{minutes}',String(Math.round(displayedBudget/6000)/10))}</p>}
      {state?.script&&<ScriptPanel script={state.script} owner={state.user?.name} disabled={busy||!live} manual={manualDemo(state)} onCall={(method,params)=>void work(async()=>{await call(method,params);})}/>}
      <div className="event-scroll" role="region" tabIndex={0} aria-label={s.eventScroll}>{scripted&&<ScriptCalendar state={state} scenario={scenario}/>}<InitialSetup detail={detail} task={jobId?detail?.task:taskDefinition} started={!!jobId} onInspect={()=>setPanel('contextTab')}/><LegacyEventList collapsed={scripted}><div className="event-list">{timelineRows(scenario,state).map(({event:e,mark},i)=>{const receipt=state?.receipts.find(r=>r.eventId===e.id);const turn=handlingTurn(state?.turns.find(t=>t.eventId===e.id),state?.turns);const mode=e.mode??(e.notify===false?'silence':'notify');const status=turn?.status==='failed'||turn?.status==='timeout'||turn?.outcome==='failed'?s.failed:turn?.status==='running'&&!closed?s.active:turn?.status==='queued'&&!closed?s.queued:receipt?turn?s.done:label(receipt.outcome):s.pending;return <article className={'event '+(receipt?'delivered':'')+(turn?.status==='running'?' is-active':'')+(mark?.removed!==undefined?' is-removed':'')} key={(mark?.removed!==undefined?'removed:':'')+e.id}><div className="event-index">{String(i+1).padStart(2,'0')}</div><div><div className="event-top"><b>{e.id}</b>{mark&&<span className="script-marks">{mark.dynamic!==undefined&&<span className="script-tag dynamic" title={st.dynamicHint}>{st.dynamic}</span>}{mark.changed!==undefined&&<span className="script-tag changed">{st.changed}</span>}{mark.removed!==undefined&&<span className="script-tag removed">{st.removed}</span>}{mark.question&&<span className="script-tag decision">{st.decisionPoint}</span>}{mark.mustKeep&&<span className="script-tag keep">{st.mustKeep}</span>}</span>}<span className={'mode '+mode}>{label(mode)}</span></div><small>{TimeService.fromTimestamp(TimeService.parseToTimestamp(e.at)).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})}</small><code>{e.type}</code><p>{String(e.data.content??e.data.subject??e.data.description??e.data.decision??e.data.method??e.data.body??e.data.title??'')}</p>{mark?.question&&<p className="script-note decision">{mark.question}</p>}{[mark?.dynamic,mark?.changed,mark?.removed].filter(Boolean).map((reason,k)=><p key={k} className="script-note">{st.reason}{reason}</p>)}{mark?.removed===undefined&&<span className="event-status">{receipt?'✓':'○'} {status}</span>}</div></article>;})}</div></LegacyEventList>
      {!jobId&&!scripted&&<details className="scenario-editor"><summary>{s.editor}</summary><p>{s.validate}</p><textarea aria-label={s.editor} value={scenarioText} onChange={e=>setScenarioText(e.target.value)} spellCheck={false}/></details>}{live&&(state?.debug||playground)&&<button className="finish-debug" disabled={busy||active} onClick={()=>void work(async()=>{await call('run.finish');})}>{playground?s.finishPlayground:s.finish}</button>}
    </div></section><section className="phone-panel"><div className="panel-heading"><span className="section-number">02</span><h2>{s.overview}</h2><span className="phone-refresh-status" role="status" title={refreshing?s.refreshRetry:undefined}>{refreshing?s.refreshShort:''}</span></div><div className="phone-stage"><TransitionCard state={state}/><Phone hangupEnabled={!!detail&&detail.job.status==='running'&&!detail.job.stopRequested&&!state?.readOnly&&!!state&&['running','playground'].includes(state.phase)} uiVersion={uiVersion} onUIChange={selectUI} key={String(phoneKey)+jobId} state={state??(!jobId?initialState:null)??null} disabled={busy||!live} intent={intent?.runId===state?.runId?intent:undefined} onDecide={decide} onCall={phoneCall} writable={live&&(!!state?.debug||playground)}/></div></section>
    <section className="inspector"><div className="panel-heading"><span className="section-number">03</span><h2>{s.logs}</h2><span className="live-indicator">{active?s.active:closed?s.done:'LIVE'}</span></div><nav className="inspector-tabs">{['contextTab','logs','snapshots','debugTab','launchLogs'].map(id=><button key={id} className={panel===id?'selected':''} onClick={()=>setPanel(id)}>{label(id)}</button>)}</nav>
      {panel==='contextTab'&&<AgentContext detail={detail} started={!!jobId}/>}
      {panel==='logs'&&<AgentTraces detail={detail} started={!!jobId}/>}
      {panel==='snapshots'&&<SnapshotPanel key={jobId} detail={detail} busy={busy} snapshot={checkpoint} onView={seq=>void work(async()=>{setCheckpoint(await api('checkpoint?id='+jobId+'&seq='+seq));})} onRestore={async seq=>{await work(async()=>{phoneVersion.current++;await api('call',{jobId,method:'operator.rollback',params:{seq}});setCheckpoint(undefined);setDetail(await api<Detail>('job?id='+jobId));phoneVersion.current++;});}}/>}
      {panel==='debugTab'&&<div className="debug-pane"><h3>{s.api}</h3><ApiExplorer key={jobId||'preview'} catalog={catalog} state={state} live={live} busy={busy} initialMethod="wechat.contacts.list" onExecute={(method,params,write)=>call(write?'debug.api':method,write?{method,params}:params)}/><hr/><h3>{s.sendAgent}</h3><textarea placeholder={s.messagePlaceholder} value={message} onChange={e=>setMessage(e.target.value)}/><button className="primary" disabled={!live||busy||!state?.debug||!message.trim()} onClick={send}>{s.send} ↗</button>{!state?.debug&&<p className="hint">{s.debugDisabled}</p>}<details><summary>{s.audit}</summary><pre>{fmt(detail?.audit??[])}</pre></details></div>}
      {panel==='launchLogs'&&<pre className="harbor-log">{detail?.launchLog||s.loading}</pre>}
    </section></main><footer><span>N2A · Notification to Action</span><a href="https://consumer.huawei.com/cn/mobileservices/celia/" target="_blank" rel="noreferrer">{s.source} ↗</a></footer>
  </div>;
}
createRoot(document.getElementById('root')!).render(new URLSearchParams(location.search).get('review')==='reference'?<React.Suspense fallback={<p>{s.loading}</p>}><UIReview/></React.Suspense>:<App/>);
