"use client";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Sparkles, Volume2, VolumeX } from "lucide-react";
import { useMatchStore } from "@/store/matchStore";
import type { BallDTO } from "@krikbuzz/shared";

const INITIAL_VISIBLE = 24;
const LOAD_STEP = 24;

function badgeStyle(ball: BallDTO): string {
  if (ball.isWicket) {
    return "bg-rose-600 text-white";
  }
  if (ball.runs === 6) {
    return "bg-slate-600 text-white";
  }
  if (ball.runs === 4) {
    return "bg-emerald-600 text-white";
  }
  if (!ball.isLegal) {
    return "bg-slate-100 text-slate-700 ring-1 ring-slate-300 dark:bg-slate-500/20 dark:text-slate-300 dark:ring-slate-400/50";
  }
  if (ball.runs === 0) {
    return "bg-slate-200 text-slate-700 ring-1 ring-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:ring-white/10";
  }
  return "bg-emerald-100 text-sky-800 ring-1 ring-emerald-300 dark:bg-sky-500/20 dark:text-sky-200 dark:ring-emerald-400/40";
}

function badgeLabel(ball: BallDTO): string {
  if (ball.isWicket) return "W";
  if (ball.extraType === "wide") return `${ball.extras}wd`;
  if (ball.extraType === "no_ball") return `${ball.runs + ball.extras}nb`;
  return String(ball.runs);
}

function outcomeTag(ball: BallDTO): { label: string; className: string } | null {
  if (ball.isWicket) {
    return {
      label: `OUT${ball.wicketType ? ` · ${ball.wicketType}` : ""}`,
      className:
        "bg-rose-100 text-rose-700 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30"
    };
  }
  if (ball.runs === 6) {
    return {
      label: "SIX",
      className:
        "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-600/15 dark:text-slate-300 dark:ring-slate-600/30"
    };
  }
  if (ball.runs === 4) {
    return {
      label: "FOUR",
      className:
        "bg-emerald-100 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30"
    };
  }
  if (ball.extraType === "wide") {
    return {
      label: "WIDE",
      className:
        "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-500/15 dark:text-slate-300 dark:ring-slate-500/30"
    };
  }
  if (ball.extraType === "no_ball") {
    return {
      label: "NO BALL",
      className:
        "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-500/15 dark:text-slate-300 dark:ring-slate-500/30"
    };
  }
  return null;
}

function pickBestVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const enVoices = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  if (enVoices.length === 0) {
    return null;
  }

  const scoreVoice = (v: SpeechSynthesisVoice): number => {
    const name = v.name.toLowerCase();
    const lang = v.lang.toLowerCase();
    let score = 0;
    if (name.includes("natural") || name.includes("online") || name.includes("neural")) score += 50;
    if (name.includes("google")) score += 35;
    if (name.includes("samantha") || name.includes("daniel") || name.includes("rishi") || name.includes("neerja") || name.includes("prabhat")) score += 20;
    if (lang === "en-in") score += 15;
    else if (lang === "en-gb") score += 10;
    else if (lang === "en-us") score += 5;
    if (name.includes("david") || name.includes("zira") || name.includes("mark")) score -= 20;
    return score;
  };

  return enVoices.slice().sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] ?? null;
}

