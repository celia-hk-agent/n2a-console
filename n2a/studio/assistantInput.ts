import type {PhoneState} from '../shared/types';

export function canChat(state: PhoneState | null | undefined): boolean {
  return !!state?.manualChatSupported && !!state.agentReady && !state.readOnly && ['ready', 'running', 'playground'].includes(state.phase);
}
