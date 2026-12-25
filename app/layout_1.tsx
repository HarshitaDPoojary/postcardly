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
      <head>
        {/* Preload basic font for UI */}
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="bg-slate-50 text-slate-900 antialiased">
        <div className="min-h-screen flex flex-col">
          <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
            <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-indigo-600 rounded-md flex items-center justify-center text-white font-bold text-lg">P</div>
                <span className="font-bold text-lg tracking-tight text-slate-800">Postcardly</span>
              </div>
              <nav className="text-sm font-medium text-slate-500">
                Step-by-Step Creator
              </nav>
            </div>
          </header>
          <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-8">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}