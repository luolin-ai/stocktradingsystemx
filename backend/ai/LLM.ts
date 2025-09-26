import { ChatOpenAI } from '@langchain/openai';
import { CallbackManager } from '@langchain/core/callbacks/manager';
import { ChatPromptTemplate } from '@langchain/core/prompts';
import { createOpenAIToolsAgent, AgentExecutor } from 'langchain/agents';
import { SearchUSStocksTool, GetBarsByDateTool } from '../tools/stocks';
import { buildLangChainToolsFromOpenAPI, loadOpenAPISchemaFromUrl } from '../tools/openapiTools';
import { initializeToolRegistryFromDir, getRegisteredTools } from './toolRegistry';

export interface LLMOptions {
  callbacks?: ReturnType<typeof CallbackManager.fromHandlers> | any[];
}

export function createChatLLM(options?: LLMOptions) {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.INNOX_CHAT_MODEL || 'gpt-4.1';
  const temperature = process.env.INNOX_CHAT_TEMPERATURE
    ? Number(process.env.INNOX_CHAT_TEMPERATURE)
    : 0.3;
  const maxTokens = process.env.INNOX_CHAT_MAX_TOKENS
    ? Number(process.env.INNOX_CHAT_MAX_TOKENS)
    : undefined;

  if (!apiKey) {
    throw new Error('缺少 OPENAI_API_KEY');
  }

  const maxRetries = process.env.INNOX_CHAT_MAX_RETRIES
    ? Number(process.env.INNOX_CHAT_MAX_RETRIES)
    : 1; // 降低总时长，避免多次长时间重试
  const timeout = process.env.OPENAI_TIMEOUT_MS
    ? Number(process.env.OPENAI_TIMEOUT_MS)
    : 180_000; // 适度放宽到 180s，提高成功率

  const llm = new ChatOpenAI({
    model,
    temperature,
    apiKey,
    maxRetries,
    timeout,
    streaming: true,
    configuration: process.env.OPENAI_BASE_URL ? { baseURL: process.env.OPENAI_BASE_URL } : undefined,
    ...(typeof maxTokens === 'number' && maxTokens > 0 ? { maxTokens } : {}),
    callbacks: options?.callbacks ? (Array.isArray(options.callbacks) ? options.callbacks : [options.callbacks]) : undefined,
  });

  return llm;
}

export async function runInnoxAgent(message: string, callbacks?: ReturnType<typeof CallbackManager.fromHandlers> | any[]) {
  const llm = createChatLLM({ callbacks });
  const prompt = ChatPromptTemplate.fromMessages([
    [
      'system',
      '你是INNOX交易助手，请用中文回答。可调用工具搜索股票、获取K线与指标。回答中给出清晰结论与简要理由。若问题很长，只保留最关键的要点作答。',
    ],
    ['human', '{input}'],
    ['placeholder', '{agent_scratchpad}'],
  ]);
  const registryTools = getRegisteredTools();
  const tools = [new SearchUSStocksTool(), new GetBarsByDateTool(), ...registryTools];
  const agent = await createOpenAIToolsAgent({ llm, tools, prompt });
  const executor = new AgentExecutor({ agent, tools, maxIterations: 4 });
  const result = await executor.invoke({ input: message });
  return String((result as any)?.output || '');
}

export async function runLLMPlain(input: string, callbacks?: ReturnType<typeof CallbackManager.fromHandlers> | any[]) {
  const llm = createChatLLM({ callbacks });
  const res = await llm.invoke(input);
  return String((res as any)?.content || '');
}

// 使用动态 OpenAPI 工具运行代理（直接传入已解析的 OpenAPI 规范对象）
export async function runAgentWithOpenAPITools(spec: any, userInput: string, callbacks?: ReturnType<typeof CallbackManager.fromHandlers> | any[]) {
  const llm = createChatLLM({ callbacks });
  const tools = buildLangChainToolsFromOpenAPI(spec);
  const prompt = ChatPromptTemplate.fromMessages([
    ['system', '你可以调用提供的工具来访问对应的HTTP API。除非必要，不要臆造参数；严格按照工具参数名称传参。尽量用中文简洁作答。'],
    ['human', '{input}'],
    ['placeholder', '{agent_scratchpad}'],
  ]);
  const agent = await createOpenAIToolsAgent({ llm, tools, prompt });
  const executor = new AgentExecutor({ agent, tools, maxIterations: 4 });
  const result = await executor.invoke({ input: userInput });
  return String((result as any)?.output || '');
}

// 使用 OpenAPI 文档 URL 运行代理（内部拉取并构建工具）
export async function runAgentWithOpenAPIToolsFromUrl(openApiUrl: string, userInput: string, callbacks?: ReturnType<typeof CallbackManager.fromHandlers> | any[]) {
  const spec = await loadOpenAPISchemaFromUrl(openApiUrl);
  return runAgentWithOpenAPITools(spec, userInput, callbacks);
}

// 在应用启动时调用，加载工具目录
export async function initializeLLMTools(dir?: string) {
  await initializeToolRegistryFromDir(dir);
} 