ALTER TABLE public.appointments ADD COLUMN customer_email text
  CONSTRAINT appointments_customer_email_check CHECK (customer_email IS NULL OR (length(customer_email) <= 254 AND customer_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'));

DROP FUNCTION public.book_appointment(uuid, timestamptz, text, text, text);

CREATE FUNCTION public.book_appointment(service_id uuid, start_time timestamp with time zone, name text, phone text, notes text DEFAULT NULL::text, email text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, service_name text, appointment_start timestamp with time zone, appointment_end timestamp with time zone, price numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE svc public.services; local_start timestamp; local_end timestamp; finish timestamptz; aid uuid; normalized_phone text; clean_email text;
BEGIN
 normalized_phone:=regexp_replace(phone,'[[:space:]-]','','g');
 clean_email:=nullif(lower(trim(email)),'');
 IF length(trim(name)) NOT BETWEEN 2 AND 100 OR normalized_phone !~ '^0[2-9][0-9]{7,8}$' OR coalesce(length(notes),0)>1000 THEN RAISE EXCEPTION 'פרטים לא תקינים' USING ERRCODE='22023'; END IF;
 IF clean_email IS NOT NULL AND (length(clean_email)>254 OR clean_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') THEN RAISE EXCEPTION 'כתובת האימייל אינה תקינה' USING ERRCODE='22023'; END IF;
 SELECT * INTO svc FROM public.services s WHERE s.id=service_id AND s.is_active; IF NOT FOUND THEN RAISE EXCEPTION 'הטיפול אינו זמין' USING ERRCODE='22023'; END IF;
 IF start_time<=now() OR start_time>now()+interval '60 days' THEN RAISE EXCEPTION 'בחרי מועד עתידי בטווח 60 יום' USING ERRCODE='22023'; END IF;
 local_start:=start_time AT TIME ZONE 'Asia/Jerusalem'; finish:=start_time+make_interval(mins=>svc.duration_minutes); local_end:=finish AT TIME ZONE 'Asia/Jerusalem';
 IF local_start::date<>local_end::date OR extract(minute FROM local_start)::integer%15<>0 OR extract(second FROM local_start)<>0
    OR NOT EXISTS(SELECT 1 FROM public.day_windows(local_start::date) w WHERE local_start::time>=w.win_start AND local_end::time<=w.win_end)
 THEN RAISE EXCEPTION 'המועד מחוץ לשעות הפעילות' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(61001);
 IF EXISTS(SELECT 1 FROM public.blocked_times b WHERE tstzrange(b.start_datetime,b.end_datetime,'[)') && tstzrange(start_time,finish,'[)')) THEN RAISE EXCEPTION 'השעה נתפסה הרגע. בחרי שעה אחרת' USING ERRCODE='23P01'; END IF;
 IF (SELECT count(*) FROM public.appointments a WHERE a.customer_phone=normalized_phone AND a.status='confirmed' AND a.start_time>now())>=3 THEN RAISE EXCEPTION 'כבר נקבעו שלושה תורים עתידיים למספר הזה.' USING ERRCODE='22023'; END IF;
 INSERT INTO public.appointments(service_id,user_id,customer_name,customer_phone,customer_notes,customer_email,start_time,end_time) VALUES(svc.id,auth.uid(),trim(name),normalized_phone,notes,clean_email,start_time,finish) RETURNING appointments.id INTO aid;
 RETURN QUERY SELECT aid,svc.name,start_time,finish,svc.price;
END $function$;

REVOKE ALL ON FUNCTION public.book_appointment(uuid, timestamptz, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.book_appointment(uuid, timestamptz, text, text, text, text) TO anon, authenticated, service_role;