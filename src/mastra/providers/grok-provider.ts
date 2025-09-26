// src/mastra/providers/groq-provider.ts
import { createGroq } from '@ai-sdk/groq';

export const groqProvider = createGroq({
  apiKey: process.env.GROQ_API_KEY,
});

// Export configuration for Mastra
export const groqConfig = {
  provider: groqProvider,
  models: {
    'llama3-70b-8192': {
      maxTokens: 8192,
      temperature: 0.1, // Lower temperature for more consistent responses
    },
    'llama3-8b-8192': {
      maxTokens: 8192,
      temperature: 0.1,
    },
  },
};