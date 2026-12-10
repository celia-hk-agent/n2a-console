import {strings as s} from './res/strings';

let session: Promise<unknown> | undefined;

async function responseData<T>(response:Response):Promise<T>{
  let result;
  try{result=await response.json();}
  catch{throw new Error(s.studioServiceUnavailable);}
  if(!response.ok||!result?.ok)throw new Error(result?.error||s.studioServiceUnavailable);
  return result.data as T;
}

async function request<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch('/api/studio/' + path, {credentials:'same-origin',cache:'no-store',signal: AbortSignal.timeout(20000), ...(body === undefined ? {} : {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)})});
  return responseData<T>(response);
}

export async function api<T>(path: string, body?: unknown): Promise<T> {
  // One handshake before concurrent initial requests, including Vite/proxy pages
  // whose HTML was not served by Studio. Never race multiple Set-Cookie replies.
  session ??= request('session').catch(error=>{session=undefined;throw error;});
  await session;
  return request<T>(path,body);
}

export async function uploadTask<T>(file:File):Promise<T>{
  await api('session');
  const response=await fetch('/api/studio/uploads',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/zip'},body:file,signal:AbortSignal.timeout(60000)});
  return responseData<T>(response);
}
