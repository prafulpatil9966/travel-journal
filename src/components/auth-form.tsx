"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    let supabase;
    try {
      supabase = createClient();
    } catch {
      setError("Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local.");
      setLoading(false);
      return;
    }

    if (mode === "register") {
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: { display_name: displayName },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
      } else {
        setMessage("Check your email to confirm your journal account.");
      }
    } else {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });

      if (signInError) {
        setError(signInError.message);
      } else {
        router.refresh();
        router.push("/");
      }
    }

    setLoading(false);
  }

  const isRegister = mode === "register";

  return (
    <main className="mx-auto flex min-h-[calc(100vh-80px)] max-w-[1200px] items-center px-5 py-12 sm:px-8">
      <section className="paper-card mx-auto w-full max-w-md p-7 sm:p-10">
        <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[var(--terracotta)]">{isRegister ? "Begin a new volume" : "Welcome back"}</p>
        <h1 className="mt-2 font-display text-5xl font-semibold">{isRegister ? "Create account" : "Sign in"}</h1>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          {isRegister && (
            <label className="block text-sm font-medium">
              Name
              <input required value={displayName} onChange={(event) => setDisplayName(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4 outline-none transition-colors focus:border-[var(--terracotta)]" />
            </label>
          )}
          <label className="block text-sm font-medium">
            Email
            <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4 outline-none transition-colors focus:border-[var(--terracotta)]" />
          </label>
          <label className="block text-sm font-medium">
            Password
            <input required type="password" minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4 outline-none transition-colors focus:border-[var(--terracotta)]" />
          </label>

          {error && <p className="border-l-2 border-[var(--terracotta)] pl-3 text-sm text-[var(--terracotta)]" role="alert">{error}</p>}
          {message && <p className="border-l-2 border-[var(--sage)] pl-3 text-sm text-[var(--sage)]" role="status">{message}</p>}

          <button disabled={loading} type="submit" className="h-12 w-full bg-[var(--ink)] text-sm font-semibold text-[var(--card)] disabled:opacity-60">
            {loading ? "Please wait…" : isRegister ? "Create my journal" : "Open my journal"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[rgba(69,55,44,.68)]">
          {isRegister ? "Already have a journal? " : "New to the scrapbook? "}
          <Link href={isRegister ? "/login" : "/register"} className="underline decoration-[var(--terracotta)] underline-offset-4">
            {isRegister ? "Sign in" : "Create account"}
          </Link>
        </p>
      </section>
    </main>
  );
}
