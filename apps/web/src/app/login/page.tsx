"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { API_BASE } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const path = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const payload =
        mode === "login" ? { email, password } : { email, password, name };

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

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center bg-zinc-950 px-4 text-zinc-100">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6">
        <h1 className="text-xl font-bold text-white">Krikbuzz Live</h1>
        <p className="mt-1 text-xs text-zinc-400">
          {mode === "login"
            ? "Log in to predict overs and join fan chat."
            : "Create a free fan account."}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          {mode === "signup" ? (
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Display name"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          ) : null}

          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
          />

          <input
            type="password"
            required
            minLength={mode === "signup" ? 6 : 1}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
          />

          {error ? (
            <p role="alert" className="text-xs text-rose-400">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-emerald-500 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {loading
              ? "Please wait..."
              : mode === "login"
                ? "Log In"
                : "Sign Up"}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setMode(mode === "login" ? "signup" : "login");
            setError(null);
          }}
          className="mt-4 w-full text-center text-xs text-zinc-400 hover:text-emerald-400"
        >
          {mode === "login"
            ? "New here? Create a fan account"
            : "Already have an account? Log in"}
        </button>
      </div>
    </main>
  );
}