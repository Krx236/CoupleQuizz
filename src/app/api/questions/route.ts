import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category');
    const userId = searchParams.get('userId');
    const coupleId = searchParams.get('coupleId');
    const limit = parseInt(searchParams.get('limit') || '20', 10);

    if (!coupleId || !userId) {
      return NextResponse.json({ error: 'coupleId and userId required' }, { status: 400 });
    }

    // Get IDs of questions already sent by this user in this couple
    const sentQuestions = await db.sentQuestion.findMany({
      where: {
        coupleId,
        senderId: userId,
      },
      select: { questionId: true },
    });

    const sentQuestionIds = new Set(sentQuestions.map((sq) => sq.questionId));

    // Build where clause
    const where: any = {};
    if (category && category !== 'all') {
      where.category = category;
    }
    // Exclude already-sent questions (SQLite compatible)
    const allQuestions = await db.question.findMany({
      where,
    });

    // Filter out already-sent and shuffle
    const available = allQuestions
      .filter((q) => !sentQuestionIds.has(q.id))
      .sort(() => Math.random() - 0.5)
      .slice(0, limit);

    return NextResponse.json({ questions: available });
  } catch (error) {
    console.error('Get questions error:', error);
    return NextResponse.json({ error: 'Failed to get questions' }, { status: 500 });
  }
}