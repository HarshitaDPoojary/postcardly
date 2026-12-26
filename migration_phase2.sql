-- Phase 2: drafts, private order links, rich text, and admin accounts.
-- Run once in the Supabase SQL editor, after migration_payment_reliability.sql
-- and before deploying the matching code.

-- What the customer wrote, saved before they pay. Stripe only carries the draft id,
-- so names, addresses and messages are never stored in Stripe.
CREATE TABLE IF NOT EXISTS drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Unguessable token for the customer's private order page (/success?order=...).
  public_token TEXT NOT NULL UNIQUE,
  -- The whole order as encrypted JSON (see lib/drafts.ts).
  payload_ciphertext TEXT NOT NULL,
  payload_iv TEXT NOT NULL,
  payload_auth_tag TEXT NOT NULL,
  photo_public_id TEXT,
  stripe_session_id TEXT UNIQUE
);
CREATE INDEX IF NOT EXISTS drafts_created_at_idx ON drafts (created_at);
ALTER TABLE drafts ENABLE ROW LEVEL SECURITY;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS draft_id UUID REFERENCES drafts (id),
  ADD COLUMN IF NOT EXISTS public_token TEXT,
  ADD COLUMN IF NOT EXISTS message_html_ciphertext TEXT,
  ADD COLUMN IF NOT EXISTS message_html_iv TEXT,
  ADD COLUMN IF NOT EXISTS message_html_auth_tag TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS orders_public_token_key ON orders (public_token);

-- People allowed into /admin. Add yourself after running this file:
--   INSERT INTO admins (email) VALUES ('you@example.com');
CREATE TABLE IF NOT EXISTS admins (
  email TEXT PRIMARY KEY CHECK (email = lower(email)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- No policies: only the server's service role key can read these tables.
ALTER TABLE admins ENABLE ROW LEVEL SECURITY;
