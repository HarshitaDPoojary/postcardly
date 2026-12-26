import type { Metadata } from "next";
import LegalPage, { SupportLink } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Refunds · Postcardly" };

export default function Refunds() {
  return (
    <LegalPage title="Refund policy">
      <h2>Refunded automatically</h2>
      <p>
        If our printing partner cannot accept your postcard, for example because the address cannot be mailed
        to, we refund you in full and email you. You do not need to do anything.
      </p>

      <h2>Refunds we will help with</h2>
      <ul>
        <li>The printed card has a defect, such as a damaged or wrongly printed image.</li>
        <li>The card has not arrived 15 business days after it was mailed.</li>
        <li>We made a mistake with your order.</li>
      </ul>

      <h2>What we cannot refund</h2>
      <ul>
        <li>Cards already mailed to the address you confirmed, if that address was wrong.</li>
        <li>Changes of mind after the card has gone to print, which happens within minutes of payment.</li>
      </ul>

      <h2>How to ask</h2>
      <p>
        Write to <SupportLink /> with the link to your order page. Refunds go back to the card you paid with and
        usually show up within 5 to 10 business days.
      </p>
    </LegalPage>
  );
}
