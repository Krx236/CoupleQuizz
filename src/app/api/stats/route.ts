import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const coupleId = searchParams.get('coupleId');

    if (!coupleId) {
      return NextResponse.json({ error: 'coupleId required' }, { status: 400 });
    }

    const [totalSent, totalAnswered, totalVetoed, totalFeedbackDone, likedCount, dislikedCount] =
      await Promise.all([
        db.sentQuestion.count({ where: { coupleId } }),
        db.sentQuestion.count({ where: { coupleId, status: { in: ['answered', 'feedback_done'] } } }),
        db.sentQuestion.count({ where: { coupleId, status: 'vetoed' } }),
        db.sentQuestion.count({ where: { coupleId, status: 'feedback_done' } }),
        db.sentQuestion.count({ where: { coupleId, feedback: 'liked' } }),
        db.sentQuestion.count({ where: { coupleId, feedback: 'disliked' } }),
      ]);

    // Category breakdown
    const categoryStats = await db.sentQuestion.groupBy({
      by: ['questionId'],
      where: { coupleId },
    });

    // Get most used categories
    const sentWithQuestions = await db.sentQuestion.findMany({
      where: { coupleId },
      include: { question: true },
    });

    const categoryCounts: Record<string, number> = {};
    for (const sq of sentWithQuestions) {
      const cat = sq.question.category;
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    }

    return NextResponse.json({
      totalSent,
      totalAnswered,
      totalVetoed,
      totalFeedbackDone,
      likedCount,
      dislikedCount,
      categoryCounts,
      pendingForUser: 0, // Will be computed client-side
    });
  } catch (error) {
    console.error('Stats error:', error);
    return NextResponse.json({ error: 'Failed to get stats' }, { status: 500 });
  }
}