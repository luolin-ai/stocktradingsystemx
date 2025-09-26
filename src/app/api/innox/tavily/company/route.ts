import { NextRequest, NextResponse } from 'next/server';
import { runCompanyResearchAgent } from '../../../../../../backend/ai/companyResearchAgent';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await runCompanyResearchAgent(body);
    return NextResponse.json({ success: true, data: result });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
  }
} 