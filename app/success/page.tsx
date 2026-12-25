'use client';

import { useState } from "react";
import Stripe from "stripe";

export default function SuccessPage({
  searchParams,
}: {
  searchParams: { session_id?: string };
}) {
  const [isFlipped, setIsFlipped] = useState(false);
  const sessionId = searchParams.session_id;
  
  if (!sessionId) {
    return (
      <main className="max-w-xl mx-auto py-20 px-4 text-center">
        <h1 className="text-2xl font-bold mb-3">Postcardly</h1>
        <p>No session id provided.</p>
      </main>
    );
  }

  // This will need to be fetched via API route since we need client component
  return <SuccessContent sessionId={sessionId} />;
}

function SuccessContent({ sessionId }: { sessionId: string }) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Fetch session data on mount
  React.useEffect(() => {
    fetch(`/api/get-session?session_id=${sessionId}`)
      .then(r => r.json())
      .then(result => {
        setData(result);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [sessionId]);

  if (loading) {
    return (
      <main className="max-w-4xl mx-auto py-16 px-4">
        <div className="text-center">Loading...</div>
      </main>
    );
  }

  const meta = data?.metadata || {};

  return (
    <main className="max-w-4xl mx-auto py-16 px-4" style={{ 
      minHeight: '100vh',
      background: 'linear-gradient(180deg, #f6f8fb 0%, #f1f5f9 100%)'
    }}>
      {/* Header */}
      <div className="text-center mb-12">
        <div className="text-6xl mb-4">🎉</div>
        <h1 className="text-4xl font-bold mb-3" style={{ color: '#0f172a' }}>
          Your postcard is on its way!
        </h1>
        <p className="text-lg" style={{ color: '#475569' }}>
          We&apos;ll print it and mail it to{" "}
          <span className="font-medium" style={{ color: '#0f172a' }}>{meta.name}</span> soon.
        </p>
      </div>

      {/* Flip Card */}
      <div className="mb-12">
        <div className="text-center mb-4">
          <p className="text-sm text-gray-600">
            Click the postcard to see {isFlipped ? 'front' : 'back'}
          </p>
        </div>

        <div 
          className="relative mx-auto cursor-pointer"
          onClick={() => setIsFlipped(!isFlipped)}
          style={{ 
            width: '100%',
            maxWidth: '600px',
            perspective: '1000px'
          }}
        >
          <div
            style={{
              position: 'relative',
              width: '100%',
              paddingBottom: '66.67%', // 600/400 = 1.5 aspect ratio = 66.67%
              transformStyle: 'preserve-3d',
              transition: 'transform 0.6s',
              transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
            }}
          >
            {/* Front */}
            <div
              style={{
                position: 'absolute',
                width: '100%',
                height: '100%',
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                borderRadius: '0px',
                overflow: 'hidden',
                boxShadow: '0 10px 25px rgba(0, 0, 0, 0.1), 0 4px 10px rgba(0, 0, 0, 0.05)',
              }}
            >
              {meta.photoUrl && String(meta.photoUrl).startsWith('https://res.cloudinary.com/') ? (
                <img
                  src={String(meta.photoUrl)}
                  alt="Postcard front"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                  }}
                />
              ) : (
                <div className="w-full h-full bg-gray-200 flex items-center justify-center">
                  <span className="text-gray-400">Image not available</span>
                </div>
              )}
            </div>

            {/* Back */}
            <div
              style={{
                position: 'absolute',
                width: '100%',
                height: '100%',
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transform: 'rotateY(180deg)',
                borderRadius: '0px',
                overflow: 'hidden',
                boxShadow: '0 10px 25px rgba(0, 0, 0, 0.1), 0 4px 10px rgba(0, 0, 0, 0.05)',
                background: 'white',
                border: '1px solid #e5e7eb',
              }}
            >
              <div style={{
                width: '100%',
                height: '100%',
                display: 'grid',
                gridTemplateColumns: '1.5fr 1fr',
              }}>
                {/* Left side - Message */}
                <div style={{
                  padding: '24px',
                  borderRight: '1px solid #e5e7eb',
                  display: 'flex',
                  flexDirection: 'column',
                  background: '#fefefe',
                }}>
                  <div style={{ 
                    flex: 1,
                    fontSize: '14px',
                    lineHeight: '1.6',
                    color: '#374151',
                    fontFamily: 'Special Elite, serif',
                  }}>
                    {meta.message ? (
                      <div style={{ whiteSpace: 'pre-wrap' }}>
                        {String(meta.message).substring(0, 500)}
                      </div>
                    ) : (
                      <div style={{ color: '#9ca3af' }}>Write your message here...</div>
                    )}
                  </div>
                  {meta.signature && (
                    <div style={{
                      marginTop: 'auto',
                      paddingTop: '16px',
                      borderTop: '1px solid rgba(0, 0, 0, 0.1)',
                      textAlign: 'left',
                    }}>
                      <div style={{ 
                        fontSize: '14px',
                        color: '#4b5563',
                        fontStyle: 'italic',
                      }}>— {String(meta.signature).substring(0, 100)}</div>
                    </div>
                  )}
                </div>

                {/* Right side - Address */}
                <div style={{
                  padding: '60px 20px 20px 20px',
                  background: '#ffffff',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-end',
                  position: 'relative',
                }}>
                  {/* Stamp */}
                  <div style={{
                    position: 'absolute',
                    top: '16px',
                    right: '16px',
                    width: '60px',
                    height: '60px',
                    background: '#ffffff',
                    borderRadius: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '9px',
                    color: '#d1d5db',
                    border: '2px dashed #e5e7eb',
                    fontFamily: 'monospace',
                    lineHeight: '1.1',
                    textAlign: 'center',
                    fontWeight: '500',
                  }}>
                    STAMP
                  </div>

                  {/* Address */}
                  <div style={{
                    fontSize: '13px',
                    lineHeight: '1.5',
                    fontFamily: 'Special Elite, serif',
                  }}>
                    {meta.name && <div style={{ marginBottom: '0', padding: '2px 0' }}>{meta.name}</div>}
                    {meta.line1 && <div style={{ marginBottom: '0', padding: '2px 0' }}>{meta.line1}</div>}
                    {meta.line2 && <div style={{ marginBottom: '0', padding: '2px 0' }}>{meta.line2}</div>}
                    {(meta.city || meta.state || meta.zip) && (
                      <div style={{ marginBottom: '0', padding: '2px 0' }}>
                        {meta.city}, {meta.state} {meta.zip}
                      </div>
                    )}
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
            <span className="font-medium text-green-600">✓ Payment successful</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Recipient</span>
            <span className="font-medium">{meta.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Expected delivery</span>
            <span className="font-medium">5-7 business days</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="text-center space-x-4">
        <a
          href="/"
          className="inline-block px-6 py-3 rounded-full bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors"
        >
          Send another postcard
        </a>
      </div>
    </main>
  );
}

import React from "react";
