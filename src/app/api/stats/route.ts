import { coupleSentQuestions, getQuestion } from '@/lib/data'
import { NextRequest, NextResponse } from 'next/server'
export const runtime = 'nodejs'
export async function GET(req: NextRequest) {
  try {
    const coupleId = new URL(req.url).searchParams.get('coupleId'); if (!coupleId) return NextResponse.json({ error: 'coupleId required' }, { status: 400 })
    const sent = await coupleSentQuestions(coupleId); const categoryCounts: Record<string, number> = {}
    await Promise.all(sent.map(async (item) => { const question = await getQuestion(item.questionId); if (question) categoryCounts[question.category] = (categoryCounts[question.category] || 0) + 1 }))
    const count = (predicate: (item: typeof sent[number]) => boolean) => sent.filter(predicate).length
    return NextResponse.json({ totalSent: sent.length, totalAnswered: count((item) => ['answered', 'feedback_done'].includes(item.status)), totalVetoed: count((item) => item.status === 'vetoed'), totalFeedbackDone: count((item) => item.status === 'feedback_done'), likedCount: count((item) => item.feedback === 'liked'), dislikedCount: count((item) => item.feedback === 'disliked'), categoryCounts, pendingForUser: 0 })
  } catch (error) { console.error('Stats error:', error); return NextResponse.json({ error: 'Failed to get stats' }, { status: 500 }) }
}
