-- ============================================================================
-- Non-Destructive Migration: GPS Address Pinning & Live Delivery Tracking
-- Run this in Supabase Dashboard -> SQL Editor (safe to run multiple times)
-- ============================================================================

ALTER TABLE user_addresses
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS delivery_lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS delivery_lng DOUBLE PRECISION;

ALTER TABLE delivery_assignments
  ADD COLUMN IF NOT EXISTS driver_lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS driver_lng DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS location_updated_at TIMESTAMPTZ;

-- Optional Kitchen origin coordinates for live customer delivery tracking map
INSERT INTO business_settings (setting_key, setting_value, description)
VALUES
  ('kitchen_lat', '16.5062', 'HomeFood Kitchen latitude for live delivery map'),
  ('kitchen_lng', '80.6480', 'HomeFood Kitchen longitude for live delivery map')
ON CONFLICT (setting_key) DO NOTHING;
