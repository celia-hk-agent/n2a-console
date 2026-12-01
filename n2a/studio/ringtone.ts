import type {PhoneState} from '../shared/types';
import {ringback} from '@n2a/phone';
import {ringtone} from '@n2a/phone';

type Kind='incoming'|'outgoing';
export type DirectCall={id:string;status:string};
export interface RingPort{start:(kind:Kind)=>void;stop:()=>void;unlock:()=>void;}

export class RingtonePlayer{
  private key='';
  private runId='';
  private stopped=new Set<string>();
  constructor(private port:RingPort){}
  sync(state:PhoneState,direct?:DirectCall){
    if(this.runId!==state.runId){this.runId=state.runId;this.stopped.clear();}
    const call=state.telephony?.calls.at(-1);
    const live=!state.readOnly&&['running','playground'].includes(state.phase);
    const chosen=live&&call?.status==='ringing'?{id:call.id,kind:call.type==='incoming'?'incoming' as const:'outgoing' as const}:
      !state.readOnly&&state.phase==='ready'&&direct?.status==='ringing'?{id:direct.id,kind:'outgoing' as const}:undefined;
    const key=chosen&&!this.stopped.has(chosen.id)?state.runId+':'+chosen.id+':'+chosen.kind:'';
    if(key===this.key)return;
    this.port.stop();this.key=key;if(chosen&&key)this.port.start(chosen.kind);
  }
  stopCall(callId:string){this.stopped.add(callId);this.key='';this.port.stop();}
  activate(){this.port.unlock();}
  dispose(){this.key='';this.port.stop();}
}

/** Dedicated media element; never mixes ringtone bytes into STT or speech receipts. */
let browserPort:RingPort|undefined;
export function browserRingPort():RingPort{
  if(browserPort)return browserPort;
  const media=new Audio();media.loop=true;media.volume=.45;
  let wanted:Kind|undefined,blocked=false;
  const play=()=>{void media.play().then(()=>{blocked=false;}).catch(()=>{blocked=true;});};
  browserPort={
    start(kind){wanted=kind;media.loop=true;media.src=kind==='incoming'?ringtone:ringback;play();},
    stop(){wanted=undefined;blocked=false;media.pause();media.currentTime=0;},
    unlock(){
      if(wanted){if(blocked||media.paused)play();return;}
      // Prime this same element under an ordinary launch/dial user gesture.
      media.src='data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEARKwAAESsAAABAAgAZGF0YQIAAACAgA==';
      media.loop=false;void media.play().then(()=>{if(!wanted){media.pause();media.loop=true;}}).catch(()=>{media.loop=true;});
    },
  };
  return browserPort;
}
