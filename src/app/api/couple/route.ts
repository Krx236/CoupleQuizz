import { firestore, document, now } from '@/lib/firebase-admin'
import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const { userName } = await req.json()
    if (!userName || typeof userName !== 'string' || !userName.trim()) return NextResponse.json({ error: 'Name is required' }, { status: 400 })
    let joinCode = ''
    do { joinCode = crypto.randomUUID().slice(0, 6).toUpperCase() } while (!(await firestore.collection('couples').where('joinCode', '==', joinCode).limit(1).get()).empty)
    const coupleRef = firestore.collection('couples').doc()
    const userRef = firestore.collection('users').doc()
    const createdAt = now()
    await firestore.batch().set(coupleRef, { joinCode, createdAt, updatedAt: createdAt }).set(userRef, { name: userName.trim(), avatar: '', coupleId: coupleRef.id, isConnected: true, lastSeenAt: createdAt, createdAt, updatedAt: createdAt }).commit()
    return NextResponse.json({ user: { id: userRef.id, name: userName.trim(), avatar: '', coupleId: coupleRef.id }, couple: { id: coupleRef.id, joinCode }, joinCode })
  } catch (error) { console.error('Create couple error:', error); return NextResponse.json({ error: 'Failed to create couple' }, { status: 500 }) }
}

export async function PUT(req: NextRequest) {
  try {
    const { userName, joinCode } = await req.json()
    if (!userName || typeof userName !== 'string' || !userName.trim()) return NextResponse.json({ error: 'Name is required' }, { status: 400 })
    if (!joinCode || typeof joinCode !== 'string') return NextResponse.json({ error: 'Join code is required' }, { status: 400 })
    const match = await firestore.collection('couples').where('joinCode', '==', joinCode.toUpperCase()).limit(1).get()
    if (match.empty) return NextResponse.json({ error: 'Code invalide. Vérifie et réessaie.' }, { status: 404 })
    const couple = document<{ id: string; joinCode: string }>(match.docs[0])!
    const users = await firestore.collection('users').where('coupleId', '==', couple.id).get()
    if (users.size >= 2) return NextResponse.json({ error: 'Ce salon est déjà complet (2 partenaires max).' }, { status: 400 })
    const userRef = firestore.collection('users').doc(); const createdAt = now()
    await userRef.set({ name: userName.trim(), avatar: '', coupleId: couple.id, isConnected: true, lastSeenAt: createdAt, createdAt, updatedAt: createdAt })
    return NextResponse.json({ user: { id: userRef.id, name: userName.trim(), avatar: '', coupleId: couple.id }, couple })
  } catch (error) { console.error('Join couple error:', error); return NextResponse.json({ error: 'Failed to join couple' }, { status: 500 }) }
}
