CREATE TABLE public.site_mode (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  dev_mode boolean NOT NULL DEFAULT false,
  notify_email text NOT NULL DEFAULT 'r0534164722@gmail.com',
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.site_mode DEFAULT VALUES;

CREATE TABLE public.site_access (
  email text PRIMARY KEY CHECK (email = lower(email) AND length(email) BETWEEN 3 AND 254),
  name text NOT NULL DEFAULT '' CHECK (length(name) <= 60),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  notified_at timestamptz
);
-- The clinic's reply address (clinic-config.ts) may always see the site.
INSERT INTO public.site_access (email, status) VALUES ('sararbaron@gmail.com', 'approved');

ALTER TABLE public.site_mode ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_access ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.site_mode, public.site_access FROM anon, authenticated;
GRANT ALL ON public.site_mode, public.site_access TO service_role;