ALTER TABLE public.services ADD COLUMN suitable_for text, ADD COLUMN preparation text, ADD COLUMN aftercare text, ADD COLUMN important_info text, ADD COLUMN sort_order integer NOT NULL DEFAULT 0;
UPDATE public.services s SET sort_order=o.ord FROM (VALUES ('לייזר VECTUS רפואי',1),('מזותרפיה',2),('טיפולי פנים',3),('טיפולי פלזמה',4),('שעוות',5),('מיקרובליידינג',6),('הסרת שומות ונקודות חן',7),('אפילציה',8),('עיצוב גבות וריסים',9)) o(name,ord) WHERE s.name=o.name;
CREATE INDEX services_sort_idx ON public.services(sort_order,created_at);

CREATE TYPE public.timerange AS RANGE (subtype = time);
ALTER TABLE public.working_hours DROP CONSTRAINT working_hours_day_of_week_key;
ALTER TABLE public.working_hours ADD CONSTRAINT working_hours_no_overlap EXCLUDE USING gist (day_of_week WITH =, public.timerange(start_time,end_time,'[)') WITH &&);
CREATE INDEX working_hours_day_idx ON public.working_hours(day_of_week);

CREATE TABLE public.special_hours(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 date date NOT NULL,
 start_time time NOT NULL,
 end_time time NOT NULL,
 is_working boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(end_time>start_time),
 EXCLUDE USING gist (date WITH =, public.timerange(start_time,end_time,'[)') WITH &&)
);
CREATE INDEX special_hours_date_idx ON public.special_hours(date);
GRANT SELECT ON public.special_hours TO anon;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.special_hours TO authenticated;
GRANT ALL ON public.special_hours TO service_role;
ALTER TABLE public.special_hours ENABLE ROW LEVEL SECURITY;
CREATE POLICY special_read ON public.special_hours FOR SELECT TO anon,authenticated USING(true);
CREATE POLICY special_insert ON public.special_hours FOR INSERT TO authenticated WITH CHECK((select public.is_admin()));
CREATE POLICY special_update ON public.special_hours FOR UPDATE TO authenticated USING((select public.is_admin())) WITH CHECK((select public.is_admin()));
CREATE POLICY special_delete ON public.special_hours FOR DELETE TO authenticated USING((select public.is_admin()));

CREATE FUNCTION public.day_windows(target_date date) RETURNS TABLE(win_start time,win_end time) LANGUAGE sql STABLE SET search_path=public AS $$
 SELECT s.start_time,s.end_time FROM public.special_hours s WHERE s.date=target_date AND s.is_working
 UNION ALL
 SELECT w.start_time,w.end_time FROM public.working_hours w WHERE w.day_of_week=extract(dow FROM target_date)::integer AND w.is_working AND NOT EXISTS(SELECT 1 FROM public.special_hours x WHERE x.date=target_date) $$;
REVOKE ALL ON FUNCTION public.day_windows(date) FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.day_windows(date) TO anon,authenticated,service_role;

