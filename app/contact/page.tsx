import type { Metadata } from "next";
import LegalPage, { SUPPORT_EMAIL } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Contact · Postcardly" };

export default function Contact() {
  return (
    <LegalPage title="Contact us">
      {SUPPORT_EMAIL ? (
        <p>
          Email <a href={`mailto:${SUPPORT_EMAIL}`} className="underline">{SUPPORT_EMAIL}</a> and we will get back
          to you within two business days.
        </p>
      ) : (
        <p>Support email coming soon.</p>
      )}
      <p>
        If your question is about an order, include the link to your order page (it is in your confirmation email,
        and in <a href="/account" className="underline">your account</a> if you signed in).
      </p>
    </LegalPage>
  );
}
