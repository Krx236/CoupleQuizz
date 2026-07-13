import { hydrateSent, updateSent } from '@/lib/data'
import { NextRequest, NextResponse } from 'next/server'
export const runtime = 'nodejs'
export async function POST(req: NextRequest) {
  try {
    const { sentQuestionId, action, response } = await req.json()
    if (!sentQuestionId || !action || !['answer', 'veto'].includes(action)) return NextResponse.json({ error: 'Missing or invalid fields' }, { status: 400 })
    if (action === 'answer' && (!response || !response.trim())) return NextResponse.json({ error: 'Response text is required' }, { status: 400 })
    const updated = await updateSent(sentQuestionId, action === 'veto' ? { status: 'vetoed' } : { status: 'answered', response: response.trim() })
    if (!updated) return NextResponse.json({ error: 'Question not found' }, { status: 404 })
    return NextResponse.json({ sentQuestion: await hydrateSent(updated) })
  } catch (error) { console.error('Respond error:', error); return NextResponse.json({ error: 'Failed to respond' }, { status: 500 }) }
}
