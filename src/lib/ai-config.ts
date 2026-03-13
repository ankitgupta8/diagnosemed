import OpenAI from 'openai';

// Initialize OpenAI client with Baseten inference endpoint
export const client = new OpenAI({
  apiKey: 'g1SjmcWL.vaFVDRnYiiGpYsRyjxuapGEOa6S7Gl2N',
  baseURL: 'https://inference.baseten.co/v1',
});

// AI Model type
export type AIModel = 'gpt-oss' | 'deepseek' | 'glm' | 'kimi';

// Model configurations
export const MODEL_CONFIGS: Record<AIModel, { model: string; name: string }> = {
  'gpt-oss': {
    model: 'openai/gpt-oss-120b',
    name: 'GPT OSS 120B',
  },
  'deepseek': {
    model: 'deepseek-ai/DeepSeek-V3-0324',
    name: 'DeepSeek V3 0324',
  },
  'glm': {
    model: 'zai-org/GLM-4.7',
    name: 'GLM 4.7',
  },
  'kimi': {
    model: 'moonshotai/Kimi-K2-Thinking',
    name: 'Kimi K2',
  },
};

// Default model for the diagnosis game
export const DEFAULT_MODEL: AIModel = 'deepseek';
