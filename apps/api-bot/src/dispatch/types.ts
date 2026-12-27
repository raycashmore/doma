import type { ProviderName } from '../storage/types.js';

export type CapabilityRequest = {
  userId: string;
  command?: string;
  messageText: string;
  receivedAt: number;
  providerContext: {
    provider: ProviderName;
    providerUserId: string;
    providerChatId: string;
  };
};

export type CapabilityResponse = { kind: 'reply'; text: string } | { kind: 'no_response' };

export type CapabilityHandler = (request: CapabilityRequest) => Promise<CapabilityResponse>;

export const CAPABILITY_FALLBACK_RESPONSE: CapabilityResponse = {
  kind: 'reply',
  text: 'I could not handle that just now.'
};
