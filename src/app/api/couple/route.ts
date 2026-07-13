import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';

// POST: Create a new couple (generates a join code)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { userName } = body;

    if (!userName || typeof userName !== 'string' || userName.trim().length === 0) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    // Generate a unique 6-character join code
    let joinCode: string;
    let exists = true;
    while (exists) {
      joinCode = randomUUID().slice(0, 6).toUpperCase();
      const couple = await db.couple.findUnique({ where: { joinCode } });
      exists = !!couple;
    }

    // Create couple and first user
    const couple = await db.couple.create({
      data: {
        joinCode: joinCode!,
        users: {
          create: {
            name: userName.trim(),
          },
        },
      },
      include: { users: true },
    });

    const user = couple.users[0];

    return NextResponse.json({
      user: { id: user.id, name: user.name, avatar: user.avatar, coupleId: couple.id },
      couple: { id: couple.id, joinCode: couple.joinCode },
      joinCode: couple.joinCode,
    });
  } catch (error) {
    console.error('Create couple error:', error);
    return NextResponse.json({ error: 'Failed to create couple' }, { status: 500 });
  }
}

// PUT: Join an existing couple
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const { userName, joinCode } = body;

    if (!userName || typeof userName !== 'string' || userName.trim().length === 0) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }
    if (!joinCode || typeof joinCode !== 'string') {
      return NextResponse.json({ error: 'Join code is required' }, { status: 400 });
    }

    const couple = await db.couple.findUnique({
      where: { joinCode: joinCode.toUpperCase() },
      include: { users: true },
    });

    if (!couple) {
      return NextResponse.json({ error: 'Code invalide. Vérifie et réessaie.' }, { status: 404 });
    }

    if (couple.users.length >= 2) {
      return NextResponse.json({ error: 'Ce salon est déjà complet (2 partenaires max).' }, { status: 400 });
    }

    const user = await db.user.create({
      data: {
        name: userName.trim(),
        coupleId: couple.id,
      },
    });

    return NextResponse.json({
      user: { id: user.id, name: user.name, avatar: user.avatar, coupleId: couple.id },
      couple: { id: couple.id, joinCode: couple.joinCode },
    });
  } catch (error) {
    console.error('Join couple error:', error);
    return NextResponse.json({ error: 'Failed to join couple' }, { status: 500 });
  }
}