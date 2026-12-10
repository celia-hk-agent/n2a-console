import type {PhoneState, Scenario, Trace} from './types';

export type Job = {ui?:{id:string;revision:string;protocol:number};id: string; taskId: string; title: string; status: string; model: string; engine?: string; realPhone?:boolean; debug: boolean; startMode: string; userPolicy: string; clockMode?: 'realtime'|'demo'; stopRequested?: boolean; error?: string};
export type Capacity = {active:number;limit:number;available:number};
export type LaunchOptions = {agent: string; agents: {id: string; label: string; model: string; models: string[]}[]; model: string; models: string[]};
export type TaskDefinition = {id: string; title: string; description?: string; execution?: {timeoutMs?:number;agentTurnTimeoutMs?:number;replyMode?:'approval'|'direct'}; environment: {initialState: string; initialTime: string}; agentContext: {user: string; memory: string}; scenario?: string; script?: string; evaluation?: {script:string;trigger:string}};
export type TaskFile = {kind: 'definition'|'initial'|'scenario'|'script'|'user'|'memory'|'evaluation'; path:string; bytes:number};
export type TaskPackage = {task:TaskDefinition; files:TaskFile[]; source:'task'|'frozen'; taskId:string; jobId?:string};
export type ModelToolCall = {name:string;arguments?:unknown;response?:unknown;toolCallId?:string};
export type ModelTurn = {source:string;turnId:string;eventId?:string;apiCalls?:number;rounds:{index:number;tools:ModelToolCall[];reply:string}[]};
export type AgentTool = {type: string; function: {name: string; description?: string; parameters: Record<string, unknown>}};
export type AgentContext = {version: number; source: string; capturedAt?: number; runId: string; configuration: Record<string, unknown>; hermesSystemPrompt?: string; systemPromptScope?: string; taskSystemPrompt: string; systemPrompt: string; messages: {role: string; content: string}[]; conversationHistory: unknown[]; tools: AgentTool[]};
export type AgentNativeContext = {version: number; agent: 'codex'|'claude-code'|'openclaw'; sessionId: string; source: string; sourceFile: string; recordedAt?: string; capturedAt?: number; requestId?: string; sections: {kind: 'base'|'developer'|'system'; text: string}[]};
export type Detail = {audit?: unknown[]; task?: TaskDefinition; job: Job; live: boolean; stateStale?:boolean; state: PhoneState | null; scenario: Scenario | null; traces: Trace[]; modelTurns?:Record<string,ModelTurn>; checkpoints: {seq: number; eventId: string; stage: string;restorable?:boolean}[]; launchLog: string; systemContext?: string; agentContext?: AgentContext; agentNativeContext?: AgentNativeContext; agentTools?: AgentTool[]; evaluation?: {reward: number; debug: boolean}};
export type PhoneUpdate=Pick<Detail,'job'|'state'|'live'>;
export type ActionResponse<T=unknown>={result:T;phone:PhoneUpdate};
