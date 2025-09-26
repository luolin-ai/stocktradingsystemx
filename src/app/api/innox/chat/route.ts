import { NextRequest, NextResponse } from 'next/server';
import { withDatabase } from '../../../../../backend/middleware/database';
import ChatSession from '../../../../../backend/models/ChatSession';
import { UserModel } from '../../../../../backend/models/UserModel';
import jwt from 'jsonwebtoken';
import { isValidObjectId } from 'mongoose';
import type { Model } from 'mongoose';
import type { IChatSession } from '../../../../../backend/models/ChatSession';

// 断言成具体模型类型
const ChatSessionModel = ChatSession as unknown as Model<IChatSession>;

// LangChain 统一入口
import { CallbackManager } from '@langchain/core/callbacks/manager';
import { runInnoxAgent } from '../../../../../backend/services/LLMService';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
const INNOX_DEBUG = String(process.env.INNOX_DEBUG || '0') === '1';
const DEFAULT_SYSTEM_PROMPT = '請嚴格鏡像用戶語言與文字：若為繁體中文，用繁體作答；若為簡體中文，用簡體作答；若為英文，用英文作答。不要解釋此規則。';

function mkReqId() {
  return `${Date.now().toString(36)}-${Math.random().toString(16).slice(2, 8)}`;
}
function trunc(s: any, n = 300) {
  const str = typeof s === 'string' ? s : JSON.stringify(s);
  return str.length > n ? `${str.slice(0, n)}…(${str.length})` : str;
}
function now() { return Date.now(); }
function log(reqId: string, phase: string, msg: string, extra?: Record<string, any>) {
  if (!INNOX_DEBUG) return;
  const base = `[INNOX][${reqId}][${phase}]`;
  if (extra) console.info(base, msg, extra); else console.info(base, msg);
}

function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  const token = authHeader?.replace('Bearer ', '');
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    return decoded.userId as string;
  } catch {
    return null;
  }
}

function isIdentityOrModelQuery(text: string): boolean {
  const q = (text || '').toLowerCase();
  const patterns = [
    /你是(?:谁|谁啊|什么)/i,
    /你用的?(?:什么)?模型/i,
    /你是gpt\s*几/i,
    /what\s+model\s+are\s+you/i,
    /which\s+model\s+do\s+you\s+use/i,
    /who\s+are\s+you/i,
    /are\s+you\s+gpt/i,
    /模型是啥/i,
  ];
  return patterns.some((re) => re.test(q));
}

// POST /api/innox/chat
// body: { message: string, sessionId?: string }
async function handler(req: NextRequest) {
  const reqId = mkReqId();
  const t0 = now();
  try {
    log(reqId, 'START', 'incoming request');
    if (req.method !== 'POST') {
      return NextResponse.json({ success: false, error: 'Method not allowed' }, { status: 405 });
    }

    const userId = getUserIdFromRequest(req);
    if (!userId) {
      log(reqId, 'AUTH', 'unauthorized');
      return NextResponse.json({ success: false, error: '未授权' }, { status: 401 });
    }

    const user = await UserModel.findById(userId);
    if (!user) {
      log(reqId, 'AUTH', 'user not found', { userId });
      return NextResponse.json({ success: false, error: '用户不存在' }, { status: 404 });
    }

    const { message, sessionId } = await req.json();
    log(reqId, 'INPUT', 'payload', { sessionId, message: trunc(message, 200) });
    if (!message || typeof message !== 'string') {
      return NextResponse.json({ success: false, error: '缺少 message' }, { status: 400 });
    }

    // load or create session
    const tLoad0 = now();
    let session = null as any;
    if (sessionId && typeof sessionId === 'string' && isValidObjectId(sessionId)) {
      session = await ChatSessionModel.findById(sessionId);
      log(reqId, 'SESSION', session ? 'session loaded' : 'session missing', { sessionId });
    }
    if (!session) {
      session = new ChatSession({ userId, title: '新对话', messages: [] });
      await session.save();
      log(reqId, 'SESSION', 'session created', { newId: session.id });
    }
    log(reqId, 'SESSION', 'load/create done', { ms: now() - tLoad0 });

    // append user message
    session.messages.push({ role: 'user', content: message });

    // Identity/Model question interception
    if (isIdentityOrModelQuery(message)) {
      const fixed = '我是一个基于gpt-5技术的AI助手，在Cursor IDE环境中工作，随时为您提供专业支持。你问的是：""';
      session.messages.push({ role: 'assistant', content: fixed });
      await session.save();
      log(reqId, 'FASTPATH', 'identity reply');
      return NextResponse.json({
        success: true,
        data: {
          sessionId: session.id,
          reply: fixed,
          messages: session.messages.slice(-20),
        },
      });
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ success: false, error: '缺少 OPENAI_API_KEY' }, { status: 500 });
    }

    // 准备历史与回调
    const historyAsString = session.messages
      .slice(-6)
      .map((m) => `${m.role}: ${m.content?.slice(0, 800)}`)
      .join('\n');

    const systemPrompt = process.env.COPILOT_SYSTEM_PROMPT || DEFAULT_SYSTEM_PROMPT;
    const localeHint = req.headers.get('accept-language') || '';

    const inputForAgent = `系統規則：${systemPrompt}（用戶語言提示: ${localeHint}）\n\n以下是最近對話歷史（供參考，可忽略冗餘）：\n${historyAsString}\n\n用戶問題：\n${message}`;

    const callbacks = CallbackManager.fromHandlers({
      handleLLMStart: async (_lc, prompts) => log(reqId, 'LLM-START', `prompts=${prompts.length}`, { prompt0: trunc(prompts?.[0], 400) }),
      handleLLMEnd: async (out) => log(reqId, 'LLM-END', 'tokens', out?.llmOutput as any),
      handleLLMError: async (err) => log(reqId, 'LLM-ERR', String(err)),
      handleToolStart: async (tool, input) => log(reqId, 'TOOL-START', tool.name, { input: trunc(input, 300) }),
      handleToolEnd: async (output, tool) => log(reqId, 'TOOL-END', (tool as any)?.name || 'tool', { output: trunc(output, 300) }),
      handleToolError: async (err, tool) => log(reqId, 'TOOL-ERR', (tool as any)?.name || 'tool', { err: String(err) }),
    });

    log(reqId, 'AGENT', 'invoke', { historyLen: session.messages.length, usedHistoryLen: 6, input: trunc(message, 400) });
    const tInvoke0 = now();
    const reply = await runInnoxAgent(inputForAgent, [callbacks]);
    log(reqId, 'AGENT', 'done', { ms: now() - tInvoke0 });

    // persist assistant message
    session.messages.push({ role: 'assistant', content: reply });
    await session.save();

    log(reqId, 'END', 'success', { totalMs: now() - t0, replyLen: reply.length });
    return NextResponse.json({
      success: true,
      data: {
        sessionId: session.id,
        reply,
        messages: session.messages.slice(-20),
      },
    });
  } catch (error) {
    const e: any = error;
    log(reqId, 'ERROR', String(e?.message || e));
    const msg = e?.lc_error_code === 'MODEL_AUTHENTICATION' || e?.status === 401
      ? 'OpenAI认证失败，请检查OPENAI_API_KEY'
      : e?.lc_error_code === 'MODEL_RATE_LIMIT' || e?.status === 429
      ? '模型限流/超配额：请求过大或超出速率限制，请缩短问题或稍后再试'
      : e?.name === 'TimeoutError' || /timed out/i.test(String(e?.message))
      ? 'LLM请求超时：请缩短问题或稍后再试'
      : '服务器错误';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export const POST = withDatabase({})(handler); 