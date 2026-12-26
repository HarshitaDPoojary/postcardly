# Postcardly

A Next.js application that allows users to send real physical postcards by uploading a photo, writing a personalized message, and entering a recipient's address. The postcard is printed and mailed via USPS using the Lob API.

## Features

- **Address Verification**: Google Places autocomplete and Lob address verification
- **Image Upload**: Cloudinary integration for photo processing (600x400 landscape format)
- **Rich Text Editor**: Customizable message with multiple fonts, formatting, and alignment options
- **Payment Processing**: Stripe integration for secure payments ($4.00 per postcard)
- **Physical Mailing**: Automated postcard printing and mailing via Lob API
- **Order Management**: Secure admin panel to view orders
- **Data Encryption**: Messages and signatures encrypted in Supabase database

## Tech Stack

- **Framework**: Next.js 14.2.5 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS + Custom CSS
- **Database**: Supabase (PostgreSQL)
- **Payment**: Stripe
- **Image Storage**: Cloudinary
- **Mailing API**: Lob
- **Address Verification**: Google Places API + Lob

## Prerequisites

- Node.js 18+ installed
- Stripe account (test mode)
- Stripe CLI installed
- Supabase account and project
- Cloudinary account
- Lob account (test mode)
- Google Cloud Platform account (Places API enabled)

## Environment Variables

Copy [`.env.example`](.env.example) to `.env.local` and fill it in. The server checks every
setting when it starts (`lib/env.ts`): in production a missing or malformed value stops it from
booting, in development it is printed as a warning.

Optional services switch off cleanly when their keys are missing:

| Service | Keys | Without it |
|---|---|---|
| Upstash Redis | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Rate limits are counted per server instance |
| Cloudflare Turnstile | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | No bot check on the Pay step |
| Resend | `RESEND_API_KEY`, `EMAIL_FROM` | No order emails (customers still have their order page) |
| Google sign-in | `NEXT_PUBLIC_GOOGLE_SIGN_IN=true`, plus Google enabled in Supabase | Email sign-in links only |

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd postcardly
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   - Copy `.env.example` to `.env.local`
   - Fill in all required API keys and secrets

4. **Set up Supabase database**
   Create an `orders` table with the following schema:
   ```sql
   CREATE TABLE orders (
     id BIGSERIAL PRIMARY KEY,
     created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
     stripe_session_id TEXT,
     stripe_payment_intent_id TEXT,
     amount_cents INTEGER,
     currency TEXT,
     recipient_name TEXT,
     address_line1 TEXT,
     address_line2 TEXT,
     city TEXT,
     state TEXT,
     zip TEXT,
     photo_url TEXT,
     photo_public_id TEXT,
     message_ciphertext TEXT,
     message_iv TEXT,
     message_auth_tag TEXT,
     signature_ciphertext TEXT,
     signature_iv TEXT,
     signature_auth_tag TEXT,
     font_family TEXT,
     font_variant TEXT,
     lob_postcard_id TEXT,
     lob_status TEXT
   );
   ```
   Then run, in order, `migration_payment_reliability.sql`, `migration_phase2.sql` and
   `migration_phase3.sql` in the Supabase SQL editor.

   **Admin account**: in Supabase go to Authentication → Users → Add user, using the admin's
   email, then run `INSERT INTO admins (email) VALUES ('you@example.com');`. Under
   Authentication → URL Configuration, add `http://localhost:3000/auth/callback` and your
   production `https://yourdomain.com/auth/callback` to the redirect URLs.

5. **Generate encryption key**
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```
   Add the output to `POSTCARD_ENCRYPTION_KEY` in `.env.local`

## Development

1. **Start the development server**
   ```bash
   npm run dev
   ```

2. **Start Stripe webhook listener** (in a separate terminal)
   ```bash
   stripe listen --forward-to localhost:3000/api/stripe-webhook
   ```
   Copy the webhook signing secret (`whsec_...`) and update `STRIPE_WEBHOOK_SECRET` in `.env.local`

3. **Open the application**
   Navigate to `http://localhost:3000`

## Testing Payments

Use Stripe test card numbers:
- **Success**: `4242 4242 4242 4242`
- **Decline**: `4000 0000 0000 0002`

Use any future expiration date, any 3-digit CVC, and any ZIP code.

## Project Structure

