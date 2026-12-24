CREATE OR REPLACE FUNCTION public.is_closed_date(d date)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT coalesce((SELECT c.is_closed FROM public.closed_days c WHERE c.date=d), extract(dow FROM d)=6)
$function$;

DROP POLICY clinic_details_read ON public.clinic_details;
CREATE POLICY clinic_details_read ON public.clinic_details
  FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

DROP POLICY closed_days_read ON public.closed_days;
CREATE POLICY closed_days_read ON public.closed_days
  FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));