"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Picker from "@emoji-mart/react";
import data from "@emoji-mart/data";
import clsx from "clsx";

type Msg = { id: string; body: string; createdAt: string; senderId: string };

export default function ChatRoomPage() {
  const router = useRouter();
  const params = useParams<{ roomId: string }>();
  const roomId = params.roomId;

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [meName, setMeName] = useState<string>("Me");
  const [peerName, setPeerName] = useState<string>("Stranger");

  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const pollRef = useRef<number | null>(null);

  const canSend = useMemo(() => text.trim().length > 0, [text]);

  useEffect(() => {
    const sid = localStorage.getItem("anon_session_id");
    if (!sid) {
      router.push("/");
      return;
    }
    setSessionId(sid);
  }, [router]);

  useEffect(() => {
    if (!sessionId) return;

    // room info
    (async () => {
      const res = await fetch(`/api/chat/room?roomId=${roomId}&sessionId=${sessionId}`);
      const data = await res.json();
      if (!res.ok) {
        router.push("/");
        return;
      }
      setMeName(data.me.nickname);
      setPeerName(data.peer.nickname);
    })();

    // poll messages
    const load = async () => {
      const res = await fetch(`/api/chat/messages?roomId=${roomId}`);
      const data = await res.json();
      if (res.ok) setMessages(data.messages);
    };

    load();
    pollRef.current = window.setInterval(load, 1200);

    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, [roomId, sessionId, router]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function send() {
    if (!sessionId || !canSend) return;

    const body = text;
    setText("");
    setShowEmoji(false);

    const res = await fetch("/api/chat/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId, sessionId, body }),
    });

    if (!res.ok) {
      alert("Failed to send");
      return;
    }

    // quick refresh
    const r2 = await fetch(`/api/chat/messages?roomId=${roomId}`);
    const d2 = await r2.json();
    if (r2.ok) setMessages(d2.messages);
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-purple-700 via-fuchsia-700 to-pink-700 text-white">
      <div className="max-w-2xl mx-auto p-4 flex flex-col min-h-screen">
        <header className="rounded-3xl bg-white/10 border border-white/20 backdrop-blur-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-sm text-white/70">Chatting with</div>
            <div className="text-xl font-bold">{peerName}</div>
          </div>
          <button
            className="rounded-2xl px-4 py-2 bg-white/10 hover:bg-white/15 border border-white/20"
            onClick={() => router.push("/")}
          >
            New Match
          </button>
        </header>

        <section className="flex-1 mt-4 rounded-3xl bg-white/10 border border-white/20 backdrop-blur-xl p-4 overflow-y-auto">
          <div className="space-y-2">
            {messages.map((m) => {
              const mine = m.senderId === sessionId;
              return (
                <div key={m.id} className={clsx("flex", mine ? "justify-end" : "justify-start")}>
                  <div
                    className={clsx(
                      "max-w-[80%] rounded-2xl px-4 py-2 border",
                      mine
                        ? "bg-white/20 border-white/25"
                        : "bg-black/10 border-white/15"
                    )}
                  >
                    <div className="text-xs text-white/70 mb-1">{mine ? meName : peerName}</div>
                    <div className="whitespace-pre-wrap break-words">{m.body}</div>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
        </section>

        <footer className="mt-4">
          {showEmoji && (
            <div className="mb-2 rounded-3xl overflow-hidden border border-white/20">
              <Picker
                data={data}
                onEmojiSelect={(e: any) => setText((t) => t + (e.native ?? ""))}
                theme="light"
              />
            </div>
          )}

          <div className="rounded-3xl bg-white/10 border border-white/20 backdrop-blur-xl p-3 flex gap-2 items-end">
            <button
              onClick={() => setShowEmoji((v) => !v)}
              className="rounded-2xl px-3 py-2 bg-white/10 hover:bg-white/15 border border-white/20"
              aria-label="Emoji"
            >
              😀
            </button>

            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={1}
              placeholder="Type a message…"
              className="flex-1 resize-none rounded-2xl bg-white/10 border border-white/20 px-4 py-3 outline-none placeholder:text-white/60"
            />

            <button
              onClick={send}
              disabled={!canSend}
              className={clsx(
                "rounded-2xl px-4 py-3 font-semibold border border-white/20 transition",
                canSend ? "bg-white/20 hover:bg-white/25" : "bg-white/10 opacity-60 cursor-not-allowed"
              )}
            >
              Send
            </button>
          </div>
        </footer>
      </div>
    </main>
  );
}
