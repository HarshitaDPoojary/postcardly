-- Phase 3: customer accounts, saved addresses, and order emails.
-- Run once in the Supabase SQL editor, after migration_phase2.sql.

-- Who placed the order: a signed-in customer, and/or the email Stripe collected.
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS customer_email TEXT;
CREATE INDEX IF NOT EXISTS orders_user_id_idx ON orders (user_id);
CREATE INDEX IF NOT EXISTS orders_customer_email_idx ON orders (lower(customer_email));

ALTER TABLE drafts
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users (id) ON DELETE CASCADE;

-- Addresses a signed-in customer chose to keep. They were verified before being saved.
CREATE TABLE IF NOT EXISTS saved_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  name TEXT NOT NULL,
  line1 TEXT NOT NULL,
  line2 TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  zip TEXT NOT NULL,
  UNIQUE (user_id, name, line1, line2, zip)
);
ALTER TABLE saved_addresses ENABLE ROW LEVEL SECURITY;

-- The server reads these with the service role key. These policies are a second lock,
-- in case the public anon key is ever used to query the tables directly.
DROP POLICY IF EXISTS "own addresses" ON saved_addresses;
CREATE POLICY "own addresses" ON saved_addresses
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "own orders" ON orders;
CREATE POLICY "own orders" ON orders FOR SELECT USING (auth.uid() = user_id);

-- One row per email sent, so a webhook delivered twice never emails twice.
CREATE TABLE IF NOT EXISTS order_emails (
  order_id BIGINT NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (order_id, kind)
);
ALTER TABLE order_emails ENABLE ROW LEVEL SECURITY;
