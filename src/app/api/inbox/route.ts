import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');
    const coupleId = searchParams.get('coupleId');
    const type = searchParams.get('type') || 'received'; // 'received' | 'sent' | 'feedback_pending'

    if (!userId || !coupleId) {
      return NextResponse.json({ error: 'userId and coupleId required' }, { status: 400 });
    }

    let where: any = { coupleId };

    if (type === 'received') {
      where.receiverId = userId;
      where.status = { in: ['pending'] };
    } else if (type === 'sent_awaiting') {
      where.senderId = userId;
      where.status = { in: ['answered'] };
    } else if (type === 'feedback_pending') {
      where.senderId = userId;
      where.status = { in: ['answered'] };
    } else if (type === 'completed') {
      where.OR = [
        { senderId: userId, status: 'feedback_done' },
        { receiverId: userId, status: 'feedback_done' },
      ];
    } else if (type === 'all') {
      where.OR = [{ senderId: userId }, { receiverId: userId }];
    } else if (type === 'my_sent') {
      where.senderId = userId;
    }

    const sentQuestions = await db.sentQuestion.findMany({
      where,
      include: {
        question: true,
        sender: { select: { id: true, name: true, avatar: true } },
        receiver: { select: { id: true, name: true, avatar: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ questions: sentQuestions });
  } catch (error) {
    console.error('Get inbox error:', error);
    return NextResponse.json({ error: 'Failed to get inbox' }, { status: 500 });
  }
}