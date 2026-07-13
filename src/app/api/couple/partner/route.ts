import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const coupleId = searchParams.get('coupleId');
    const userId = searchParams.get('userId');

    if (!coupleId || !userId) {
      return NextResponse.json({ error: 'coupleId and userId required' }, { status: 400 });
    }

    const partner = await db.user.findFirst({
      where: {
        coupleId,
        id: { not: userId },
      },
      select: { id: true, name: true, avatar: true },
    });

    return NextResponse.json({ partner });
  } catch (error) {
    console.error('Get partner error:', error);
    return NextResponse.json({ error: 'Failed to get partner' }, { status: 500 });
  }
}