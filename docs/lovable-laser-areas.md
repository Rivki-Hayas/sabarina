# Database change for Lovable: a duration for every laser area

Please apply the SQL below as **one new migration**, exactly as written, then regenerate the Supabase types.
The app code that uses it is already in the repository and works both before and after the migration.

- New table `public.service_areas`: readable by everyone, writable by the manager only (`is_admin()`).
- `book_appointment_verified` gets an optional `p_area_ids`; with it, the appointment lasts the sum of the areas' minutes
  (never shorter than the treatment's own duration while one of them has no time).
- It must stay executable by `service_role` only. Do not grant it to `anon` or `authenticated`.

```sql
-- 1. The areas of a treatment and the time of each, edited by the manager.
CREATE TABLE public.service_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  group_name text NOT NULL CHECK (length(group_name) BETWEEN 1 AND 40),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  minutes integer CHECK (minutes BETWEEN 1 AND 480),
  covers_group boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  UNIQUE (service_id, name)
);
GRANT SELECT ON public.service_areas TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.service_areas TO authenticated;
GRANT ALL ON public.service_areas TO service_role;
ALTER TABLE public.service_areas ENABLE ROW LEVEL SECURITY;
CREATE POLICY service_areas_read ON public.service_areas FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY service_areas_insert ON public.service_areas FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY service_areas_update ON public.service_areas FOR UPDATE TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY service_areas_delete ON public.service_areas FOR DELETE TO authenticated USING ((SELECT public.is_admin()));

-- 2. The known areas for the laser treatment, with no time yet (the manager fills it in).
INSERT INTO public.service_areas (service_id, group_name, name, covers_group, sort_order)
SELECT s.id, a.group_name, a.name, a.covers_group, a.sort_order
FROM public.services s CROSS JOIN (VALUES
  ('פנים','כל הפנים',true,1),
  ('פנים','שפם',false,2),
  ('פנים','סנטר',false,3),
  ('פנים','לחיים',false,4),
  ('פנים','פאות',false,5),
  ('פנים','בין הגבות',false,6),
  ('פנים','צוואר',false,7),
  ('פנים','עורף',false,8),
  ('גוף','בתי שחי',false,9),
  ('גוף','ידיים מלאות',false,10),
  ('גוף','חצי ידיים',false,11),
  ('גוף','כפות ידיים',false,12),
  ('גוף','רגליים מלאות',false,13),
  ('גוף','חצי רגליים',false,14),
  ('גוף','כפות רגליים',false,15),
  ('גוף','גב',false,16),
  ('גוף','כתפיים',false,17),
  ('גוף','בטן',false,18)
) AS a(group_name, name, covers_group, sort_order)
WHERE s.name LIKE '%לייזר%';

-- 3. Booking: the appointment is as long as the chosen areas. Everything else is unchanged.
DROP FUNCTION public.book_appointment_verified(uuid, timestamptz, text, text, text, text, uuid);
CREATE FUNCTION public.book_appointment_verified(p_service_id uuid, p_start timestamptz, p_name text, p_phone text, p_notes text, p_email text, p_user_id uuid, p_area_ids uuid[] DEFAULT NULL)
 RETURNS TABLE(id uuid, service_name text, appointment_start timestamptz, appointment_end timestamptz, price numeric)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE svc public.services; local_start timestamp; local_end timestamp; finish timestamptz; aid uuid; normalized_phone text; clean_email text; mins integer; found_areas integer; total_minutes integer; all_timed boolean;
BEGIN
 normalized_phone:=regexp_replace(p_phone,'[[:space:]-]','','g');
 clean_email:=nullif(lower(trim(p_email)),'');
 IF length(trim(p_name)) NOT BETWEEN 2 AND 100 OR normalized_phone !~ '^0[2-9][0-9]{7,8}$' OR coalesce(length(p_notes),0)>1000 THEN RAISE EXCEPTION 'פרטים לא תקינים' USING ERRCODE='22023'; END IF;
 IF clean_email IS NOT NULL AND (length(clean_email)>254 OR clean_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') THEN RAISE EXCEPTION 'כתובת האימייל אינה תקינה' USING ERRCODE='22023'; END IF;
 SELECT * INTO svc FROM public.services s WHERE s.id=p_service_id AND s.is_active; IF NOT FOUND THEN RAISE EXCEPTION 'הטיפול אינו זמין' USING ERRCODE='22023'; END IF;
 IF p_start<=now() OR p_start>now()+interval '60 days' THEN RAISE EXCEPTION 'בחרי מועד עתידי בטווח 60 יום' USING ERRCODE='22023'; END IF;
 mins:=svc.duration_minutes;
 IF coalesce(cardinality(p_area_ids),0)>0 THEN
  SELECT count(*), coalesce(sum(a.minutes),0), coalesce(bool_and(a.minutes IS NOT NULL),false) INTO found_areas, total_minutes, all_timed
    FROM public.service_areas a WHERE a.service_id=svc.id AND a.id=ANY(p_area_ids);
  IF found_areas<>(SELECT count(DISTINCT x) FROM unnest(p_area_ids) x) THEN RAISE EXCEPTION 'אחד האזורים שבחרת כבר אינו זמין. רענני את הדף ובחרי שוב' USING ERRCODE='22023'; END IF;
  mins:=CASE WHEN all_timed THEN total_minutes ELSE greatest(svc.duration_minutes,total_minutes) END;
 END IF;
 local_start:=p_start AT TIME ZONE 'Asia/Jerusalem'; finish:=p_start+make_interval(mins=>mins); local_end:=finish AT TIME ZONE 'Asia/Jerusalem';
 IF public.is_closed_date(local_start::date) THEN RAISE EXCEPTION 'הקליניקה סגורה בתאריך הזה. בחרי תאריך אחר' USING ERRCODE='22023'; END IF;
 IF local_start::date<>local_end::date OR extract(minute FROM local_start)::integer%15<>0 OR extract(second FROM local_start)<>0
    OR NOT EXISTS(SELECT 1 FROM public.day_windows(local_start::date) w WHERE local_start::time>=w.win_start AND local_end::time<=w.win_end)
 THEN RAISE EXCEPTION 'המועד מחוץ לשעות הפעילות' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(61001);
 IF EXISTS(SELECT 1 FROM public.blocked_times b WHERE tstzrange(b.start_datetime,b.end_datetime,'[)') && tstzrange(p_start,finish,'[)')) THEN RAISE EXCEPTION 'השעה נתפסה הרגע. בחרי שעה אחרת' USING ERRCODE='23P01'; END IF;
 IF (SELECT count(*) FROM public.appointments a WHERE a.customer_phone=normalized_phone AND a.status='confirmed' AND a.start_time>now())>=3 THEN RAISE EXCEPTION 'כבר נקבעו שלושה תורים עתידיים למספר הזה.' USING ERRCODE='22023'; END IF;
 INSERT INTO public.appointments(service_id,user_id,customer_name,customer_phone,customer_notes,customer_email,start_time,end_time) VALUES(svc.id,p_user_id,trim(p_name),normalized_phone,p_notes,clean_email,p_start,finish) RETURNING appointments.id INTO aid;
 RETURN QUERY SELECT aid,svc.name,p_start,finish,svc.price;
END $$;
REVOKE ALL ON FUNCTION public.book_appointment_verified(uuid, timestamptz, text, text, text, text, uuid, uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.book_appointment_verified(uuid, timestamptz, text, text, text, text, uuid, uuid[]) TO service_role;
```
