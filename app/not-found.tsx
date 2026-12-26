export default function NotFound() {
  return (
    <main className="max-w-xl mx-auto py-24 px-4 text-center">
      <div className="text-5xl mb-4">📭</div>
      <h1 className="text-2xl font-bold mb-2">This page got lost in the mail</h1>
      <p className="text-slate-600 mb-6">We couldn&apos;t find what you were looking for.</p>
      <a href="/" className="inline-block px-6 py-3 rounded-full bg-blue-600 text-white font-semibold">
        Send a postcard
      </a>
    </main>
  );
}
