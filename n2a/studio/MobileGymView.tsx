import React,{useEffect,useRef,useState} from 'react';
import type {PhoneState,Proposal,UserMessageReceipt,StepIntent} from '../shared/types';
import {strings as s} from '../shared/res/strings';
import {resolveUI,type UIVersion} from '@n2a/phone';
import {xiaoyiLabel} from '@n2a/phone';
import {c} from '@n2a/phone';
import {canSubmitMessage} from '@n2a/phone';
import {RingtonePlayer,browserRingPort,type DirectCall} from './ringtone';
import {PhoneTransition} from './ScriptPanel';
export type PhoneCallResult={state?:PhoneState;receipt?:UserMessageReceipt;result?:unknown;audioAttached?:boolean};
export type PhoneCall=(method:string,params:Record<string,unknown>)=>Promise<PhoneCallResult>;
export function MobileGymView({state,writable,chatEnabled,decidable,onCall,onDecide,intent,hangupEnabled,uiVersion='original',onUIChange,initialSurface}:{state:PhoneState;writable:boolean;chatEnabled:boolean;decidable:boolean;onCall:PhoneCall;onDecide:(p:Proposal,decision:string,optionId?:string,messageEdits?:Record<string,string>)=>Promise<PhoneState|undefined>;intent?:StepIntent;hangupEnabled:boolean;uiVersion?:UIVersion;onUIChange?:(value:UIVersion)=>void;initialSurface?:string}){
  const frame=useRef<HTMLIFrameElement>(null);
  const latest=useRef({state,writable,chatEnabled,decidable,onCall,onDecide,intent,hangupEnabled,uiVersion,onUIChange});
  latest.current={state,writable,chatEnabled,decidable,onCall,onDecide,intent,hangupEnabled,uiVersion,onUIChange};
  const channel=useRef(crypto.randomUUID());
  const [direct,setDirect]=useState<DirectCall>();
  const [ring]=useState(()=>new RingtonePlayer(browserRingPort()));
  useEffect(()=>{const activate=()=>ring.activate();window.addEventListener('pointerdown',activate,true);window.addEventListener('keydown',activate,true);window.addEventListener('n2a.call.audio-activate',activate);return()=>{window.removeEventListener('pointerdown',activate,true);window.removeEventListener('keydown',activate,true);window.removeEventListener('n2a.call.audio-activate',activate);ring.dispose();};},[ring]);
  useEffect(()=>{ring.sync(state,direct);},[ring,state,direct]);
  function publish(){frame.current?.contentWindow?.postMessage({kind:'n2a.mobile.state',channel:channel.current,uiVersion:latest.current.uiVersion,state:latest.current.state,intent:latest.current.intent,writable:latest.current.writable,canHangup:latest.current.hangupEnabled,decidable:latest.current.decidable,chatEnabled:latest.current.chatEnabled,canMessage:latest.current.decidable&&canSubmitMessage(latest.current.state)},location.origin);}
  function command(command:string){frame.current?.contentWindow?.postMessage({kind:'n2a.mobile.command',channel:channel.current,command},location.origin);}
  useEffect(()=>{publish();},[state,writable,chatEnabled,decidable,intent,hangupEnabled,uiVersion]);
  useEffect(()=>{
    let alive=true;
    const receive=async(event:MessageEvent)=>{
      if(event.source!==frame.current?.contentWindow||event.origin!==location.origin)return;
      const data=event.data;
      if(data?.kind==='n2a.mobile.direct-call'&&data.channel===channel.current){
        const call=data.call;
        if(call===undefined||call&&typeof call.id==='string'&&typeof call.status==='string')setDirect(call);
        return;
      }
      if(data?.kind==='n2a.mobile.ready'){publish();if(initialSurface)command(initialSurface);return;}
      if(data?.kind==='n2a.mobile.surface.ready'){if(initialSurface)command(initialSurface);return;}
      if(data?.kind==='n2a.mobile.ui'&&data.channel===channel.current){latest.current.onUIChange?.(resolveUI(data.version));return;}
      if(data?.kind!=='n2a.mobile.call'||data.channel!==channel.current)return;
      const runId=latest.current.state.runId;
      try{
        let next:PhoneCallResult;
        if(data.method==='agent.proposals.decide'){
          if(!latest.current.decidable)throw new Error(s.phoneReadOnly);
          if(data.params?.messageEdits&&latest.current.state.uiCapabilities?.messageBodyEdits!==1)throw new Error(c.legacyEdits);
          const p=latest.current.state.proposals.find(p=>p.id===data.params?.id);
          if(!p||p.version!==data.params.expectedVersion)throw new Error(s.needsReview);
          next={state:await latest.current.onDecide(p,data.params.decision,data.params.optionId,data.params.messageEdits)};
        }else if(['user.phone.dial','user.phone.hangup','user.phone.answer','user.sms.send'].includes(data.method)){
          const phase=latest.current.state.phase;
          const phonePhase=['running','playground'].includes(phase)||(data.method==='user.phone.dial'&&phase==='ready'&&latest.current.state.agentReady);
          if((data.method==='user.phone.hangup'?!latest.current.hangupEnabled:!latest.current.decidable)||latest.current.state.readOnly||!phonePhase)throw new Error(s.phoneReadOnly);
          if(data.method==='user.phone.hangup'){ring.stopCall(String(data.params.callId));}
          next=await latest.current.onCall(data.method,data.params);
        }else if(data.method==='user.ctrip.request'){
          if(!latest.current.decidable||latest.current.state.readOnly||!['ready','running','playground'].includes(latest.current.state.phase))throw new Error(s.phoneReadOnly);
          next=await latest.current.onCall(data.method,data.params);
        }else if(data.method==='user.wechat.read'){
          if(!latest.current.decidable||latest.current.state.readOnly||!['ready','running','playground'].includes(latest.current.state.phase))throw new Error(s.phoneReadOnly);
          next=await latest.current.onCall(data.method,data.params);
        }else if(data.method==='user.message.send'||data.method==='user.message.submit'){
          if(!latest.current.decidable||(data.method==='user.message.submit'?!canSubmitMessage(latest.current.state):latest.current.state.readOnly||latest.current.state.phase!=='running'))throw new Error(s.phoneReadOnly);
          next=await latest.current.onCall(data.method,data.params);
        }else{
          if(!latest.current.writable)throw new Error(s.phoneReadOnly);
          next=await latest.current.onCall(data.method,data.params);
        }
        if(alive&&latest.current.state.runId===runId)frame.current?.contentWindow?.postMessage({kind:'n2a.mobile.result',channel:channel.current,id:data.id,...next},location.origin);
      }catch(error){if(alive)frame.current?.contentWindow?.postMessage({kind:'n2a.mobile.result',channel:channel.current,id:data.id,error:String(error)},location.origin);}
    };
    window.addEventListener('message',receive);return()=>{alive=false;window.removeEventListener('message',receive);};
  },[]);
  return <><div className="phone-label"><span>{uiVersion==='xiaoyi-v3'?xiaoyiLabel:s.originalPhone}</span></div><div className="original-device"><iframe className="mobilegym-frame" allow="microphone; autoplay" ref={frame} src="/mobile.html?fresh=1" title={s.originalPhone} onLoad={publish}/><PhoneTransition state={state}/></div><nav className="original-phone-controls">{[['back',s.phoneBack],['home',s.home],['board',uiVersion==='xiaoyi-v3'?c.overview:s.board],['assistant',uiVersion==='xiaoyi-v3'?xiaoyiLabel:s.assistant],['notifications',s.notifications],['lock',s.lock]].map(([id,label])=><button key={id} onClick={()=>command(id)}>{label}</button>)}</nav></>;
}
