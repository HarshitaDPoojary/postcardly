'use client';

import React, { useEffect, useState } from "react";
import { STATUS_TEXT, type CustomerStatus } from "@/lib/orderStatus";

type OrderView = {
  status: CustomerStatus;
  name: string;
  city: string;
  state: string;
  photoUrl: string;
  message: string;
  signature: string;
  font: string | null;
};

// Statuses that can still change in the next few seconds, right after checkout.
const SETTLING: CustomerStatus[] = ["awaiting_payment", "processing"];
const POLL_MS = 4000;
const MAX_POLLS = 30;

export default function SuccessPage({
  searchParams,
}: {
  searchParams: { order?: string };
}) {
  const token = searchParams.order;
  if (!token) {
    return (
      <main className="max-w-xl mx-auto py-20 px-4 text-center">
        <h1 className="text-2xl font-bold mb-3">Postcardly</h1>
        <p>This link is missing its order code.</p>
      </main>
    );
  }
  return <SuccessContent token={token} />;
}

function SuccessContent({ token }: { token: string }) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [order, setOrder] = useState<OrderView | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let polls = 0;
    let timer: ReturnType<typeof setTimeout>;

    async function load() {
      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(token)}`, { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const data: OrderView = await res.json();
        if (cancelled) return;
        setOrder(data);
        if (SETTLING.includes(data.status) && ++polls < MAX_POLLS) timer = setTimeout(load, POLL_MS);
      } catch {
        if (!cancelled) setFailed(true);
      }
    }
    load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [token]);

  if (failed && !order) {
    return (
      <main className="max-w-xl mx-auto py-20 px-4 text-center">
        <h1 className="text-2xl font-bold mb-3">We couldn&apos;t find this order</h1>
        <p className="text-gray-600">Please check the link. If you were charged, your postcard is still on its way.</p>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="max-w-4xl mx-auto py-16 px-4">
        <div className="text-center">Loading...</div>
      </main>
    );
  }

  const paid = order.status !== "awaiting_payment";
  const font = order.font || "Special Elite";

  return (
    <main className="max-w-4xl mx-auto py-16 px-4" style={{
      minHeight: '100vh',
      background: 'linear-gradient(180deg, #f6f8fb 0%, #f1f5f9 100%)'
    }}>
      {/* Header */}
      <div className="text-center mb-12">
        <div className="text-6xl mb-4">{paid ? "🎉" : "⏳"}</div>
        <h1 className="text-4xl font-bold mb-3" style={{ color: '#0f172a' }}>
          {paid ? "Your postcard is on its way!" : "Confirming your payment…"}
        </h1>
        <p className="text-lg" style={{ color: '#475569' }}>
          {paid ? (
            <>
              We&apos;ll print it and mail it to{" "}
              <span className="font-medium" style={{ color: '#0f172a' }}>{order.name}</span> soon.
            </>
          ) : (
            "This usually takes a few seconds."
          )}
        </p>
      </div>

      {/* Flip Card */}
      <div className="mb-12">
        <div className="text-center mb-4">
          <p className="text-sm text-gray-600">
            Click the postcard to see the {isFlipped ? 'front' : 'back'}
          </p>
        </div>

        <div
          className="relative mx-auto cursor-pointer"
          onClick={() => setIsFlipped(!isFlipped)}
          style={{ width: '100%', maxWidth: '600px', perspective: '1000px' }}
        >
          <div
            style={{
              position: 'relative',
              width: '100%',
              paddingBottom: '68%', // 6.25 x 4.25 in
              transformStyle: 'preserve-3d',
              transition: 'transform 0.6s',
              transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
            }}
          >
            {/* Front */}
            <div style={{
              position: 'absolute', width: '100%', height: '100%',
              backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden',
              overflow: 'hidden',
              boxShadow: '0 10px 25px rgba(0, 0, 0, 0.1), 0 4px 10px rgba(0, 0, 0, 0.05)',
            }}>
              {order.photoUrl.startsWith('https://res.cloudinary.com/') ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={order.photoUrl} alt="Postcard front" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <div className="w-full h-full bg-gray-200 flex items-center justify-center">
                  <span className="text-gray-400">Image not available</span>
                </div>
              )}
            </div>

            {/* Back */}
            <div style={{
              position: 'absolute', width: '100%', height: '100%',
              backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)', overflow: 'hidden',
              boxShadow: '0 10px 25px rgba(0, 0, 0, 0.1), 0 4px 10px rgba(0, 0, 0, 0.05)',
              background: 'white', border: '1px solid #e5e7eb',
            }}>
              <div style={{ width: '100%', height: '100%', display: 'grid', gridTemplateColumns: '1.5fr 1fr' }}>
                <div style={{
                  padding: '24px', borderRight: '1px solid #e5e7eb',
                  display: 'flex', flexDirection: 'column', background: '#fefefe',
                }}>
                  <div style={{ flex: 1, fontSize: '14px', lineHeight: '1.6', color: '#374151', fontFamily: `'${font}', serif` }}>
                    <div style={{ whiteSpace: 'pre-wrap' }}>{order.message}</div>
                  </div>
                  {order.signature && (
                    <div style={{ marginTop: 'auto', paddingTop: '16px', borderTop: '1px solid rgba(0, 0, 0, 0.1)' }}>
                      <div style={{ fontSize: '14px', color: '#4b5563', fontStyle: 'italic' }}>— {order.signature}</div>
                    </div>
                  )}
                </div>

                <div style={{
                  padding: '60px 20px 20px 20px', background: '#ffffff',
                  display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', position: 'relative',
                }}>
                  <div style={{
                    position: 'absolute', top: '16px', right: '16px', width: '60px', height: '60px',
                    borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '9px', color: '#d1d5db', border: '2px dashed #e5e7eb', fontFamily: 'monospace',
                  }}>
                    STAMP
                  </div>
                  <div style={{ fontSize: '13px', lineHeight: '1.5', fontFamily: 'Special Elite, serif' }}>
                    <div>{order.name}</div>
                    <div>{order.city}, {order.state}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Order Details */}
      <div className="bg-white rounded-xl shadow-sm p-6 mb-8">
        <h2 className="text-xl font-bold mb-4">Order Details</h2>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-600">Status</span>
            <span className={`font-medium ${order.status === "problem" || order.status === "returned" ? "text-red-600" : "text-green-600"}`}>
              {STATUS_TEXT[order.status]}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Recipient</span>
            <span className="font-medium">{order.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Expected delivery</span>
            <span className="font-medium">5-7 business days</span>
          </div>
        </div>
        <p className="text-xs text-gray-500 mt-4">
          Bookmark this page to check on your postcard later. Anyone with this link can see the order, so keep it to yourself.
        </p>
      </div>

      <div className="text-center">
        <a href="/" className="inline-block px-6 py-3 rounded-full bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors">
          Send another postcard
        </a>
      </div>
    </main>
  );
}
