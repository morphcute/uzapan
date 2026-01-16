"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";

type Gender = "MALE" | "FEMALE" | "OTHER" | "UNKNOWN";
type Interest = "MALE" | "FEMALE" | "ALL";

export default function HomePage() {
  const router = useRouter();

  const [nickname, setNickname] = useState("");
  const [gender, setGender] = useState<Gender>("UNKNOWN");
  const [interest, setInterest] = useState<Interest>("ALL");

  const [isMatching, setIsMatching] = useState(false);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const pollRef = useRef<number | null>(null);

  const canMatch = useMemo(() => nickname.trim().length >= 2, [nickname]);

  useEffect(() => {
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, []);

  async function startMatch() {
    if (!canMatch) return;

    setIsMatching(true);

    const res = await fetch("/api/match", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nickname, gender, interest }),
    });

    const data = await res.json();

    if (!res.ok) {
      setIsMatching(false);
      alert(data?.error ?? "Match failed");
      return;
    }

    // Save sessionId locally (simple anonymous identity)
    localStorage.setItem("anon_session_id", data.sessionId);

    if (data.matched) {
      router.push(`/chat/${data.roomId}`);
      return;
    }

    setTicketId(data.ticketId);

    // Poll for match status
    pollRef.current = window.setInterval(async () => {
      const st = await fetch(`/api/match/status?ticketId=${encodeURIComponent(data.ticketId)}`);
      const sdata = await st.json();
      if (sdata.status === "MATCHED" && sdata.roomId) {
        if (pollRef.current) window.clearInterval(pollRef.current);
        router.push(`/chat/${sdata.roomId}`);
      }
      if (sdata.status === "CANCELED") {
        if (pollRef.current) window.clearInterval(pollRef.current);
        setIsMatching(false);
        setTicketId(null);
      }
    }, 1200);
  }

  async function cancelMatch() {
    if (!ticketId) return;
    await fetch("/api/match/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticketId }),
    });
    if (pollRef.current) window.clearInterval(pollRef.current);
    setIsMatching(false);
    setTicketId(null);
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-b from-purple-600 via-fuchsia-600 to-pink-600 p-6">
      <div className="w-full max-w-md text-white">
        <div className="rounded-3xl bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl p-6">
          <div className="flex flex-col items-center gap-4">
            <div className="relative h-28 w-28">
              <div className="absolute inset-0 rounded-full border-4 border-white/30" />
              <div
                className={clsx(
                  "absolute inset-0 rounded-full border-4 border-white border-t-transparent",
                  isMatching ? "animate-[spinSlow_1.5s_linear_infinite]" : "opacity-40"
                )}
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="h-12 w-12 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center">
                  <span className="text-2xl">👥</span>
                </div>
              </div>
            </div>

            <h1 className="text-3xl font-bold text-center">
              {isMatching ? `Hey ${nickname.trim() || "User"}!` : "Anonymous Match Chat"}
            </h1>
            <p className="text-white/85 text-center">
              {isMatching ? "Finding someone to chat with…" : "Enter a nickname and get matched randomly."}
            </p>

            {!isMatching && (
              <div className="w-full flex flex-col gap-3 mt-2">
                <input
                  className="w-full rounded-2xl bg-white/10 border border-white/25 px-4 py-3 outline-none placeholder:text-white/60"
                  placeholder="Enter your nickname"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  maxLength={24}
                />

                <div className="grid grid-cols-2 gap-3">
                  <select
                    className="rounded-2xl bg-white/10 border border-white/25 px-4 py-3 outline-none"
                    value={gender}
                    onChange={(e) => setGender(e.target.value as Gender)}
                  >
                    <option className="text-black" value="UNKNOWN">Your gender: Prefer not</option>
                    <option className="text-black" value="MALE">Male</option>
                    <option className="text-black" value="FEMALE">Female</option>
                    <option className="text-black" value="OTHER">Other</option>
                  </select>

                  <select
                    className="rounded-2xl bg-white/10 border border-white/25 px-4 py-3 outline-none"
                    value={interest}
                    onChange={(e) => setInterest(e.target.value as Interest)}
                  >
                    <option className="text-black" value="ALL">Interested in: All</option>
                    <option className="text-black" value="MALE">Interested in: Male</option>
                    <option className="text-black" value="FEMALE">Interested in: Female</option>
                  </select>
                </div>

                <button
                  className={clsx(
                    "rounded-2xl px-4 py-3 font-semibold border border-white/25 transition",
                    canMatch ? "bg-white/20 hover:bg-white/25" : "bg-white/10 opacity-60 cursor-not-allowed"
                  )}
                  disabled={!canMatch}
                  onClick={startMatch}
                >
                  Swipe Right to Match →
                </button>
              </div>
            )}

            {isMatching && (
              <div className="w-full mt-3 flex flex-col gap-3">
                <div className="text-center text-white/80 text-sm">
                  {ticketId ? "Searching for available users…" : "Preparing queue…"}
                </div>
                <button
                  onClick={cancelMatch}
                  className="rounded-2xl px-4 py-3 font-semibold bg-white/10 hover:bg-white/15 border border-white/25"
                >
                  Cancel Matching
                </button>
              </div>
            )}
          </div>
        </div>

        <p className="text-center text-white/70 text-xs mt-4">
          Tip: If your gender is “Prefer not”, you’ll match best with users who chose “Interested in: All”.
        </p>
      </div>
    </main>
  );
}
