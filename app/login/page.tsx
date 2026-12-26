import type { Metadata } from "next";
import SignInForm from "@/components/SignInForm";
import { safeNextPath } from "@/lib/safeNext";

export const metadata: Metadata = { title: "Sign in · Postcardly" };

export default function Login({ searchParams }: { searchParams: { next?: string; error?: string } }) {
  return (
    <main className="max-w-sm mx-auto py-20 px-4">
      <h1 className="text-2xl font-bold mb-2">Sign in</h1>
      <p className="text-sm text-gray-600 mb-6">
        See your past postcards and reuse saved addresses. You can always check out as a guest.
      </p>
      <SignInForm
        next={safeNextPath(searchParams.next, "/account")}
        createUser
        error={Boolean(searchParams.error)}
      />
    </main>
  );
}