CREATE FUNCTION public.get_busy_range(from_date date,to_date date) RETURNS TABLE(slot_start timestamptz,slot_end timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT a.start_time,a.end_time FROM public.appointments a WHERE to_date-from_date BETWEEN 0 AND 62 AND a.status<>'cancelled' AND tstzrange(a.start_time,a.end_time,'[)') && tstzrange(from_date::timestamp AT TIME ZONE 'Asia/Jerusalem',(to_date+1)::timestamp AT TIME ZONE 'Asia/Jerusalem','[)')
 UNION ALL SELECT b.start_datetime,b.end_datetime FROM public.blocked_times b WHERE to_date-from_date BETWEEN 0 AND 62 AND tstzrange(b.start_datetime,b.end_datetime,'[)') && tstzrange(from_date::timestamp AT TIME ZONE 'Asia/Jerusalem',(to_date+1)::timestamp AT TIME ZONE 'Asia/Jerusalem','[)') $$;
REVOKE ALL ON FUNCTION public.get_busy_range(date,date) FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.get_busy_range(date,date) TO anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.book_appointment(service_id uuid,start_time timestamptz,name text,phone text,notes text DEFAULT NULL) RETURNS TABLE(id uuid,service_name text,appointment_start timestamptz,appointment_end timestamptz,price numeric) LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE svc public.services; local_start timestamp; local_end timestamp; finish timestamptz; aid uuid; normalized_phone text;
BEGIN
 normalized_phone:=regexp_replace(phone,'[[:space:]-]','','g');
 IF length(trim(name)) NOT BETWEEN 2 AND 100 OR normalized_phone !~ '^0[2-9][0-9]{7,8}$' OR coalesce(length(notes),0)>1000 THEN RAISE EXCEPTION 'פרטים לא תקינים' USING ERRCODE='22023'; END IF;
 SELECT * INTO svc FROM public.services s WHERE s.id=service_id AND s.is_active; IF NOT FOUND THEN RAISE EXCEPTION 'הטיפול אינו זמין' USING ERRCODE='22023'; END IF;
 IF start_time<=now() OR start_time>now()+interval '60 days' THEN RAISE EXCEPTION 'בחרי מועד עתידי בטווח 60 יום' USING ERRCODE='22023'; END IF;
 local_start:=start_time AT TIME ZONE 'Asia/Jerusalem'; finish:=start_time+make_interval(mins=>svc.duration_minutes); local_end:=finish AT TIME ZONE 'Asia/Jerusalem';
 IF local_start::date<>local_end::date OR extract(minute FROM local_start)::integer%15<>0 OR extract(second FROM local_start)<>0
    OR NOT EXISTS(SELECT 1 FROM public.day_windows(local_start::date) w WHERE local_start::time>=w.win_start AND local_end::time<=w.win_end)
 THEN RAISE EXCEPTION 'המועד מחוץ לשעות הפעילות' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(61001);
 IF EXISTS(SELECT 1 FROM public.blocked_times b WHERE tstzrange(b.start_datetime,b.end_datetime,'[)') && tstzrange(start_time,finish,'[)')) THEN RAISE EXCEPTION 'השעה נתפסה הרגע. בחרי שעה אחרת' USING ERRCODE='23P01'; END IF;
 IF (SELECT count(*) FROM public.appointments a WHERE a.customer_phone=normalized_phone AND a.status='confirmed' AND a.start_time>now())>=3 THEN RAISE EXCEPTION 'כבר נקבעו שלושה תורים עתידיים למספר הזה.' USING ERRCODE='22023'; END IF;
 INSERT INTO public.appointments(service_id,user_id,customer_name,customer_phone,customer_notes,start_time,end_time) VALUES(svc.id,auth.uid(),trim(name),normalized_phone,notes,start_time,finish) RETURNING appointments.id INTO aid;
 RETURN QUERY SELECT aid,svc.name,start_time,finish,svc.price;
END $$;

CREATE FUNCTION public.cancel_my_appointment(appointment_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.appointments;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'נדרשת התחברות' USING ERRCODE='42501'; END IF;
 SELECT * INTO a FROM public.appointments x WHERE x.id=appointment_id AND x.user_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'התור לא נמצא' USING ERRCODE='42501'; END IF;
 IF a.status<>'confirmed' THEN RAISE EXCEPTION 'התור כבר בוטל' USING ERRCODE='22023'; END IF;
 IF a.start_time<now()+interval '24 hours' THEN RAISE EXCEPTION 'אפשר לבטל עד 24 שעות לפני התור' USING ERRCODE='22023'; END IF;
 UPDATE public.appointments x SET status='cancelled' WHERE x.id=a.id;
END $$;
REVOKE ALL ON FUNCTION public.cancel_my_appointment(uuid) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.cancel_my_appointment(uuid) TO authenticated,service_role;

CREATE FUNCTION public.set_day_hours(p_day integer,p_ranges jsonb,p_closed boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'אין הרשאה' USING ERRCODE='42501'; END IF;
 IF p_day NOT BETWEEN 0 AND 6 OR jsonb_typeof(p_ranges)<>'array' OR jsonb_array_length(p_ranges) NOT BETWEEN 1 AND 6 THEN RAISE EXCEPTION 'שעות לא תקינות' USING ERRCODE='22023'; END IF;
 DELETE FROM public.working_hours w WHERE w.day_of_week=p_day;
 INSERT INTO public.working_hours(day_of_week,start_time,end_time,is_working) SELECT p_day,(r->>'start')::time,(r->>'end')::time,NOT p_closed FROM jsonb_array_elements(p_ranges) r;
END $$;
REVOKE ALL ON FUNCTION public.set_day_hours(integer,jsonb,boolean) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.set_day_hours(integer,jsonb,boolean) TO authenticated,service_role;

CREATE FUNCTION public.set_special_hours(p_date date,p_ranges jsonb,p_closed boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'אין הרשאה' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(p_ranges)<>'array' OR jsonb_array_length(p_ranges)>6 THEN RAISE EXCEPTION 'שעות לא תקינות' USING ERRCODE='22023'; END IF;
 DELETE FROM public.special_hours s WHERE s.date=p_date;
 IF p_closed THEN INSERT INTO public.special_hours(date,start_time,end_time,is_working) VALUES(p_date,'00:00','23:59',false);
 ELSE INSERT INTO public.special_hours(date,start_time,end_time,is_working) SELECT p_date,(r->>'start')::time,(r->>'end')::time,true FROM jsonb_array_elements(p_ranges) r; END IF;
END $$;
REVOKE ALL ON FUNCTION public.set_special_hours(date,jsonb,boolean) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.set_special_hours(date,jsonb,boolean) TO authenticated,service_role;

ALTER PUBLICATION supabase_realtime ADD TABLE public.appointments;