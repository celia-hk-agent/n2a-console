import React,{useState} from 'react';
import {uploadTask} from '../shared/api';
import {strings as s} from '../shared/res/strings';

export type UploadedTask={id:string;title:string;source:'upload';files:string[];bytes:number};
export function TaskUpload({onUploaded}:{onUploaded:(task:UploadedTask)=>Promise<void>}){
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  async function upload(file:File){
    setBusy(true);setError('');setNotice('');
    try{
      if(!file.name.toLowerCase().endsWith('.zip')||file.size>20*1024*1024)throw new Error(s.uploadLimit);
      const task=await uploadTask<UploadedTask>(file);await onUploaded(task);setNotice(s.uploadSuccess+' '+task.title);
    }catch(error){setError(error instanceof Error?error.message:String(error));}finally{setBusy(false);}
  }
  return <section className="task-upload" aria-label={s.uploadTask}>
    <label className="upload-control">{busy?s.uploading:s.uploadTask}<input type="file" accept=".zip,application/zip" aria-label={s.uploadTask} disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void upload(file);}}/></label>
    <p>{s.uploadHelp}</p><a href="/infra.html?page=task#upload-task" target="_blank" rel="noopener noreferrer">{s.uploadFormat} ↗</a>
    {error&&<p role="alert" className="api-validation">{error}</p>}{notice&&<p role="status">{notice}</p>}
  </section>;
}
