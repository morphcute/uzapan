import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const roomId = searchParams.get("roomId");
  const sessionId = searchParams.get("sessionId");

  if (!roomId || !sessionId) {
    return NextResponse.json({ error: "roomId & sessionId required" }, { status: 400 });
  }

  const room = await prisma.room.findUnique({
    where: { id: roomId },
    include: {
      userA: { select: { id: true, nickname: true } },
      userB: { select: { id: true, nickname: true } },
    },
  });

  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });

  const me = room.userA.id === sessionId ? room.userA : room.userB;
  const peer = room.userA.id === sessionId ? room.userB : room.userA;

  return NextResponse.json({ me, peer });
}
