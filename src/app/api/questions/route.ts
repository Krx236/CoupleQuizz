import { firestore, document } from '@/lib/firebase-admin'
import { coupleSentQuestions, QuestionRecord } from '@/lib/data'
import { NextRequest, NextResponse } from 'next/server'
export const runtime = 'nodejs'
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url); const category = searchParams.get('category'); const userId = searchParams.get('userId'); const coupleId = searchParams.get('coupleId'); const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '20', 10) || 20, 1), 100)
    if (!coupleId || !userId) return NextResponse.json({ error: 'coupleId and userId required' }, { status: 400 })
    const [sent, snapshot] = await Promise.all([coupleSentQuestions(coupleId), category && category !== 'all' ? firestore.collection('questions').where('category', '==', category).get() : firestore.collection('questions').get()])
    const used = new Set(sent.filter((item) => item.senderId === userId).map((item) => item.questionId))
    const questions = snapshot.docs.map((item) => document<QuestionRecord>(item)!).filter((item) => !used.has(item.id)).sort(() => Math.random() - 0.5).slice(0, limit)
    return NextResponse.json({ questions })
  } catch (error) { console.error('Get questions error:', error); return NextResponse.json({ error: 'Failed to get questions' }, { status: 500 }) }
}
