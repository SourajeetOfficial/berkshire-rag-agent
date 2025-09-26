// src/mastra/index.ts
import { Mastra, createLogger } from '@mastra/core';
import { berkshireAgent } from './agents/berkshire-agent';
import { groqProvider } from './providers/groq-provider';

export const mastra = new Mastra({
  name: 'berkshire-rag-system',
  logs: createLogger({
    type: 'CONSOLE',
    level: 'INFO',
  }),
  agents: [berkshireAgent],
  llmProviders: {
    GROQ: groqProvider,
  },
});

export { berkshireAgent };