export const BallFeed = memo(function BallFeed() {
  const balls = useMatchStore((state) => state.balls);
  const scoreboard = useMatchStore((state) => state.scoreboard);
  const summary = useMatchStore((state) => state.summary);
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);
  const [radioMode, setRadioMode] = useState(false);
  const lastSpokenSeqRef = useRef<number>(0);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const speakTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bestVoiceRef = useRef<SpeechSynthesisVoice | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    const synth = window.speechSynthesis;
    const loadVoices = () => {
      const voices = synth.getVoices();
      if (voices.length > 0) {
        bestVoiceRef.current = pickBestVoice(voices);
      }
    };
    loadVoices();
    synth.addEventListener?.("voiceschanged", loadVoices);
    return () => {
      synth.removeEventListener?.("voiceschanged", loadVoices);
    };
  }, []);

  // Single-pass O(N) over totals map instead of nested filter() inside map()
  const overTotals = useMemo(() => {
    const totals = new Map<string, { runs: number; wickets: number }>();
    for (const ball of balls) {
      const key = `${ball.innings}:${ball.over}`;
      const existing = totals.get(key) ?? { runs: 0, wickets: 0 };
      existing.runs += ball.runs + ball.extras;
      if (ball.isWicket) {
        existing.wickets += 1;
      }
      totals.set(key, existing);
    }
    return totals;
  }, [balls]);

  useEffect(() => {
    if (!radioMode || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    const latest = balls[0];
    if (!latest || latest.seq <= lastSpokenSeqRef.current) {
      return;
    }
    lastSpokenSeqRef.current = latest.seq;

    const synth = window.speechSynthesis;
    const isOverComplete = latest.isLegal && latest.ballInOver === 6;
    const isHighlight = latest.isWicket || latest.runs === 4 || latest.runs === 6 || isOverComplete;

    // Skip low-priority dot balls if the previous sentence is still finishing to prevent lag/cutoff
    if (!isHighlight && latest.runs === 0 && !latest.extraType && (synth.speaking || synth.pending)) {
      return;
    }

    let call = "";
    if (latest.isWicket) {
      call = `Wicket! ${latest.batter} is out, bowled by ${latest.bowler}!`;
    } else if (latest.runs === 6) {
      call = `Six! ${latest.batter} hits ${latest.bowler} for a maximum!`;
    } else if (latest.runs === 4) {
      call = `Four runs! ${latest.batter} drives ${latest.bowler} to the boundary!`;
    } else if (latest.extraType === "wide") {
      call = `Wide ball bowled by ${latest.bowler}.`;
    } else if (latest.extraType === "no_ball") {
      call = `No ball called against ${latest.bowler}.`;
    } else if (latest.runs === 0) {
      call = `Dot ball, no run taken by ${latest.batter}.`;
    } else if (latest.runs === 1) {
      call = `Single taken by ${latest.batter}.`;
    } else {
      call = `${latest.runs} runs taken by ${latest.batter}.`;
    }

    if (isOverComplete) {
      const overStat = overTotals.get(`${latest.innings}:${latest.over}`);
      const overRuns = overStat?.runs ?? latest.runs + latest.extras;
      const scorePart = scoreboard
        ? ` Total score is ${scoreboard.runs} for ${scoreboard.wickets}.`
        : "";
      call += ` End of over ${latest.over + 1}, ${overRuns} run${overRuns === 1 ? "" : "s"} from the over.${scorePart}`;
    }

    if (speakTimerRef.current) {
      clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }

    const runSpeak = () => {
      const u = new SpeechSynthesisUtterance(call);
      if (bestVoiceRef.current) {
        u.voice = bestVoiceRef.current;
        u.lang = bestVoiceRef.current.lang;
      }
      u.rate = 1.12;
      u.pitch = isHighlight ? 1.06 : 1.0;
      utteranceRef.current = u;
      synth.speak(u);
    };

    if (isHighlight && (synth.speaking || synth.pending)) {
      synth.cancel();
      speakTimerRef.current = setTimeout(runSpeak, 40);
    } else {
      runSpeak();
    }
  }, [balls, radioMode, overTotals, scoreboard]);

  useEffect(() => {
    return () => {
      if (speakTimerRef.current) {
        clearTimeout(speakTimerRef.current);
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (balls.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm dark:border-white/10 dark:bg-[#131a22]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-[#009270] dark:bg-emerald-500/15 dark:text-emerald-400">
          <span className="h-3 w-3 rounded-full bg-[#009270] dark:bg-emerald-400" />
        </div>
        <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
          Waiting for the next delivery
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Live English ball-by-ball commentary will stream here automatically.
        </p>
      </div>
    );
  }

  const visibleBalls = balls.slice(0, visibleCount);
  const hasMore = balls.length > visibleCount;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2 shadow-sm dark:border-white/10 dark:bg-[#131a22]">
        <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
          Live Ball-by-Ball Commentary
        </span>
        <button
          type="button"
          onClick={() => {
            const next = !radioMode;
            if (next) {
              // Sync to current seq so mid-match toggle starts cleanly on the next live ball
              lastSpokenSeqRef.current = balls[0]?.seq ?? 0;
            } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
              window.speechSynthesis.cancel();
            }
            setRadioMode(next);
          }}
          aria-pressed={radioMode}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition ${
            radioMode
              ? "bg-[#009270] text-white"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
          }`}
        >
          {radioMode ? (
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {radioMode ? "Radio Mode ON" : "Radio Mode"}
        </button>
      </div>

      {summary && summary.highlights.length > 0 ? (
        <section
          aria-label="Innings highlights"
          className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4 shadow-sm dark:border-emerald-500/35 dark:from-emerald-500/15 dark:to-[#131a22]"
        >
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#007a5e] dark:text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Innings {summary.innings} Highlights
          </div>
          <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
            {summary.highlights.map((line, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-600" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <ul aria-label="Ball by ball commentary" className="space-y-2.5">
        {visibleBalls.map((ball, index) => {
          const prevBall = visibleBalls[index - 1];
          const isOverBreak = prevBall && prevBall.over !== ball.over;
          const overStat = isOverBreak
            ? overTotals.get(`${ball.innings}:${ball.over}`)
            : null;
          const tag = outcomeTag(ball);

          return (
            <li key={ball.seq} className="space-y-2.5">
              {isOverBreak && overStat ? (
                <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2 text-xs dark:border-white/10 dark:bg-[#1a232e]">
                  <span className="font-extrabold uppercase tracking-wider text-[#007a5e] dark:text-emerald-300">
                    End of Over {ball.over + 1}
                  </span>
                  <span className="font-bold tabular-nums text-slate-800 dark:text-slate-200">
                    {overStat.runs} {overStat.runs === 1 ? "run" : "runs"}
                    {overStat.wickets > 0
                      ? ` · ${overStat.wickets} ${overStat.wickets === 1 ? "wkt" : "wkts"}`
                      : ""}
                  </span>
                </div>
              ) : null}

              <article
                className={`rounded-2xl border p-3.5 ${
                  index === 0 ? "anim-pop" : ""
                } ${
                  ball.isWicket
                    ? "border-rose-200 bg-rose-50/70 dark:border-rose-500/35 dark:bg-rose-950/20"
                    : ball.runs === 6
                      ? "border-slate-200 bg-slate-50/75 dark:border-slate-600/35 dark:bg-slate-950/20"
                      : ball.runs === 4
                        ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/35 dark:bg-emerald-950/20"
                        : "border-slate-200 bg-white dark:border-white/10 dark:bg-[#131a22]"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center gap-1 pt-0.5">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-extrabold ${badgeStyle(ball)}`}
                    >
                      {badgeLabel(ball)}
                    </span>
                    <span className="text-[11px] font-bold tabular-nums text-slate-500 dark:text-slate-400">
                      {ball.over}.{ball.ballInOver}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {ball.bowler}{" "}
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            to
                          </span>{" "}
                          {ball.batter}
                        </p>
                        {tag ? (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ${tag.className}`}
                          >
                            {tag.label}
                          </span>
                        ) : null}
                      </div>
                      <span className="text-[10px] tabular-nums text-slate-400 dark:text-slate-500">
                        #{ball.seq}
                      </span>
                    </div>

                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-200">
                      {ball.commentary ??
                        (ball.isWicket
                          ? `OUT! ${ball.bowler} to ${ball.batter}, ${ball.wicketType ?? "wicket"}!`
                          : `${ball.runs + ball.extras} run${ball.runs + ball.extras === 1 ? "" : "s"}. ${ball.bowler} to ${ball.batter}.`)}
                    </p>
                  </div>
                </div>
              </article>
            </li>
          );
        })}
      </ul>

      {hasMore ? (
        <button
          type="button"
          onClick={() => setVisibleCount((prev) => prev + LOAD_STEP)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700 shadow-sm hover:border-[#009270] hover:text-[#009270] dark:border-white/10 dark:bg-[#131a22] dark:text-slate-300 dark:hover:border-emerald-400 dark:hover:text-emerald-300"
        >
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
          Show earlier balls ({balls.length - visibleCount} more)
        </button>
      ) : null}
    </div>
  );
});
