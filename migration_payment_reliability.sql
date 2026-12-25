-- Run once in the Supabase SQL editor, before deploying the new code.
-- If the unique index fails, the table already has duplicate orders. Find them with:
--   SELECT stripe_session_id, count(*) FROM orders GROUP BY 1 HAVING count(*) > 1;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS refunded_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS lob_last_event TEXT,
  ADD COLUMN IF NOT EXISTS lob_last_event_at TIMESTAMPTZ;

-- One payment can only ever create one order.
CREATE UNIQUE INDEX IF NOT EXISTS orders_stripe_session_id_key ON orders (stripe_session_id);
CREATE INDEX IF NOT EXISTS orders_lob_postcard_id_idx ON orders (lob_postcard_id);

-- Orders contain names and addresses. Only the server's service role key should read them.
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
