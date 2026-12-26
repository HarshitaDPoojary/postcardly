"use client";

import { useState } from "react";
import { createSupabaseBrowser } from "@/lib/supabase/browser";

export default function AdminLogin({ searchParams }: { searchParams: { error?: string } }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const { error } = await createSupabaseBrowser().auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: {
        // Admins are created in the Supabase dashboard; this form never signs anyone up.
        shouldCreateUser: false,
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/admin`,
      },
    });
    // Answer the same way whether or not the email exists, so the form cannot be used to probe.
    if (error && error.status !== 400 && error.status !== 422) {
      console.error("Sign-in link failed", error);
      setState("error");
    } else {
      setState("sent");
    }
  }

  return (
    <main className="max-w-sm mx-auto py-20 px-4">
      <h1 className="text-2xl font-bold mb-2">Admin sign in</h1>
      {searchParams.error && (
        <p className="text-sm text-red-600 mb-4">That sign-in link did not work. Please request a new one.</p>
      )}
      {state === "sent" ? (
        <p className="text-gray-700">
          If <strong>{email}</strong> is an admin account, a sign-in link is on its way. Check your inbox.
        </p>
      ) : (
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
          {state === "error" && <p className="text-sm text-red-600">Could not send the link. Please try again.</p>}
        </form>
      )}
    </main>
  );
}