```
postcardly/
├── app/
│   ├── admin/          # Admin panel to view orders
│   ├── api/            # API routes
│   │   ├── address-from-place/
│   │   ├── auto-complete-address/
│   │   ├── create-checkout-session/
│   │   ├── get-session/
│   │   ├── stripe-webhook/
│   │   ├── upload-image/
│   │   └── verify-address/
│   ├── success/        # Success page after payment
│   ├── globals.css     # Global styles
│   ├── layout.tsx      # Root layout
│   └── page.tsx        # Main postcard creation page
├── lib/
│   ├── crypto.ts       # Encryption utilities
│   └── supabaseAdmin.ts # Supabase client
├── .env.local          # Environment variables
├── next.config.mjs     # Next.js configuration
├── package.json        # Dependencies
├── tsconfig.json       # TypeScript configuration
└── README.md           # This file
```

## Key Features Implementation

### 4-Step Postcard Creation Flow

1. **Recipient Details**: Enter name and address with autocomplete and verification
2. **Front Image**: Upload photo (auto-resized to 600x400 landscape)
3. **Message & Design**: Rich text editor with multiple fonts and formatting
4. **Send**: Stripe checkout and Lob postcard creation

### Customer accounts (optional)

Guests check out without signing in; Stripe collects their email. Customers who sign in at `/login`
(email link, or Google if enabled) get:
- `/account`: every postcard they sent, with status, and their saved addresses
- A saved-address picker on the first step, and "Save this address" at checkout
- Earlier guest orders paid with the same email, attached to the account on sign-in

### Order emails

With Resend configured, customers get one email each when the card goes to print, is delivered,
is returned, or is refunded. Each is sent at most once per order (`order_emails` table).

### Admin Panel

Sign in at `/admin/login` with an email listed in the `admins` table (a magic link is emailed).
The admin page shows recent orders with:
- Photo thumbnail, for reviewing what was printed
- Recipient information
- Order amount
- Lob status and postcard ID
- Search functionality

### Security

- Orders are saved, encrypted (AES-256-GCM), before payment; Stripe only receives a draft id, never names, addresses or messages
- Customers see their order at a private link (`/success?order=<random token>`) that shows no street address
- Formatted messages are rebuilt from an allowlist of tags, styles and fonts before they are stored or printed
- Admin sign-in through Supabase Auth, limited to the `admins` table
- Per-visitor rate limits on upload, address lookup, checkout and order pages (`lib/rateLimit.ts`); webhooks are never limited
- Optional Cloudflare Turnstile bot check before checkout
- Security headers (CSP, HSTS, frame denial, strict referrer) in `next.config.mjs`
- Cloudinary URL validation and Lob field-length checks before payment

## Payment and mailing reliability

| Problem | What the app does |
|---|---|
| Stripe sends the same payment twice | A unique index allows one order per payment, and Lob gets the same idempotency key |
| The order cannot be saved | Answers 500, so Stripe sends the event again |
| Lob is down | Marks the order `retrying`, and Stripe's retry finishes it |
| Lob refuses the postcard (400 or 422) | Refunds the customer |
| The order is still unfinished after 23 hours | Marks it `needs_review`, because retrying could mail twice |
| A Lob webhook is unsigned | Rejects it |
| Lob webhooks arrive out of order | An older status never replaces a newer one |

Run the tests with `npm test`. They need no accounts or keys.

## API Routes

- `POST /api/verify-address` - Verify delivery address
- `POST /api/upload-image` - Upload image to Cloudinary
- `POST /api/create-checkout-session` - Create Stripe payment session
- `POST /api/stripe-webhook` - Handle successful payments and create postcards
- `POST /api/lob-webhook` - Update delivery status from signed Lob events
- `GET /api/orders/[token]` - The customer's private view of one order
- `GET /auth/callback` - Completes a sign-in link (customer or admin)
- `POST /auth/logout` - Signs out
- `GET /api/account/addresses`, `DELETE /api/account/addresses/[id]` - The signed-in customer's saved addresses

Pages: `/terms`, `/privacy`, `/refunds` and `/contact` are starting templates: have them reviewed
before launch, and set `NEXT_PUBLIC_SUPPORT_EMAIL`.
- `GET /api/auto-complete-address` - Google Places autocomplete
- `GET /api/address-from-place` - Get full address from Place ID

## Deployment

1. **Build the application**
   ```bash
   npm run build
   ```

2. **Set up production environment variables**
   - Update `NEXT_PUBLIC_BASE_URL` to your production domain
   - Use production API keys for Stripe, Lob, etc.
   - Configure Stripe webhook endpoint in Stripe Dashboard (`checkout.session.completed` and `charge.refunded`)

3. **Deploy to Vercel** (recommended)
   ```bash
   vercel --prod
   ```

4. **Configure webhooks**
   - Add webhook endpoint in Stripe Dashboard: `https://yourdomain.com/api/stripe-webhook`
   - Add webhook endpoint in Lob Dashboard: `https://yourdomain.com/api/lob-webhook`

## License

MIT

## Support

For issues or questions, please open an issue in the repository.
