import type { Metadata } from "next";
import LegalPage, { SupportLink } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy · Postcardly" };

export default function Privacy() {
  return (
    <LegalPage title="Privacy policy">
      <p>This page explains what we collect to mail your postcard, who we share it with, and your choices.</p>

      <h2>What we collect</h2>
      <ul>
        <li>The recipient&apos;s name and mailing address.</li>
        <li>Your photo, message and signature.</li>
        <li>Your email address, from checkout or from signing in.</li>
        <li>
          Payment details, which are handled by Stripe. We never see or store your full card number.
        </li>
        <li>Basic technical data, such as your IP address, used to prevent abuse and keep the site secure.</li>
      </ul>

      <h2>How we use it</h2>
      <p>
        Only to print and mail your order, send you emails about it, show you your order history, prevent fraud
        and abuse, and meet legal obligations. We do not sell your data or use it for advertising.
      </p>

      <h2>How we protect it</h2>
      <p>
        Messages and order details are encrypted when we store them. Your order page is reachable only through a
        private link, and it does not show the recipient&apos;s street address.
      </p>

      <h2>Who we share it with</h2>
      <ul>
        <li><strong>Lob</strong> prints and mails the postcard, so it receives the photo, message and address.</li>
        <li><strong>Stripe</strong> processes your payment.</li>
        <li><strong>Cloudinary</strong> stores and prepares your photo.</li>
        <li><strong>Supabase</strong> hosts our database and sign-in.</li>
        <li><strong>Google</strong> suggests and checks addresses as you type them.</li>
        <li>Our email provider sends you order emails.</li>
      </ul>

      <h2>How long we keep it</h2>
      <p>
        We keep order details for as long as we need them to handle questions, refunds and our records. You can
        ask us to delete your account and orders sooner.
      </p>

      <h2>Your choices</h2>
      <p>
        You can check out without an account. To see, correct or delete your data, write to <SupportLink />.
      </p>
    </LegalPage>
  );
}
