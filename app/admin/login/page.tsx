import SignInForm from "@/components/SignInForm";

export default function AdminLogin({ searchParams }: { searchParams: { error?: string } }) {
  return (
    <main className="max-w-sm mx-auto py-20 px-4">
      <h1 className="text-2xl font-bold mb-4">Admin sign in</h1>
      {/* Admins are created in the Supabase dashboard; this form never signs anyone up. */}
      <SignInForm next="/admin" createUser={false} error={Boolean(searchParams.error)} />
    </main>
  );
}
