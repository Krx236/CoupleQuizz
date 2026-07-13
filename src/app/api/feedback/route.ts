import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { sentQuestionId, feedback } = body; // feedback: 'liked' | 'disliked'

    if (!sentQuestionId || !feedback) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    if (!['liked', 'disliked'].includes(feedback)) {
      return NextResponse.json({ error: 'Invalid feedback' }, { status: 400 });
    }

    const updated = await db.sentQuestion.update({
      where: { id: sentQuestionId },
      data: {
        status: 'feedback_done',
        feedback,
      },
      include: {
        question: true,
        sender: { select: { id: true, name: true, avatar: true } },
        receiver: { select: { id: true, name: true, avatar: true } },
      },
    });

    return NextResponse.json({ sentQuestion: updated });
  } catch (error) {
    console.error('Feedback error:', error);
    return NextResponse.json({ error: 'Failed to give feedback' }, { status: 500 });
  }
}