DROP POLICY product_images_read ON storage.objects;
CREATE POLICY product_images_read ON storage.objects
 FOR SELECT TO authenticated
 USING (
   bucket_id = 'product-images'
   AND (SELECT public.is_admin())
 );
REVOKE ALL ON public.closed_days FROM anon;