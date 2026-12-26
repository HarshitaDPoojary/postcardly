"use client";

import { useState } from "react";
import type { SavedAddress } from "@/lib/addresses";

export default function SavedAddressList({ initial }: { initial: SavedAddress[] }) {
  const [addresses, setAddresses] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  async function remove(id: string) {
    setError(null);
    const res = await fetch(`/api/account/addresses/${id}`, { method: "DELETE" });
    if (res.ok) setAddresses((list) => list.filter((a) => a.id !== id));
    else setError("Could not delete that address. Please try again.");
  }

  if (addresses.length === 0) {
    return (
      <p className="text-sm text-gray-600">
        None yet. Tick &ldquo;Save this address&rdquo; when you check out to keep one here.
      </p>
    );
  }
  return (
    <>
      <ul className="divide-y border rounded-xl bg-white">
        {addresses.map((a) => (
          <li key={a.id} className="p-4 flex items-center justify-between gap-4 text-sm">
            <div>
              <div className="font-medium">{a.name}</div>
              <div className="text-gray-600">
                {a.line1}
                {a.line2 && `, ${a.line2}`}, {a.city}, {a.state} {a.zip}
              </div>
            </div>
            <button type="button" onClick={() => remove(a.id)} className="text-xs underline text-red-700">
              Delete
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
    </>
  );
}
