import { firestore, document } from '@/lib/firebase-admin'
import { NextRequest, NextResponse } from 'next/server'
export const runtime = 'nodejs'
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url); const coupleId = searchParams.get('coupleId'); const userId = searchParams.get('userId')
    if (!coupleId || !userId) return NextResponse.json({ error: 'coupleId and userId required' }, { status: 400 })
    const users = await firestore.collection('users').where('coupleId', '==', coupleId).get()
    const partner = users.docs.map((item) => document<{ id: string; name: string; avatar: string; isConnected?: boolean }>(item)!).find((user) => user.id !== userId)
    return NextResponse.json({ partner: partner ? { id: partner.id, name: partner.name, avatar: partner.avatar, isConnected: partner.isConnected !== false } : null })
  } catch (error) { console.error('Get partner error:', error); return NextResponse.json({ error: 'Failed to get partner' }, { status: 500 }) }
}
