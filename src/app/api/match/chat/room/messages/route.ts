import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const roomId = searchParams.get("roomId");
  const cursor = searchParams.get("cursor"); // message id cursor (optional)

  if (!roomId) return NextResponse.json({ error: "roomId required" }, { status: 400 });

  const take = 50;

  const messages = await prisma.message.findMany({
    where: { roomId },
    orderBy: { createdAt: "desc" },
    take,
    ...(cursor
      ? {
          cursor: { id: cursor },
          skip: 1,
        }
      : {}),
    select: {
      id: true,
      body: true,
      createdAt: true,
      senderId: true,
    },
  });

  return NextResponse.json({ messages: messages.reverse() });
}

export async function POST(req: Request) {
  const { roomId, sessionId, body } = await req.json();

  if (!roomId || !sessionId || !body?.trim()) {
    return NextResponse.json({ error: "roomId, sessionId, body required" }, { status: 400 });
  }

  const msg = await prisma.message.create({
    data: {
      roomId,
      senderId: sessionId,
      body: String(body).slice(0, 1000),
    },
    select: {
      id: true,
      body: true,
      createdAt: true,
      senderId: true,
    },
  });

  return NextResponse.json({ message: msg });
}
