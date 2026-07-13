import { coupleSentQuestions, hydrateSent } from '@/lib/data'
import { NextRequest, NextResponse } from 'next/server'
export const runtime = 'nodejs'
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url); const userId = searchParams.get('userId'); const coupleId = searchParams.get('coupleId'); const type = searchParams.get('type') || 'received'
    if (!userId || !coupleId) return NextResponse.json({ error: 'userId and coupleId required' }, { status: 400 })
    let questions = await coupleSentQuestions(coupleId)
    if (type === 'received') questions = questions.filter((item) => item.receiverId === userId && item.status === 'pending')
    else if (type === 'sent_awaiting' || type === 'feedback_pending') questions = questions.filter((item) => item.senderId === userId && item.status === 'answered')
    else if (type === 'completed') questions = questions.filter((item) => (item.senderId === userId || item.receiverId === userId) && item.status === 'feedback_done')
    else if (type === 'my_sent') questions = questions.filter((item) => item.senderId === userId)
    else if (type !== 'all') return NextResponse.json({ error: 'Invalid type' }, { status: 400 })
    return NextResponse.json({ questions: await Promise.all(questions.map(hydrateSent)) })
  } catch (error) { console.error('Get inbox error:', error); return NextResponse.json({ error: 'Failed to get inbox' }, { status: 500 }) }
}
