DROP POLICY product_images_read ON storage.objects;
CREATE POLICY product_images_read ON storage.objects
 FOR SELECT TO authenticated
 USING (
   bucket_id = 'product-images'
   AND (
     owner_id = (SELECT auth.uid()::text)
     OR (SELECT public.is_admin())
   )
 );