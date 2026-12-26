"use client";

import { useEffect, useState } from "react";
import type { SavedAddress } from "@/lib/addresses";

// Lets a signed-in customer reuse an address they saved. Renders nothing for guests.
export default function SavedAddressPicker({
  onPick,
  onAccount,
}: {
  onPick: (address: SavedAddress) => void;
  onAccount: (email: string | null) => void;
}) {
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/account/addresses", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        onAccount(data?.email ?? null);
        setAddresses(data?.addresses ?? []);
      })
      .catch(() => !cancelled && onAccount(null));
    return () => {
      cancelled = true;
    };
    // Load once per visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (addresses.length === 0) return null;
  return (
    <div className="field">
      <label htmlFor="saved-address">Send to a saved address</label>
      <select
        id="saved-address"
        defaultValue=""
        onChange={(e) => {
          const picked = addresses.find((a) => a.id === e.target.value);
          if (picked) onPick(picked);
        }}
      >
        <option value="">Choose a saved address…</option>
        {addresses.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}, {a.line1}, {a.city} {a.state}
          </option>
        ))}
      </select>
    </div>
  );
}
