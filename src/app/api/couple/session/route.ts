import { firestore, now } from '@/lib/firebase-admin'
import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'

async function updateConnection(req: NextRequest, isConnected: boolean) {
  const { userId, coupleId } = await req.json()
  if (!userId || !coupleId) return NextResponse.json({ error: 'userId and coupleId required' }, { status: 400 })
  const ref = firestore.collection('users').doc(userId)
  const user = await ref.get()
  if (!user.exists || user.data()?.coupleId !== coupleId) return NextResponse.json({ error: 'User not found' }, { status: 404 })
  await ref.update({ isConnected, lastSeenAt: now(), updatedAt: now() })
  return NextResponse.json({ ok: true })
}

export async function POST(req: NextRequest) {
  try { return await updateConnection(req, true) } catch (error) { console.error('Session reconnect error:', error); return NextResponse.json({ error: 'Failed to update session' }, { status: 500 }) }
}

export async function DELETE(req: NextRequest) {
  try { return await updateConnection(req, false) } catch (error) { console.error('Session disconnect error:', error); return NextResponse.json({ error: 'Failed to update session' }, { status: 500 }) }
}
