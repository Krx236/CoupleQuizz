import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

const ALL_ACHIEVEMENTS = [
  { key: 'first_question', title: 'Première question', emoji: '🎯', description: 'Envoie ta première question' },
  { key: 'first_response', title: 'Première réponse', emoji: '💬', description: 'Réponds à ta première question' },
  { key: 'first_feedback', title: 'Premier feedback', emoji: '👍', description: 'Donne ton premier feedback' },
  { key: 'streak_3', title: 'Série de 3', emoji: '🔥', description: 'Série de 3 jours consécutifs' },
  { key: 'streak_7', title: 'Semaine parfaite', emoji: '⭐', description: 'Série de 7 jours consécutifs' },
  { key: 'questions_10', title: 'Curieux', emoji: '🧠', description: '10 questions envoyées' },
  { key: 'questions_50', title: 'Explorateur', emoji: '🗺️', description: '50 questions envoyées' },
  { key: 'all_categories', title: 'Complet', emoji: '🌈', description: 'Utilise les 7 catégories' },
  { key: 'perfect_feedback', title: 'Parfait', emoji: '💯', description: '10 feedbacks positifs reçus' },
  { key: 'veteran', title: 'Vétéran', emoji: '🏆', description: '100 échanges complétés' },
] as const;

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const coupleId = searchParams.get('coupleId');

    if (!coupleId) {
      return NextResponse.json({ error: 'coupleId required' }, { status: 400 });
    }

    const unlocked = await db.achievement.findMany({
      where: { coupleId },
      orderBy: { unlockedAt: 'asc' },
    });

    const unlockedKeys = new Set(unlocked.map((a) => a.key));

    const achievements = ALL_ACHIEVEMENTS.map((def) => ({
      ...def,
      unlocked: unlockedKeys.has(def.key),
      unlockedAt: unlocked.find((a) => a.key === def.key)?.unlockedAt || null,
    }));

    return NextResponse.json({
      achievements,
      totalUnlocked: unlockedKeys.size,
      total: ALL_ACHIEVEMENTS.length,
    });
  } catch (error) {
    console.error('Achievements GET error:', error);
    return NextResponse.json({ error: 'Failed to get achievements' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { coupleId } = body;

    if (!coupleId) {
      return NextResponse.json({ error: 'coupleId required' }, { status: 400 });
    }

    const existing = await db.achievement.findMany({
      where: { coupleId },
    });
    const existingKeys = new Set(existing.map((a) => a.key));

    // Gather stats
    const [totalSent, totalAnswered, totalFeedbackDone, likedCount] = await Promise.all([
      db.sentQuestion.count({ where: { coupleId } }),
      db.sentQuestion.count({ where: { coupleId, status: { in: ['answered', 'feedback_done'] } } }),
      db.sentQuestion.count({ where: { coupleId, status: 'feedback_done' } }),
      db.sentQuestion.count({ where: { coupleId, feedback: 'liked' } }),
    ]);

    // Category breakdown
    const sentWithQuestions = await db.sentQuestion.findMany({
      where: { coupleId },
      include: { question: { select: { category: true } } },
    });
    const categoriesUsed = new Set(sentWithQuestions.map((sq) => sq.question.category));

    // Check streak from localStorage is client-side, so we use a simple heuristic:
    // count days with activity
    const activityDays = new Set(
      sentWithQuestions.map((sq) => new Date(sq.createdAt).toDateString())
    );
    // Streak: count consecutive days from today backwards
    const sortedDays = Array.from(activityDays)
      .map((d) => new Date(d))
      .sort((a, b) => b.getTime() - a.getTime());
    let streak = 0;
    const today = new Date();
    for (let i = 0; i < 365; i++) {
      const checkDate = new Date(today);
      checkDate.setDate(checkDate.getDate() - i);
      if (activityDays.has(checkDate.toDateString())) {
        streak++;
      } else if (i === 0) {
        // Today might not have activity yet, check yesterday
        continue;
      } else {
        break;
      }
    }

    // Newly unlocked achievements
    const newlyUnlocked: typeof ALL_ACHIEVEMENTS = [];

    const checks: Record<string, boolean> = {
      first_question: totalSent >= 1,
      first_response: totalAnswered >= 1,
      first_feedback: totalFeedbackDone >= 1,
      streak_3: streak >= 3,
      streak_7: streak >= 7,
      questions_10: totalSent >= 10,
      questions_50: totalSent >= 50,
      all_categories: categoriesUsed.size >= 7,
      perfect_feedback: likedCount >= 10,
      veteran: totalSent >= 100,
    };

    for (const [key, shouldUnlock] of Object.entries(checks)) {
      if (shouldUnlock && !existingKeys.has(key)) {
        await db.achievement.create({
          data: { coupleId, key },
        });
        const def = ALL_ACHIEVEMENTS.find((a) => a.key === key);
        if (def) newlyUnlocked.push(def);
      }
    }

    return NextResponse.json({
      newlyUnlocked,
      totalUnlocked: existingKeys.size + newlyUnlocked.length,
    });
  } catch (error) {
    console.error('Achievements POST error:', error);
    return NextResponse.json({ error: 'Failed to check achievements' }, { status: 500 });
  }
}