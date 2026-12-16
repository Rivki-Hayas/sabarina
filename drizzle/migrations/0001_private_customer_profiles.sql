CREATE TABLE public.profiles(id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,display_name text NOT NULL DEFAULT '' CHECK(length(display_name)<=100),phone text NOT NULL DEFAULT '' CHECK(phone='' OR phone ~ '^0[2-9][0-9]{7,8}$'),created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,UPDATE ON public.profiles TO authenticated; GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated USING(id=(select auth.uid()));
CREATE POLICY profiles_update ON public.profiles FOR UPDATE TO authenticated USING(id=(select auth.uid())) WITH CHECK(id=(select auth.uid()));
CREATE FUNCTION public.create_customer_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$BEGIN INSERT INTO public.profiles(id) VALUES(NEW.id); RETURN NEW; END$$;
REVOKE ALL ON FUNCTION public.create_customer_profile() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER create_customer_profile AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.create_customer_profile();