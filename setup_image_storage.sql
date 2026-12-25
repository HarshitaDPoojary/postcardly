-- Setup for Cloudinary image upload integration
-- Images will be stored in the existing orders table:
-- photo_url: Cloudinary URL
-- photo_public_id: Cloudinary public ID

-- No additional tables needed!
-- The orders table already has:
-- photo_url text not null
-- photo_public_id text

-- Optional: Add index for photo_public_id lookups
CREATE INDEX IF NOT EXISTS idx_orders_photo_public_id ON orders(photo_public_id) WHERE photo_public_id IS NOT NULL;

-- Optional: Add a trigger to update updated_at column in orders table
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger if it doesn't exist
DROP TRIGGER IF EXISTS update_orders_updated_at ON orders;
CREATE TRIGGER update_orders_updated_at 
    BEFORE UPDATE ON orders 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();