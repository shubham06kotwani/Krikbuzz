"use client";
import { useCallback, useState, type FormEvent } from "react";
import { Mic, MicOff, Sparkles } from "lucide-react";
import { useVoiceAsk } from "@/hooks/useVoiceAsk";
import { API_BASE } from "@/lib/api";

interface AskMatchProps {
  matchId: string;
}

const QUICK_PROMPTS = [
  "Who is the top scorer?",
  "Best bowler so far?",
  "What is the run rate?",
  "Last ball update?"
];

export function AskMatch({ matchId }: AskMatchProps) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [lastAsked, setLastAsked] = useState<string | null>(null);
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
      setLastAsked(trimmed);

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
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#131a22] dark:shadow-lg"
    >
      <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-[#009270]/10 to-transparent px-4 py-3 dark:border-white/10 dark:from-[#009270]/20">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Sparkles className="h-4 w-4 text-[#009270] dark:text-emerald-400" aria-hidden="true" />
          Ask the Match AI
        </div>
      </div>

      <div className="p-4">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Grounded strictly in live match data — never invents stats. Tap the mic to ask by voice.
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={loading}
              onClick={() => {
                setQuestion(prompt);
                void askQuestion(prompt);
              }}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-[#009270] hover:bg-emerald-50 hover:text-[#007a5e] disabled:opacity-50 dark:border-white/10 dark:bg-[#0b1015] dark:text-slate-300 dark:hover:border-[#009270] dark:hover:text-emerald-300"
            >
              {prompt}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-3.5 flex gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a match question..."
            aria-label="Ask a question about this match"
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#009270] focus:bg-white focus:outline-none dark:border-white/10 dark:bg-[#0b1015] dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-[#0b1015]"
          />
          <button
            type="button"
            onClick={startListening}
            aria-label={listening ? "Stop voice input" : "Ask using voice"}
            aria-pressed={listening}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition ${
              listening
                ? "animate-pulse border-rose-500 bg-rose-50 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300"
                : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-white/10 dark:bg-[#0b1015] dark:text-slate-300 dark:hover:border-white/25 dark:hover:text-white"
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="rounded-xl bg-[#009270] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#00a881] disabled:opacity-50"
          >
            {loading ? "..." : "Ask"}
          </button>
        </form>

        {loading ? (
          <div className="mt-3.5 space-y-2 rounded-xl bg-slate-50 p-3.5 ring-1 ring-slate-200/70 dark:bg-[#0b1015] dark:ring-white/5">
            <div className="h-3 w-3/4 animate-pulse rounded bg-slate-200 dark:bg-white/10" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-white/10" />
          </div>
        ) : null}

        {answer ? (
          <div
            role="status"
            className="anim-pop mt-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-[#009270]/35 dark:bg-[#009270]/10"
          >
            {lastAsked ? (
              <p className="text-[11px] font-bold text-[#007a5e] dark:text-emerald-300">
                “{lastAsked}”
              </p>
            ) : null}
            <p className="mt-1 text-xs leading-relaxed text-slate-800 dark:text-slate-100">
              {answer}
            </p>
          </div>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 ring-1 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/20"
          >
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}
