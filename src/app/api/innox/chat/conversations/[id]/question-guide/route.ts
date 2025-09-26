import { NextRequest, NextResponse } from 'next/server';
import { withDatabase } from '../../../../../../../../backend/middleware/database';
import { requireUserId } from '../../../../../../../../backend/auth/verify';
import Conversation from '../../../../../../../../backend/models/Conversation';
import Message from '../../../../../../../../backend/models/Message';
import { nfCreateQuestionGuide } from '@/utils/api/nextflowAgent';

export const runtime = 'nodejs';

function extractConvId(url: string): string | null {
	try {
		const path = new URL(url).pathname;
		const m = path.match(/\/conversations\/([^/]+)\/question-guide/i);
		return m ? decodeURIComponent(m[1]) : null;
	} catch { return null; }
}

function isValidObjectId(id: string): boolean {
	return /^[0-9a-fA-F]{24}$/.test(id);
}

function isZhHant(req: NextRequest, explicit?: string) {
	const lang = (explicit || '').toLowerCase();
	if (lang.includes('zh-hant') || lang.includes('zh_tw') || lang.includes('zh-hk')) return true;
	const al = (req.headers.get('accept-language') || '').toLowerCase();
	return al.includes('zh-hant') || al.includes('zh-tw') || al.includes('zh-hk');
}

async function buildLocalFallback(convId: string, userId: string, useHant: boolean, useEn?: boolean): Promise<string[]> {
	try {
		const last = await (Message as any)
			.find({ convId, userId })
			.sort({ createdAt: -1 })
			.limit(6)
			.lean();
		const lastUser = (last || []).find((m: any) => m.role === 'user');
		const topic = String(lastUser?.content?.text || '').slice(0, 30) || '';
		const base = topic ? `${topic}` : '';
		if (useHant) {
			return [
				base ? `繼續聊「${base}」` : '繼續這個話題',
				base ? '請用要點總結以上重點，並提出下一步建議' : '總結以上重點並提出下一步建議',
				base ? `給出與「${base}」相關的三個可執行計劃` : '給出三個可執行的下一步計劃',
				'用要點列出本次對話的關鍵結論',
				'還有哪些相關資料值得我進一步查看？',
			];
		}
    if (useEn) {
      return [
        base ? `Continue discussing "${base}"` : 'Continue this topic',
        'Summarize key points above and provide next-step suggestions',
        base ? `Give three actionable plans related to "${base}"` : 'Give three actionable next-step plans',
        'List key conclusions from this conversation in bullet points',
        'What other related materials should I look into next?',
      ];
    }
		return [
			base ? `继续聊「${base}」` : '继续这个话题',
			base ? `帮我总结上面的要点并给出下一步建议` : '总结上面的要点并给出下一步建议',
			base ? `给出与「${base}」相关的三个可执行计划` : '给出三个可执行的下一步计划',
			'用要点列出本次对话的关键结论',
			'还有哪些相关资料值得我进一步查看？',
		];
	} catch { return useHant ? ['繼續這個話題', '總結要點與結論', '給出下一步建議'] : (useEn ? ['Continue this topic','Summarize key points and conclusions','Give next-step suggestions'] : ['继续这个话题', '总结要点与结论', '给出下一步建议']); }
}

export const POST = withDatabase({})(async (req: NextRequest) => {
	try {
		const userId = await requireUserId(req);
		const convId = extractConvId(req.url);
		if (!convId) return NextResponse.json({ success: false, error: '缺少会话ID' }, { status: 400 });
		if (!isValidObjectId(convId)) return NextResponse.json({ success: false, error: '会话ID格式不正确' }, { status: 400 });
		const conv = await (Conversation as any).findOne({ _id: convId, userId, status: { $ne: 'deleted' } }).lean();
		if (!conv) return NextResponse.json({ success: false, error: '会话不存在' }, { status: 404 });

		const body = await req.json().catch(()=>({}));
		const appId = String(body?.appId || process.env.NEXTFLOW_APP_ID || '');
		if (!appId) return NextResponse.json({ success: false, error: '缺少 appId' }, { status: 400 });
		const questionGuide = body?.questionGuide && typeof body.questionGuide === 'object' ? body.questionGuide : { open: true };
		const lang = String(body?.lang || '');
		const useHant = isZhHant(req, lang);
		const useEn = lang.toLowerCase().startsWith('en');
		if (useHant) {
			// 强化上游提示語
			questionGuide.customPrompt = String(questionGuide.customPrompt || '') || '請使用繁體中文輸出建議問題，基於最近六輪對話生成3-6條「猜你想問」。';
		}
    if (useEn) {
      questionGuide.customPrompt = String(questionGuide.customPrompt || '') || 'Please output suggestions in English. Generate 3-6 "You may ask" questions based on the last six turns.';
    }

		try {
			const r = await nfCreateQuestionGuide({ appId, chatId: String(convId), questionGuide });
			let questions = (r as any)?.data?.questions || [];
			if (!Array.isArray(questions) || questions.length === 0) {
				questions = await buildLocalFallback(convId, userId, useHant, useEn);
			}
			return NextResponse.json({ success: true, data: { questions } });
		} catch (err: any) {
			const msg = String(err?.message || err || '');
			if (msg.includes('HTTP 404') || /404/.test(msg)) {
				const questions = await buildLocalFallback(convId, userId, useHant, useEn);
				return NextResponse.json({ success: true, data: { questions } });
			}
			throw err;
		}
	} catch (e: any) {
		const status = String(e?.message || e).includes('Unauthorized') ? 401 : 500;
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status });
	}
}); 