"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, User } from "lucide-react";
import { API_BASE } from "@/lib/api";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loginWith(
    loginEmail: string,
    loginPassword: string,
    signupName?: string
  ) {
    setLoading(true);
    setError(null);

    try {
      const path = signupName ? "/api/auth/signup" : "/api/auth/login";
      const payload = signupName
        ? { email: loginEmail, password: loginPassword, name: signupName }
        : { email: loginEmail, password: loginPassword };

      const response = await fetch(`${API_BASE}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = (await response.json()) as {
        token?: string;
        user?: { id: string; name: string; email: string; role: string };
        error?: string;
      };

      if (!response.ok || !data.token || !data.user) {
        setError(data.error ?? "Authentication failed.");
        return;
      }

      localStorage.setItem("krikbuzz:token", data.token);
      localStorage.setItem("krikbuzz:user", JSON.stringify(data.user));
      router.push("/matches/demo");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    await loginWith(email, password, mode === "signup" ? name : undefined);
  }

  async function quickLogin(demoEmail: string, demoPassword: string) {
    setMode("login");
    setEmail(demoEmail);
    setPassword(demoPassword);
    await loginWith(demoEmail, demoPassword);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f2f5f7] text-slate-900 dark:bg-[#0b1015] dark:text-slate-100">
      <header className="bg-[#009270] shadow-md shadow-emerald-950/20">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-sm font-black text-[#009270] shadow-sm">
              K
            </span>
            <span className="text-lg font-extrabold tracking-tight text-white">
              krikbuzz<span className="font-normal text-emerald-100">.live</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/matches/demo"
              className="rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25"
            >
              Back to Live Score
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-200/70 dark:border-white/10 dark:bg-[#131a22] dark:shadow-black/40">
          <div className="border-b border-slate-100 bg-gradient-to-r from-[#009270]/12 to-transparent px-6 py-5 dark:border-white/10 dark:from-[#009270]/25">
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
              {mode === "login" ? "Welcome back" : "Join Krikbuzz Live"}
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">
              {mode === "login"
                ? "Sign in to predict overs, compete on the leaderboard, and chat live."
                : "Create your free fan account in seconds."}
            </p>
          </div>

          <div className="p-6">
            <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 ring-1 ring-slate-200/80 dark:bg-[#0b1015] dark:ring-white/5">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`rounded-lg py-1.5 text-xs font-bold transition ${
                  mode === "login"
                    ? "bg-[#009270] text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                }}
                className={`rounded-lg py-1.5 text-xs font-bold transition ${
                  mode === "signup"
                    ? "bg-[#009270] text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                Sign Up
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              {mode === "signup" ? (
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Display name"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#009270] focus:bg-white focus:outline-none dark:border-white/10 dark:bg-[#0b1015] dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-[#0b1015]"
                />
              ) : null}

              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#009270] focus:bg-white focus:outline-none dark:border-white/10 dark:bg-[#0b1015] dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-[#0b1015]"
              />

              <input
                type="password"
                required
                minLength={mode === "signup" ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#009270] focus:bg-white focus:outline-none dark:border-white/10 dark:bg-[#0b1015] dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-[#0b1015]"
              />

              {error ? (
                <p
                  role="alert"
                  className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 ring-1 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/20"
                >
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#009270] py-2.5 text-sm font-bold text-white shadow-lg shadow-[#009270]/25 transition hover:bg-[#00a881] disabled:opacity-50"
              >
                {loading
                  ? "Please wait..."
                  : mode === "login"
                    ? "Log In"
                    : "Create Account"}
              </button>
            </form>

            <div className="mt-6 border-t border-slate-100 pt-5 dark:border-white/10">
              <p className="text-center text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Quick Demo Login
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void quickLogin("fan@krikbuzz.live", "fan1234")}
                  className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-800 transition hover:border-[#009270] hover:bg-emerald-50 hover:text-[#007a5e] disabled:opacity-50 dark:border-white/10 dark:bg-[#0b1015] dark:text-slate-200 dark:hover:border-[#009270] dark:hover:text-emerald-300"
                >
                  <User className="h-4 w-4 text-[#009270] dark:text-emerald-400" aria-hidden="true" />
                  Demo Fan
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void quickLogin("admin@krikbuzz.live", "admin1234")}
                  className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-800 transition hover:border-slate-400 hover:bg-slate-50 hover:text-slate-700 disabled:opacity-50 dark:border-white/10 dark:bg-[#0b1015] dark:text-slate-200 dark:hover:border-slate-500 dark:hover:text-slate-300"
                >
                  <ShieldCheck className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  Umpire (Admin)
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
