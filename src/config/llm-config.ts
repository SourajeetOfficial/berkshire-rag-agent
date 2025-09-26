// src/config/llm-config.ts
export const LLM_CONFIG = {
  provider: 'groq',
  apiKey: process.env.GROQ_API_KEY,
  model: 'llama3-70b-8192',
  baseURL: 'https://api.groq.com/openai/v1'
};