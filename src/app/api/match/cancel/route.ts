import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const { ticketId } = await req.json();

  if (!ticketId) {
    return NextResponse.json({ error: "ticketId required" }, { status: 400 });
  }

  await prisma.queueTicket.updateMany({
    where: { id: ticketId, status: "WAITING" },
    data: { status: "CANCELED" },
  });

  return NextResponse.json({ ok: true });
}
