import { hydrateSent, updateSent } from '@/lib/data'
import { NextRequest, NextResponse } from 'next/server'
export const runtime = 'nodejs'
export async function POST(req: NextRequest) {
  try {
    const { sentQuestionId, feedback } = await req.json()
    if (!sentQuestionId || !['liked', 'disliked'].includes(feedback)) return NextResponse.json({ error: 'Missing or invalid fields' }, { status: 400 })
    const updated = await updateSent(sentQuestionId, { status: 'feedback_done', feedback })
    if (!updated) return NextResponse.json({ error: 'Question not found' }, { status: 404 })
    return NextResponse.json({ sentQuestion: await hydrateSent(updated) })
  } catch (error) { console.error('Feedback error:', error); return NextResponse.json({ error: 'Failed to give feedback' }, { status: 500 }) }
}
