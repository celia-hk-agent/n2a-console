import React,{useState} from 'react';
import {ApiFields,ApiParameterDocs} from './ApiFields';
import {apiGroups,validateParameters} from '../shared/apiSchema';
import type {Catalog,PhoneState} from '../shared/types';
import {strings as s} from '../shared/res/strings';
import './apiExplorer.css';

export function apiExample(spec:Catalog,state?:PhoneState|null):Record<string,unknown>{
  const example=structuredClone(spec.example??{});
  const method=spec.method;
  if(method.startsWith('wechat.messages.')&&state?.contacts[0])example.wxid=state.contacts[0].wxid;
  if(method.startsWith('wechat.moments.')&&'momentId' in example&&state?.moments[0])example.momentId=state.moments[0].id;
  if(method.startsWith('email.messages.')&&'id' in example&&state?.emails[0])example.id=state.emails[0].id;
  if(method.startsWith('notifications.')&&'id' in example&&state?.notifications[0])example.id=state.notifications[0].id;
  if(method.startsWith('calendar.events.')&&state?.calendarEvents?.[0]){
    const event=state.calendarEvents[0];
    if('id' in example)example.id=event.id;
  }
  if(method.startsWith('agent.proposals.')&&'id' in example&&state?.proposals[0])example.id=state.proposals[0].id;
  return example;
}

function ApiEditor({spec,state,disabled,onExecute}:{spec:Catalog;state?:PhoneState|null;disabled:boolean;onExecute:(method:string,params:Record<string,unknown>,write:boolean)=>Promise<unknown>}){
  const [value,setValue]=useState<Record<string,unknown>>(()=>apiExample(spec,state));
  const [error,setError]=useState(''),[result,setResult]=useState<unknown>(),[sending,setSending]=useState(false);
  const [json,setJson]=useState<string>();
  const errors=validateParameters(spec.parameters,value);
  const update=(next:unknown)=>{setValue(next as Record<string,unknown>);setJson(undefined);setError('');};
  async function execute(){
    if(errors.length||json!==undefined)return;
    setSending(true);setError('');setResult(undefined);
    try{setResult(await onExecute(spec.method,value,!!spec.write));}catch(error){setError(error instanceof Error?error.message:String(error));}finally{setSending(false);}
  }
  return <div className="api-editor">
    <button type="button" onClick={()=>update(apiExample(spec,state))}>{s.apiLoadExample}</button>
    <p className="api-help">{s.apiExampleHint}</p>
    <ApiFields schema={spec.fields??spec.parameters} value={value} onChange={update}/>
    <details><summary>{s.apiRawJson}</summary><textarea aria-label={s.apiRawJson} value={json??JSON.stringify(value,null,2)} onChange={e=>{
      const text=e.target.value;try{const parsed=JSON.parse(text);if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new Error(s.apiObjectRequired);setValue(parsed);setJson(undefined);setError('');}catch{setJson(text);}
    }}/></details>
    {(errors.length>0||json!==undefined)&&<p className="api-validation" role="status">{s.apiInvalidFields} {json!==undefined?s.apiInvalidJson:errors.slice(0,5).join('; ')}</p>}
    <button className="primary api-execute" disabled={disabled||sending||!!errors.length||json!==undefined} onClick={()=>void execute()}>{sending?s.apiExecuting:s.execute}</button>
    {disabled&&<p className="api-help">{spec.write?s.apiWriteGate:s.apiReadGate}</p>}
    {error&&<p role="alert" className="api-validation">{error}</p>}
    {result!==undefined&&<div><h4>{s.response}</h4><pre tabIndex={0}>{JSON.stringify(result,null,2)}</pre></div>}
  </div>;
}

export function ApiExplorer({catalog,mode='debug',state,live=false,busy=false,onExecute,initialMethod,onSelect}:{catalog:Catalog[];mode?:'debug'|'docs';state?:PhoneState|null;live?:boolean;busy?:boolean;onExecute?:(method:string,params:Record<string,unknown>,write:boolean)=>Promise<unknown>;initialMethod?:string;onSelect?:(method:string)=>void}){
  const [method,setMethod]=useState(initialMethod??catalog[0]?.method??'');
  const [group,setGroup]=useState(''),[query,setQuery]=useState('');
  const groups=apiGroups(catalog);
  const matches=catalog.filter(item=>(!group||item.group===group)&&`${item.method} ${item.groupLabel} ${item.description}`.toLowerCase().includes(query.toLowerCase().trim()));
  const visible=apiGroups(matches),spec=catalog.find(item=>item.method===method);
  function choose(next:string){setMethod(next);onSelect?.(next);}
  function filter(nextGroup:string,nextQuery:string){setGroup(nextGroup);setQuery(nextQuery);const first=catalog.find(item=>(!nextGroup||item.group===nextGroup)&&`${item.method} ${item.groupLabel} ${item.description}`.toLowerCase().includes(nextQuery.toLowerCase().trim()));if(first)choose(first.method);}
  return <section className={'api-explorer '+mode} aria-label={s.api}>
    <div className="api-filters"><label>{s.apiGroup}<select value={group} onChange={e=>filter(e.target.value,query)}><option value="">{s.apiAllGroups}</option>{groups.map(group=><option key={group.id} value={group.id}>{group.label} · {group.id} ({group.items.length})</option>)}</select></label>
      <label>{s.apiSearch}<input type="search" value={query} onChange={e=>filter(group,e.target.value)} placeholder={s.apiSearchPlaceholder}/></label></div>
    <label>{s.apiSelect}<select value={method} onChange={e=>choose(e.target.value)}>{!matches.some(item=>item.method===method)&&spec&&<option value={method}>{method}</option>}{visible.map(group=><optgroup label={group.label+' · '+group.id} key={group.id}>{group.items.map(item=><option key={item.method} value={item.method}>{item.method} · {item.write?s.apiWrite:s.apiRead}</option>)}</optgroup>)}</select></label>
    {!matches.length&&<p role="status">{s.apiNoMatches}</p>}
    {spec&&<article className="api-method" key={method}><header><span className={'api-badge '+(spec.write?'write':'read')}>{spec.write?s.apiWrite:s.apiRead}</span><code>{spec.method}</code></header>
      <h3>{spec.title}</h3><p>{spec.description}</p><p className="api-help">{spec.usage}</p>
      {mode==='debug'?<><a className="api-doc-link" href={spec.docsUrl??'/infra.html?page=api&method='+encodeURIComponent(spec.method)} target="_blank" rel="noopener noreferrer">{s.apiOpenDocs} ↗</a>
        <ApiEditor spec={spec} state={state} disabled={!live||busy||!!spec.write&&!state?.debug} onExecute={onExecute!}/></>
        :<><h2>{s.params}</h2><ApiParameterDocs schema={spec.fields??spec.parameters}/><h2>{s.apiExampleRequest}</h2><p>{s.apiExampleHint}</p><pre tabIndex={0}>{JSON.stringify({runId:'<current-run-id>',method:spec.method,params:spec.example??{}},null,2)}</pre><p>{s.apiHttpHint}</p><details><summary>{s.apiExactSchema}</summary><pre>{JSON.stringify(spec.parameters,null,2)}</pre></details></>}
    </article>}
  </section>;
}
