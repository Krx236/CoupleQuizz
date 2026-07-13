import { firestore, now } from '@/lib/firebase-admin'
import { getSent, hydrateSent } from '@/lib/data'
import { NextRequest, NextResponse } from 'next/server'
export const runtime = 'nodejs'
export async function POST(req: NextRequest) {
  try {
    const { questionId, coupleId, senderId, receiverId } = await req.json()
    if (!questionId || !coupleId || !senderId || !receiverId) return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    const ref = firestore.collection('sentQuestions').doc(); const createdAt = now()
    await ref.set({ questionId, coupleId, senderId, receiverId, status: 'pending', createdAt, updatedAt: createdAt })
    return NextResponse.json({ sentQuestion: await hydrateSent((await getSent(ref.id))!) })
  } catch (error) { console.error('Send question error:', error); return NextResponse.json({ error: 'Failed to send question' }, { status: 500 }) }
}
