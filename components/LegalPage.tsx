// Shared layout for the Terms, Privacy, Refunds and Contact pages.
export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "";
export const LAST_UPDATED = "December 2026";

export function SupportLink() {
  return SUPPORT_EMAIL ? (
    <a href={`mailto:${SUPPORT_EMAIL}`} className="underline">{SUPPORT_EMAIL}</a>
  ) : (
    <a href="/contact" className="underline">our contact page</a>
  );
}

export default function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="max-w-2xl mx-auto py-12 px-4 text-slate-800 leading-relaxed">
      <h1 className="text-3xl font-bold mb-1">{title}</h1>
      <p className="text-sm text-slate-500 mb-8">Last updated {LAST_UPDATED}</p>
      <div className="space-y-4 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:mt-8 [&_ul]:list-disc [&_ul]:pl-6">
        {children}
      </div>
    </main>
  );
}
