"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { MessageSquare, Send } from "lucide-react";
import { useMatchStore } from "@/store/matchStore";
import { API_BASE } from "@/lib/api";

interface FanChatProps {
  matchId: string;
  token: string | null;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return "";
  }
}

export function FanChat({ matchId, token }: FanChatProps) {
  const messages = useMatchStore((state) => state.chat);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !token || sending) {
      return;
    }

    setSending(true);
    setError(null);

    try {
      const response = await fetch(
        `${API_BASE}/api/matches/${encodeURIComponent(matchId)}/chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ text: trimmed })
        }
      );

      const data = (await response.json()) as { error?: string; reason?: string };

      if (response.status === 429) {
        setError("Slow down: max 5 messages every 10 seconds.");
        return;
      }

      if (response.status === 422) {
        setError(
          data.reason ? `Blocked: ${data.reason}` : "Message blocked by moderation."
        );
        return;
      }

      if (!response.ok) {
        setError(data.error ?? "Failed to send message.");
        return;
      }

      setText("");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section
      aria-label="Live fan chat"
      className="flex h-[460px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#131a22] dark:shadow-lg"
    >
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-white/10">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <MessageSquare className="h-4 w-4 text-[#009270] dark:text-emerald-400" aria-hidden="true" />
          Live Fan Chat
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200/80 dark:bg-white/5 dark:text-slate-400 dark:ring-white/10">
          AI Moderated
        </span>
      </div>

      <div className="cricket-scroll flex-1 space-y-2.5 overflow-y-auto bg-slate-50/60 p-3.5 dark:bg-transparent">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Quiet in the stands!
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Start the conversation with fellow cricket fans.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className="flex items-start gap-2.5 rounded-xl bg-white px-3 py-2.5 shadow-sm ring-1 ring-slate-200/70 dark:bg-[#0b1015]/80 dark:shadow-none dark:ring-white/5"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#009270]/15 text-[11px] font-bold text-[#007a5e] dark:bg-[#009270]/25 dark:text-emerald-300">
                {msg.userName.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-bold text-[#007a5e] dark:text-emerald-300">
                    {msg.userName}
                  </span>
                  <span className="shrink-0 text-[10px] tabular-nums text-slate-400 dark:text-slate-500">
                    {formatTime(msg.createdAt)}
                  </span>
                </div>
                <p className="mt-0.5 break-words text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                  {msg.text}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      {error ? (
        <p
          role="alert"
          className="border-t border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
        >
          {error}
        </p>
      ) : null}

      {token ? (
        <form
          onSubmit={handleSubmit}
          className="flex gap-2 border-t border-slate-100 bg-white p-2.5 dark:border-white/10 dark:bg-[#0f161e]"
        >
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={sending}
            maxLength={300}
            placeholder="React to the latest ball..."
            aria-label="Chat message"
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#009270] focus:bg-white focus:outline-none dark:border-white/10 dark:bg-[#0b1015] dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-[#0b1015]"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            aria-label="Send chat message"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#009270] text-white transition hover:bg-[#00a881] disabled:opacity-40"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      ) : (
        <div className="border-t border-slate-100 bg-slate-50 p-3 text-center dark:border-white/10 dark:bg-[#0f161e]">
          <Link
            href="/login"
            className="text-xs font-bold text-[#007a5e] hover:text-[#009270] dark:text-emerald-400 dark:hover:text-emerald-300"
          >
            Log in to join the live chat →
          </Link>
        </div>
      )}
    </section>
  );
}
