import React,{useEffect,useState} from 'react';
import {api} from '../shared/api';
import type {TaskPackage as Package,TaskFile} from '../shared/studioTypes';
import {strings as s} from '../shared/res/strings';

const names:Record<TaskFile['kind'],string>={definition:s.fileDefinition,initial:s.fileInitial,scenario:s.fileScenario,script:s.fileScript,user:s.fileUser,memory:s.fileMemory,evaluation:s.fileEvaluation};
const descriptions:Record<TaskFile['kind'],string>={definition:s.fileDefinitionHint,initial:s.fileInitialHint,scenario:s.fileScenarioHint,script:s.fileScriptHint,user:s.fileUserHint,memory:s.fileMemoryHint,evaluation:s.fileEvaluationHint};
const selectedPath=()=>new URLSearchParams(location.search).get('taskFile')??'';
const format=(content:string,path:string)=>{if(path.endsWith('.json'))try{return JSON.stringify(JSON.parse(content),null,2);}catch{/* Show invalid drafts verbatim. */}return content;};

export function TaskPackage({taskId,jobId,scenarioText}:{taskId:string;jobId:string;scenarioText?:string}){
  const query=jobId?'jobId='+encodeURIComponent(jobId):'taskId='+encodeURIComponent(taskId);
  const [loaded,setLoaded]=useState<{query:string;value:Package}>();
  const [error,setError]=useState(''),[fileError,setFileError]=useState('');
  const [path,setPath]=useState(selectedPath),[file,setFile]=useState<{query:string;path:string;content:string}>();
  const pkg=loaded?.query===query?loaded.value:undefined;
  const selected=pkg?.files.find(f=>f.path===path);
  const current=file?.query===query&&file.path===path?file:undefined;
  useEffect(()=>{const changed=()=>setPath(selectedPath());window.addEventListener('popstate',changed);return()=>window.removeEventListener('popstate',changed);},[]);
  useEffect(()=>{
    setPath(selectedPath());
    let active=true;setError('');
    api<Package>('package?'+query).then(value=>{if(active)setLoaded({query,value});}).catch(e=>{if(active)setError(e.message);});
    return()=>{active=false;};
  },[query]);
  useEffect(()=>{
    if(!selected)return;
    let active=true;setFileError('');
    api<{content:string}>('package-file?'+query+'&path='+encodeURIComponent(selected.path)).then(value=>{if(active)setFile({query,path:selected.path,content:value.content});}).catch(e=>{if(active)setFileError(e.message);});
    return()=>{active=false;};
  },[query,selected?.path]);
  function choose(next:string){const url=new URL(location.href);url.searchParams.set('task',pkg?.taskId??taskId);if(next)url.searchParams.set('taskFile',next);else url.searchParams.delete('taskFile');history.pushState(null,'',url);setPath(next);setFileError('');}
  const previewDraft=selected?.kind==='scenario'&&!jobId&&scenarioText!==undefined;
  const draft=previewDraft&&!!current&&format(scenarioText,path)!==format(current.content,path);
  const content=current?format(previewDraft?scenarioText:current.content,path):undefined;
  return <section className="task-package" aria-label={s.packageOverview}>
    <div className="package-heading"><div><small>{s.packageOverview}</small><h2>{pkg?.task.title??s.loading}</h2></div><span className="package-source">{jobId?s.packageFrozen:s.packageCurrent}</span></div>
    {error?<p className="package-error" role="alert">{error}</p>:pkg&&<>
      {pkg.task.description&&<p className="package-description">{pkg.task.description}</p>}
      <div className="package-files">{pkg.files.map(f=><button key={f.kind} className={path===f.path?'selected':''} aria-expanded={path===f.path} aria-controls="task-file-viewer" onClick={()=>choose(path===f.path?'':f.path)}><strong>{names[f.kind]}</strong><code>{f.path}</code></button>)}</div>
      <p className="package-hint">{jobId?s.packageFrozenHint:s.packageCurrentHint}</p>
      {selected&&<div id="task-file-viewer" className="task-file-viewer">
        <header><div><strong>{names[selected.kind]}</strong><code>{selected.path}</code></div><span>{draft?s.packageDraft:jobId?s.packageFrozen:s.packageCurrent}</span><button onClick={()=>choose('')} aria-label={s.closeFile}>×</button></header>
        <p>{descriptions[selected.kind]}{draft?' '+s.packageDraftHint:''}</p>
        {fileError?<p role="alert" className="package-error">{fileError}</p>:content!==undefined?<pre tabIndex={0} aria-label={selected.path}>{content}</pre>:<p role="status">{s.loading}</p>}
      </div>}
    </>}
  </section>;
}
