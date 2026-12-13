"use client";

import { useState } from "react";

import { browserAuth } from "@/lib/supabase/browser";

export default function LoginPage() {

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signup, setSignup] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");



  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    const rawNext = new URLSearchParams(window.location.search).get("next") || "/dashboard";
    const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/dashboard";

    try {
      const supabase = browserAuth();

      if (signup) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
          },
        });
        if (error) throw error;
        setMessage("Account created. Check your email if confirmation is required.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        window.location.assign(next);
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-5 py-12">
      <form onSubmit={submit} className="w-full max-w-md space-y-5 rounded-2xl border border-line bg-surface p-8 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-ink">
            {signup ? "Create your account" : "Welcome back"}
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            {signup ? "Create a BriefReady account." : "Sign in to continue to BriefReady."}
          </p>
        </div>

        <label className="block text-sm font-medium text-ink">
          Email
          <input required type="email" value={email} onChange={e => setEmail(e.target.value)}
            className="mt-2 w-full rounded-xl border border-line bg-bg px-4 py-3" />
        </label>

        <label className="block text-sm font-medium text-ink">
          Password
          <input required minLength={6} type="password" value={password}
            onChange={e => setPassword(e.target.value)}
            className="mt-2 w-full rounded-xl border border-line bg-bg px-4 py-3" />
        </label>

        {message && <p role="status" className="text-sm text-ink">{message}</p>}

        <button disabled={loading} type="submit"
          className="w-full rounded-xl bg-primary px-5 py-3 font-semibold text-white disabled:opacity-50">
          {loading ? "Please wait..." : signup ? "Create account" : "Sign in"}
        </button>

        <button type="button" onClick={() => { setSignup(!signup); setMessage(""); }}
          className="w-full text-sm font-medium text-primary">
          {signup ? "Already have an account? Sign in" : "New here? Create an account"}
        </button>
      </form>
    </main>
  );
}

