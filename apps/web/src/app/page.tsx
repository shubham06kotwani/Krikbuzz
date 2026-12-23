"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Radio, LogIn } from "lucide-react";
import { API_BASE } from "@/lib/api";

interface MatchSummary {
  id: string;
  title: string;
  teamA: string;
  teamB: string;
  status: string;
  innings: number;
}

export default function HomePage() {
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetch(`${API_BASE}/api/matches`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error("Could not load matches.");
        }
        return (await res.json()) as { matches?: MatchSummary[] };
      })
      .then((data) => {
        setMatches(data.matches ?? []);
        setError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError("Live API is unreachable. You can still open the demo match centre.");
      })
      .finally(() => {
        setLoading(false);
      });

    return () => controller.abort();
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col bg-zinc-950 px-4 py-8 text-zinc-100">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Krikbuzz Live</h1>
          <p className="mt-1 text-xs text-zinc-400">
            Real-time scores, predictions, chat, and match AI
          </p>
        </div>
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500 hover:text-emerald-400"
        >
          <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
          Log In
        </Link>
      </header>

      <section className="mt-6 space-y-3" aria-label="Live matches">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
          Matches
        </h2>

        {loading ? (
          <div className="h-24 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/60" />
        ) : matches.length > 0 ? (
          matches.map((match) => (
            <Link
              key={match.id}
              href={`/matches/${match.id}`}
              className="block rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 transition hover:border-emerald-500/60"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold uppercase text-emerald-400">
                  <Radio className="h-3 w-3" aria-hidden="true" />
                  {match.status}
                </span>
                <span className="text-[11px] text-zinc-500">INN {match.innings}</span>
              </div>
              <p className="mt-2 text-sm font-semibold text-white">{match.title}</p>
              <p className="mt-1 text-xs text-zinc-400">
                {match.teamA} vs {match.teamB}
              </p>
            </Link>
          ))
        ) : (
          <div className="space-y-3">
            {error ? (
              <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                {error}
              </p>
            ) : null}
            <Link
              href="/matches/demo"
              className="block rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 text-center text-sm font-semibold text-emerald-400 transition hover:border-emerald-500/60"
            >
              Open Demo Match Centre
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
