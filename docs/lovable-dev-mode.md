# Database change for Lovable: development mode

Please apply the SQL below as **one new migration**, exactly as written, then regenerate the Supabase types.
The app code that uses it is already in the repository and works both before and after the migration
(before it, the site is simply open to everyone).

- New table `public.site_mode` (one row): the development-mode switch and the address that receives access requests.
- New table `public.site_access`: access requests and approved addresses.
- Both are reached by the server only (`service_role`). Do not grant them to `anon` or `authenticated`.

```sql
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
```
