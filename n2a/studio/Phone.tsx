import React from 'react';
import {strings as s} from '../shared/res/strings';
import type {PhoneState,Proposal,StepIntent} from '../shared/types';
import {MobileGymView,type PhoneCall} from './MobileGymView';
import type {UIVersion} from '@n2a/phone';
import {canChat} from './assistantInput';
export function Phone({state,disabled,onDecide,onCall,writable,intent,hangupEnabled,uiVersion,onUIChange,initialSurface}:{state:PhoneState|null;disabled:boolean;onDecide:(p:Proposal,decision:string,optionId?:string,messageEdits?:Record<string,string>)=>Promise<PhoneState|undefined>;onCall:PhoneCall;writable:boolean;intent?:StepIntent;hangupEnabled?:boolean;uiVersion?:UIVersion;onUIChange?:(value:UIVersion)=>void;initialSurface?:string}){
  return <div className="phone-wrap original-phone-wrap">{state?<MobileGymView uiVersion={uiVersion} onUIChange={onUIChange} initialSurface={initialSurface} key={state.runId||'preview'} state={state} hangupEnabled={!!hangupEnabled} intent={intent} writable={writable&&!disabled} chatEnabled={!disabled&&canChat(state)} decidable={!disabled} onCall={onCall} onDecide={onDecide}/>:<p>{s.loading}</p>}<p className="phone-caption">{s.simulation}</p></div>;
}
