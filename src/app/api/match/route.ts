import { NextResponse } from "next/server";
import { Gender, Interest } from "@prisma/client";
import { createAndTryMatch } from "@/lib/match";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);

  const nickname = String(body?.nickname ?? "");
  const gender = body?.gender as Gender;
  const interest = body?.interest as Interest;

  const allowedGender = new Set<Gender>(["MALE", "FEMALE", "OTHER", "UNKNOWN"]);
  const allowedInterest = new Set<Interest>(["MALE", "FEMALE", "ALL"]);

  if (!nickname || nickname.trim().length < 2) {
    return NextResponse.json({ error: "Nickname too short" }, { status: 400 });
  }
  if (!allowedGender.has(gender)) {
    return NextResponse.json({ error: "Invalid gender" }, { status: 400 });
  }
  if (!allowedInterest.has(interest)) {
    return NextResponse.json({ error: "Invalid interest" }, { status: 400 });
  }

  const result = await createAndTryMatch({
    nickname,
    gender,
    interest,
  });

  return NextResponse.json(result);
}
