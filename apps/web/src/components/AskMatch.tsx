"use client";
import { useCallback, useState, type FormEvent } from "react";
import { Mic, MicOff, Sparkles } from "lucide-react";
import { useVoiceAsk } from "@/hooks/useVoiceAsk";
import { API_BASE } from "@/lib/api";

interface AskMatchProps {
  matchId: string;
}

export function AskMatch({ matchId }: AskMatchProps) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const askQuestion = useCallback(
    async (queryText: string) => {
      const trimmed = queryText.trim();
      if (!trimmed) {
        return;
      }

      setLoading(true);
      setError(null);
      setAnswer(null);

      try {
        const response = await fetch(
          `${API_BASE}/api/matches/${encodeURIComponent(matchId)}/ask`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ question: trimmed })
          }
        );

        const data = (await response.json()) as { answer?: string; error?: string };
        if (!response.ok) {
          setError(data.error ?? "Could not answer your question.");
          return;
        }

        setAnswer(
          data.answer ?? "I don't have that information in the current match data."
        );
      } catch {
        setError("Network error while asking the match.");
      } finally {
        setLoading(false);
      }
    },
    [matchId]
  );

  const handleTranscript = useCallback(
    (transcript: string) => {
      setError(null);
      setQuestion(transcript);
      void askQuestion(transcript);
    },
    [askQuestion]
  );

  const handleVoiceError = useCallback((message: string) => {
    setError(message);
  }, []);

  const { listening, startListening } = useVoiceAsk(
    handleTranscript,
    handleVoiceError
  );

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void askQuestion(question);
  }

  return (
    <section
      aria-label="Ask the match AI"
      className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4"
    >
      <div className="flex items-center gap-2 text-sm font-semibold text-white">
        <Sparkles className="h-4 w-4 text-emerald-400" aria-hidden="true" />
        Ask the Match
      </div>

      <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Who is the top scorer?"
          aria-label="Ask a question about this match"
          className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={startListening}
          aria-label={listening ? "Stop voice input" : "Ask using voice"}
          aria-pressed={listening}
          className={`inline-flex items-center justify-center rounded-lg border px-2.5 transition ${
            listening
              ? "border-rose-500 bg-rose-500/20 text-rose-300"
              : "border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-500"
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
        >
          {loading ? "..." : "Ask"}
        </button>
      </form>

      {answer ? (
        <div
          role="status"
          className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-100"
        >
          {answer}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-2 text-xs text-rose-400">
          {error}
        </p>
      ) : null}
    </section>
  );
}
