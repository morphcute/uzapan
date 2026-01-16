import { prisma } from "./prisma";
import { Gender, Interest } from "@prisma/client";

function interestAcceptsGender(interest: Interest, gender: Gender) {
  if (interest === "ALL") return true;
  if (gender === "UNKNOWN") return false;
  if (interest === "MALE") return gender === "MALE";
  if (interest === "FEMALE") return gender === "FEMALE";
  return false;
}

export async function createAndTryMatch(params: {
  nickname: string;
  gender: Gender;
  interest: Interest;
}) {
  const nickname = params.nickname.trim().slice(0, 24);

  return prisma.$transaction(async (tx) => {
    // Create session + waiting ticket
    const me = await tx.userSession.create({
      data: { nickname, gender: params.gender },
    });

    const myTicket = await tx.queueTicket.create({
      data: {
        userId: me.id,
        interest: params.interest,
        status: "WAITING",
      },
    });

    // Find a compatible opponent ticket (random) with row lock
    // Compatibility means:
    // 1) Opponent interest accepts my gender
    // 2) My interest accepts opponent gender
    // 3) Both are WAITING
    const opponents = await tx.$queryRaw<
      Array<{
        id: string;
        userId: string;
        interest: Interest;
        gender: Gender;
      }>
    >`
      SELECT
        qt."id",
        qt."userId",
        qt."interest",
        us."gender"
      FROM "QueueTicket" qt
      JOIN "UserSession" us ON us."id" = qt."userId"
      WHERE
        qt."status" = 'WAITING'
        AND qt."id" <> ${myTicket.id}
        AND (
          qt."interest" = 'ALL'
          OR (qt."interest" = 'MALE' AND ${params.gender} = 'MALE')
          OR (qt."interest" = 'FEMALE' AND ${params.gender} = 'FEMALE')
        )
        AND (
          ${params.interest} = 'ALL'
          OR (${params.interest} = 'MALE' AND us."gender" = 'MALE')
          OR (${params.interest} = 'FEMALE' AND us."gender" = 'FEMALE')
        )
        AND NOT (
          us."gender" = 'UNKNOWN' AND ${params.interest} <> 'ALL'
        )
        AND NOT (
          ${params.gender} = 'UNKNOWN' AND qt."interest" <> 'ALL'
        )
      ORDER BY random()
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    `;

    const opp = opponents[0];

    // No opponent found; stay in queue
    if (!opp) {
      return {
        matched: false as const,
        sessionId: me.id,
        ticketId: myTicket.id,
      };
    }

    // Double-check in JS too (extra safety)
    if (
      !interestAcceptsGender(opp.interest, params.gender) ||
      !interestAcceptsGender(params.interest, opp.gender)
    ) {
      return {
        matched: false as const,
        sessionId: me.id,
        ticketId: myTicket.id,
      };
    }

    // Create room and mark both tickets matched
    const room = await tx.room.create({
      data: {
        userAId: me.id,
        userBId: opp.userId,
      },
    });

    await tx.queueTicket.update({
      where: { id: myTicket.id },
      data: { status: "MATCHED", roomId: room.id },
    });

    await tx.queueTicket.update({
      where: { id: opp.id },
      data: { status: "MATCHED", roomId: room.id },
    });

    return {
      matched: true as const,
      sessionId: me.id,
      roomId: room.id,
    };
  });
}
