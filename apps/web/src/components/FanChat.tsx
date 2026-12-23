"use client";
import { useState, type FormEvent } from "react";
import { Send } from "lucide-react";
import { useMatchStore } from "@/store/matchStore";
import { API_BASE } from "@/lib/api";

interface FanChatProps {
  matchId: string;
  token: string | null;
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
      });

      const data = (await response.json()) as { error?: string; reason?: string };

      if (response.status === 429) {
        setError("Slow down: max 5 messages every 10 seconds.");
        return;
      }

      if (response.status === 422) {
        setError(data.reason ? `Blocked: ${data.reason}` : "Message blocked by moderation.");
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
      className="flex h-[420px] flex-col rounded-xl border border-zinc-800 bg-zinc-900/70"
    >
      <div className="border-b border-zinc-800 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">
        Fan Chat
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {messages.length === 0 ? (
          <p className="py-8 text-center text-xs text-zinc-500">
            No messages yet. Say hi to fellow fans.
          </p>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="rounded-lg bg-zinc-950/80 px-3 py-2 text-xs">
              <span className="font-semibold text-emerald-400">{msg.userName}</span>
              <p className="mt-0.5 text-zinc-200">{msg.text}</p>
            </div>
          ))
        )}
      </div>

      {error ? (
        <p role="alert" className="border-t border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-300">
          {error}
        </p>
      ) : null}

      <form onSubmit={handleSubmit} className="flex gap-2 border-t border-zinc-800 p-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={!token || sending}
          maxLength={300}
          placeholder={token ? "React to the match..." : "Log in to chat"}
          aria-label="Chat message"
          className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!token || sending || !text.trim()}
          aria-label="Send chat message"
          className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-3 text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}