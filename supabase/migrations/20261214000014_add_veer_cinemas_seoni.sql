-- ============================================================================
-- MIGRATION: 014_add_veer_cinemas_seoni
-- Adds "Veer Cinemas, Seoni" as the third theatre property.
-- Safe and idempotent for both QA and PROD Supabase projects.
-- Includes:
--   1. Theatre record (slug = 'seoni')
--   2. 2 Screens (Screen 1, Screen 2)
--   3. Starter categories (clean slate for Seoni products)
--   4. Storage RLS fix so admins with menu permission can upload images too
-- ============================================================================

-- 1. Create Veer Cinemas, Seoni
INSERT INTO public.theatres (id, name, slug, address, settings, active)
VALUES (
  'c0000000-0000-0000-0000-000000000003',
  'Veer Cinemas, Seoni',
  'seoni',
  'Seoni, Madhya Pradesh 480661',
  '{"currency": "INR", "timezone": "Asia/Kolkata", "gst_number": "", "city": "Seoni"}',
  true
) ON CONFLICT (slug) DO NOTHING;

-- 2 & 3. Auditoriums (2 screens) and Starter Categories for Seoni
DO $$
DECLARE
  seoni_id UUID;
BEGIN
  SELECT id INTO seoni_id FROM public.theatres WHERE slug = 'seoni' LIMIT 1;

  IF seoni_id IS NOT NULL THEN
    -- 2 Screens
    INSERT INTO public.auditoriums (theatre_id, name, total_seats, display_order, active)
    VALUES
      (seoni_id, 'Screen 1', 180, 1, true),
      (seoni_id, 'Screen 2', 180, 2, true)
    ON CONFLICT (theatre_id, name) DO NOTHING;

    -- Starter Categories (clean slate with 0 dummy products)
    INSERT INTO public.categories (theatre_id, name, display_order, active)
    VALUES
      (seoni_id, 'Popcorn & Snacks', 1, true),
      (seoni_id, 'Beverages',        2, true),
      (seoni_id, 'Combos',           3, true),
      (seoni_id, 'Nachos & Sides',   4, true),
      (seoni_id, 'Hot Food',         5, true)
    ON CONFLICT (theatre_id, name) DO NOTHING;
  END IF;
END $$;

-- 4. Allow 'admin' role (in addition to 'menu' and 'super_admin') to upload/delete product images
DROP POLICY IF EXISTS "product_images_menu_upload" ON storage.objects;
CREATE POLICY "product_images_menu_upload" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'product-images'
    AND public.current_user_role() IN ('menu', 'admin', 'super_admin')
  );

DROP POLICY IF EXISTS "product_images_menu_delete" ON storage.objects;
CREATE POLICY "product_images_menu_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'product-images'
    AND public.current_user_role() IN ('menu', 'admin', 'super_admin')
  );
