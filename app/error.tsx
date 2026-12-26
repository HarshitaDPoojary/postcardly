"use client";

import { useEffect } from "react";

// Shown when a page crashes. Payment and mailing run in webhooks, so an error here never loses an order.
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="max-w-xl mx-auto py-24 px-4 text-center">
      <h1 className="text-2xl font-bold mb-2">Something went wrong</h1>
      <p className="text-slate-600 mb-6">
        Please try again. If you already paid, your postcard is still on its way.
      </p>
      <button
        type="button"
        onClick={reset}
        className="inline-block px-6 py-3 rounded-full bg-blue-600 text-white font-semibold"
      >
        Try again
      </button>
      {error.digest && <p className="text-xs text-slate-400 mt-6">Error reference: {error.digest}</p>}
    </main>
  );
}
