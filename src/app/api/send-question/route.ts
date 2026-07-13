import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { questionId, coupleId, senderId, receiverId } = body;

    if (!questionId || !coupleId || !senderId || !receiverId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const sentQuestion = await db.sentQuestion.create({
      data: {
        questionId,
        coupleId,
        senderId,
        receiverId,
        status: 'pending',
      },
      include: {
        question: true,
        sender: { select: { id: true, name: true, avatar: true } },
        receiver: { select: { id: true, name: true, avatar: true } },
      },
    });

    return NextResponse.json({ sentQuestion });
  } catch (error) {
    console.error('Send question error:', error);
    return NextResponse.json({ error: 'Failed to send question' }, { status: 500 });
  }
}