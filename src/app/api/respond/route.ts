import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

// POST: Respond to a question (answer or veto)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { sentQuestionId, action, response } = body; // action: 'answer' | 'veto'

    if (!sentQuestionId || !action) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const updateData: any = {};

    if (action === 'veto') {
      updateData.status = 'vetoed';
    } else if (action === 'answer') {
      if (!response || response.trim().length === 0) {
        return NextResponse.json({ error: 'Response text is required' }, { status: 400 });
      }
      updateData.status = 'answered';
      updateData.response = response.trim();
    }

    const updated = await db.sentQuestion.update({
      where: { id: sentQuestionId },
      data: updateData,
      include: {
        question: true,
        sender: { select: { id: true, name: true, avatar: true } },
        receiver: { select: { id: true, name: true, avatar: true } },
      },
    });

    return NextResponse.json({ sentQuestion: updated });
  } catch (error) {
    console.error('Respond error:', error);
    return NextResponse.json({ error: 'Failed to respond' }, { status: 500 });
  }
}