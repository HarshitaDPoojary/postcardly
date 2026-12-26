"use client";

import { useState } from "react";
import { createSupabaseBrowser } from "@/lib/supabase/browser";

// Email magic link, plus Google when NEXT_PUBLIC_GOOGLE_SIGN_IN=true (configure Google in Supabase first).
export default function SignInForm({
  next,
  createUser,
  error,
}: {
  next: string; // same-site path to land on after signing in
  createUser: boolean; // false for admin: nobody can sign up through that form
  error?: boolean;
}) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const callback = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const { error } = await createSupabaseBrowser().auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: createUser, emailRedirectTo: callback() },
    });
    // Answer the same way whether or not the email has an account, so the form cannot be used to probe.
    if (error && error.status !== 400 && error.status !== 422) {
      console.error("Sign-in link failed", error);
      setState("error");
    } else {
      setState("sent");
    }
  }

  async function google() {
    const { error } = await createSupabaseBrowser().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callback() },
    });
    if (error) setState("error");
  }

  if (state === "sent") {
    return (
      <p className="text-gray-700">
        {createUser ? "A sign-in link is on its way to " : "If this is an admin account, a sign-in link is on its way to "}
        <strong>{email}</strong>. Check your inbox.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <p className="text-sm text-red-600">That sign-in link did not work. Please request a new one.</p>}
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label htmlFor="email" className="text-sm text-gray-700">Email</label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="border rounded-lg px-3 py-2"
        />
        <button
          type="submit"
          disabled={state === "sending"}
          className="px-4 py-2 rounded-lg bg-gray-900 text-white font-semibold disabled:opacity-50"
        >
          {state === "sending" ? "Sending…" : "Email me a sign-in link"}
        </button>
      </form>
      {createUser && process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN === "true" && (
        <button type="button" onClick={google} className="px-4 py-2 rounded-lg border font-semibold">
          Continue with Google
        </button>
      )}
      {state === "error" && <p className="text-sm text-red-600">Could not sign you in. Please try again.</p>}
    </div>
  );
}
