-- Saturday night: no appointment before an hour after Shabbat ends (Rabbeinu Tam, Beit Shemesh), and none at all
-- when a festival or chol hamoed begins that night. Holds for every way of saving an appointment, the manager's
-- included. Appointments that already exist are not touched. The numbers mirror src/lib/motzash.ts.

CREATE OR REPLACE FUNCTION public.sun_evening_utc(d date, zenith double precision)
RETURNS timestamptz LANGUAGE plpgsql IMMUTABLE SET search_path TO 'public' AS $$
DECLARE
  lat constant double precision := 31.73072;
  lon constant double precision := 34.99293;
  midnight double precision := extract(epoch FROM (d::timestamp AT TIME ZONE 'UTC'));
  minutes double precision := 960;
  t double precision; l0 double precision; m double precision; e double precision; c double precision;
  omega double precision; lambda double precision; eps double precision; decl double precision;
  y double precision; eq double precision; ha double precision;
BEGIN
  FOR pass IN 1..2 LOOP
    t := (midnight / 86400 + 2440587.5 + minutes / 1440 - 2451545) / 36525;
    l0 := 280.46646 + t * (36000.76983 + t * 0.0003032);
    l0 := l0 - 360 * trunc(l0 / 360);
    m := 357.52911 + t * (35999.05029 - 0.0001537 * t);
    e := 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
    c := sind(m) * (1.914602 - t * (0.004817 + 0.000014 * t))
       + sind(2 * m) * (0.019993 - 0.000101 * t)
       + sind(3 * m) * 0.000289;
    omega := 125.04 - 1934.136 * t;
    lambda := l0 + c - 0.00569 - 0.00478 * sind(omega);
    eps := 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 + 0.00256 * cosd(omega);
    decl := asind(sind(eps) * sind(lambda));
    y := tand(eps / 2) ^ 2;
    eq := 4 * degrees(
      y * sind(2 * l0) - 2 * e * sind(m) + 4 * e * y * sind(m) * cosd(2 * l0)
      - 0.5 * y * y * sind(4 * l0) - 1.25 * e * e * sind(2 * m));
    ha := acosd(cosd(zenith) / (cosd(lat) * cosd(decl)) - tand(lat) * tand(decl));
    minutes := 720 - 4 * (lon - ha) - eq;
  END LOOP;
  RETURN to_timestamp(midnight + round(minutes * 60));
END $$;

-- The first time of day an appointment may start on that Saturday night.
CREATE OR REPLACE FUNCTION public.motzash_from(d date)
RETURNS time LANGUAGE plpgsql IMMUTABLE SET search_path TO 'public' AS $$
DECLARE
  rt_degrees constant double precision := 16.1;
  rt_minutes constant integer := 72;
  extra_minutes constant integer := 0;
  after_shabbat_minutes constant integer := 60;
  height_km constant double precision := 0.282;
  sunset timestamptz; ends timestamptz;
BEGIN
  sunset := public.sun_evening_utc(d, 90.833 + acosd(6356.9 / (6356.9 + height_km)));
  ends := greatest(public.sun_evening_utc(d, 90 + rt_degrees), sunset + make_interval(mins => rt_minutes));
  ends := ends + make_interval(mins => extra_minutes + after_shabbat_minutes);
  RETURN (to_timestamp(ceil(extract(epoch FROM ends) / 900) * 900) AT TIME ZONE 'Asia/Jerusalem')::time;
END $$;

CREATE OR REPLACE FUNCTION public.guard_motzash()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE local_start timestamp;
BEGIN
  IF NEW.status = 'cancelled' THEN RETURN NEW; END IF;
  -- Editing an existing appointment without moving it is always allowed.
  IF TG_OP = 'UPDATE' THEN
    IF NEW.start_time = OLD.start_time AND OLD.status <> 'cancelled' THEN RETURN NEW; END IF;
  END IF;
  local_start := NEW.start_time AT TIME ZONE 'Asia/Jerusalem';
  IF extract(dow FROM local_start) <> 6 THEN RETURN NEW; END IF;
  IF EXISTS (
    SELECT 1 FROM public.closed_days c
    WHERE c.date = local_start::date + 1
      AND (c.kind IN ('holiday', 'chol_hamoed') OR (c.kind = 'eve' AND c.reason ~ 'הושענא|שביעי של פסח'))
  ) THEN
    RAISE EXCEPTION 'במוצ״ש הזה מתחיל חג או חול המועד, ואי אפשר לקבוע בו תור.' USING ERRCODE = '22023';
  END IF;
  IF local_start::time < public.motzash_from(local_start::date) THEN
    RAISE EXCEPTION 'במוצ״ש הזה אפשר לקבוע תור רק מ־%, שעה אחרי צאת השבת.',
      to_char(public.motzash_from(local_start::date), 'HH24:MI') USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_motzash ON public.appointments;
CREATE TRIGGER guard_motzash BEFORE INSERT OR UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.guard_motzash();
