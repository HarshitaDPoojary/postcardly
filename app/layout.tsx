import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Postcardly",
  description: "Send real postcards from your browser",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900">
        <div className="min-h-screen" style={{ background: 'linear-gradient(180deg, #f6f8fb 0%, #f1f5f9 100%)' }}>
          <header className="sticky top-0 z-50" style={{ background: 'linear-gradient(180deg, #f6f8fb 0%, #f1f5f9 100%)' }}>
            <div className="max-w-6xl mx-auto px-6 py-5" style={{ display: 'flex', justifyContent: 'center' }}>
              <a href="/" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '12px' }}>
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ flexShrink: 0 }}>
                  <rect x="2" y="6" width="20" height="14" rx="2" stroke="#374151" strokeWidth="1.5" fill="#f8fafc"/>
                  <path d="M2 8 L12 13 L22 8" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round"/>
                  <path d="M2 8 L12 13 L22 8" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round" transform="translate(0, 1)"/>
                  <rect x="16" y="8" width="4" height="4" rx="0.5" stroke="#374151" strokeWidth="1" fill="white"/>
                  <path d="M17.5 10 L18 10.5 L19 9.5" stroke="#ef4444" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
                </svg>
                <h1 style={{ 
                  fontSize: '32px', 
                  fontWeight: 'bold', 
                  color: '#111827',
                  margin: 0,
                  letterSpacing: '-0.02em',
                  lineHeight: 1
                }}>
                  Postcardly
                </h1>
              </a>
            </div>
          </header>
          {children}
        </div>
      </body>
    </html>
  );
}
