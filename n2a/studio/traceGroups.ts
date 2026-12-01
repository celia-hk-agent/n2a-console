import type {AgentTurn,Trace} from '../shared/types';

export type TraceGroup = {id:string;eventId?:string;turn?:AgentTurn;traces:Trace[]};

export function groupTraces(traces:Trace[],turns:AgentTurn[]=[]):TraceGroup[]{
  const groups=new Map<string,TraceGroup>();
  // A merged turn's input is handled inside the turn it joined (ADR 0014); it has no activity of its own.
  for(const turn of turns)if(turn.status!=='merged')groups.set(turn.id,{id:turn.id,eventId:turn.eventId,turn,traces:[]});
  for(const trace of traces){
    const id=trace.turnId||'unassigned:'+(trace.eventId??'');
    let group=groups.get(id);
    if(!group){group={id,eventId:trace.eventId,traces:[]};groups.set(id,group);}
    group.eventId??=trace.eventId;
    group.traces.push(trace);
  }
  const time=(group:TraceGroup)=>group.turn?.queuedAt??group.traces.find(t=>Number.isFinite(t.realAt))?.realAt??Infinity;
  return [...groups.values()].sort((a,b)=>time(a)-time(b));
}

export function turnStatus(group:TraceGroup):string{
  const {turn,traces}=group;
  if(turn?.status==='timeout'||turn?.status==='failed'||turn?.outcome==='failed')return turn.status==='timeout'?'timeout':'failed';
  const terminal=[...traces].reverse().find(t=>t.runtime&&t.runtime.status!=='running')?.runtime;
  if(terminal)return terminal.status;
  if(turn?.status==='finished')return 'completed';
  const result=[...traces].reverse().find(t=>t.completion);
  if(result)return result.completion?.outcome==='failed'?'failed':'completed';
  return turn?.status??[...traces].reverse().find(t=>t.runtime)?.runtime?.status??'unknown';
}

/** The turn that actually handles a turn's input: a merged turn resolves to the turn it joined (ADR 0014). */
export function handlingTurn(turn:AgentTurn|undefined,turns:AgentTurn[]=[]):AgentTurn|undefined{
  return turn?.status==='merged'?turns.find(t=>t.id===turn.mergedInto)??turn:turn;
}
