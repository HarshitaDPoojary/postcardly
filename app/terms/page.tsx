import type { Metadata } from "next";
import LegalPage, { SupportLink } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms · Postcardly" };

export default function Terms() {
  return (
    <LegalPage title="Terms of service">
      <p>
        These terms cover your use of Postcardly to design, pay for and mail printed postcards. By placing an
        order you agree to them.
      </p>

      <h2>What we do</h2>
      <p>
        You upload a photo, write a message and give us a United States address. We print the card through our
        printing partner and hand it to USPS. Delivery usually takes 5 to 7 business days, but USPS sets the
        actual timing and we cannot guarantee a delivery date.
      </p>

      <h2>Your content</h2>
      <ul>
        <li>You must own the photo and message you send, or have permission to use them.</li>
        <li>
          You may not send anything illegal, threatening, harassing, hateful, sexually explicit, or that infringes
          someone else&apos;s rights, and you may not use Postcardly to contact someone who has asked you not to.
        </li>
        <li>
          We may refuse, cancel or refund any order we believe breaks these rules. Our printing partner may also
          reject content under its own policies.
        </li>
        <li>You keep ownership of your content. You let us use it only to print, mail and support your order.</li>
      </ul>

      <h2>Addresses</h2>
      <p>
        You are responsible for the recipient&apos;s name and address. We check addresses with postal data before
        you pay, but a card sent to an address you confirmed is not refundable if it turns out to be wrong.
      </p>

      <h2>Payment</h2>
      <p>
        Prices are shown before checkout and charged by Stripe when you place the order. See our{" "}
        <a href="/refunds" className="underline">refund policy</a> for when you get your money back.
      </p>

      <h2>Accounts</h2>
      <p>
        An account is optional. If you create one, keep access to your email secure, since sign-in links are sent
        there. You can ask us to delete your account at any time.
      </p>

      <h2>Liability</h2>
      <p>
        Postcardly is provided as is. To the extent the law allows, our total liability for any order is limited
        to the amount you paid for it.
      </p>

      <h2>Changes and contact</h2>
      <p>
        We may update these terms; the date above shows the latest version. Questions? Write to <SupportLink />.
      </p>
    </LegalPage>
  );
}
