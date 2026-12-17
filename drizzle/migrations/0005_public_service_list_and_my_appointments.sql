CREATE FUNCTION public.list_public_services() RETURNS TABLE(id uuid,name text,description text,duration_minutes integer,price numeric,is_active boolean,suitable_for text,preparation text,aftercare text,important_info text,sort_order integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT s.id,s.name,s.description,s.duration_minutes,s.price,true,s.suitable_for,s.preparation,s.aftercare,s.important_info,s.sort_order FROM public.services s WHERE s.is_active
 UNION ALL
 SELECT s.id,s.name,NULL,NULL,NULL,false,NULL,NULL,NULL,NULL,s.sort_order FROM public.services s WHERE NOT EXISTS(SELECT 1 FROM public.services a WHERE a.is_active)
 ORDER BY 11,2 $$;
REVOKE ALL ON FUNCTION public.list_public_services() FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.list_public_services() TO anon,authenticated,service_role;

CREATE FUNCTION public.my_appointments() RETURNS TABLE(id uuid,service_id uuid,service_name text,service_active boolean,start_time timestamptz,end_time timestamptz,status text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT a.id,a.service_id,s.name,s.is_active,a.start_time,a.end_time,a.status FROM public.appointments a JOIN public.services s ON s.id=a.service_id WHERE a.user_id=(select auth.uid()) ORDER BY a.start_time DESC LIMIT 200 $$;
REVOKE ALL ON FUNCTION public.my_appointments() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.my_appointments() TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.create_customer_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p text:=regexp_replace(coalesce(NEW.raw_user_meta_data->>'phone',''),'[[:space:]-]','','g');
BEGIN
 INSERT INTO public.profiles(id,display_name,phone) VALUES(NEW.id,left(coalesce(NEW.raw_user_meta_data->>'display_name',''),100),CASE WHEN p ~ '^0[2-9][0-9]{7,8}$' THEN p ELSE '' END);
 RETURN NEW;
END $$;