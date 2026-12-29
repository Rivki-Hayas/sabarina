import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { publicClient } from "./clinic.server";
import { isMissingTable, type ServiceArea } from "./laser";
import type { ClosedRow, HoursRow, SpecialRow } from "./time";

export type Service = {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number | null;
  price: number | null;
  is_active: boolean;
  suitable_for: string | null;
  preparation: string | null;
  aftercare: string | null;
  important_info: string | null;
  sort_order: number;
};
export type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  category: string | null;
  image: string | null;
};

export const getServices = createServerFn({ method: "GET" }).handler(
  async (): Promise<Service[]> => {
    const { data, error } = await publicClient().rpc("list_public_services");
    if (error) {
      console.error(error);
      throw new Error("services_unavailable");
    }
    return (data ?? []) as Service[];
  },
);

/** The areas and their times, as the manager set them; `ready` is false before the table exists. */
export const getServiceAreas = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ ready: boolean; areas: ServiceArea[] }> => {
    const { data, error } = await (publicClient() as unknown as SupabaseClient)
      .from("service_areas")
      .select("id,service_id,group_name,name,minutes,covers_group,sort_order")
      .order("sort_order")
      .order("name")
      .limit(500);
    if (error) {
      if (isMissingTable(error)) return { ready: false, areas: [] };
      console.error(error);
      throw new Error("areas_unavailable");
    }
    return { ready: true, areas: data as ServiceArea[] };
  },
);

export const getHours = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ hours: HoursRow[]; special: SpecialRow[]; closed: ClosedRow[] }> => {
    const sb = publicClient();
    // Closed days and clinic details are readable in the database by the manager only; the site gets them here, limited to what it shows.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const today = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const until = new Date(Date.now() + 70 * 86400000).toISOString().slice(0, 10);
    const [h, s, c] = await Promise.all([
      sb
        .from("working_hours")
        .select("day_of_week,start_time,end_time,is_working")
        .order("day_of_week")
        .order("start_time"),
      sb
        .from("special_hours")
        .select("date,start_time,end_time,is_working")
        .gte("date", today)
        .order("date")
        .limit(500),
      supabaseAdmin
        .from("closed_days")
        .select("date,is_closed,kind,reason")
        .gte("date", today)
        .lte("date", until)
        .order("date")
        .limit(200),
    ]);
    if (h.error || s.error || c.error) {
      console.error(h.error ?? s.error ?? c.error);
      throw new Error("hours_unavailable");
    }
    return { hours: h.data, special: s.data, closed: c.data };
  },
);

export type ClinicDetails = {
  address: string;
  email: string;
  ownerName: string;
  accessibilityContact: string;
};
const NO_DETAILS: ClinicDetails = {
  address: "",
  email: "",
  ownerName: "",
  accessibilityContact: "",
};
/** Never fails the page: details that cannot be read are treated as not filled in. */
export const getClinicDetails = createServerFn({ method: "GET" }).handler(
  async (): Promise<ClinicDetails> => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data, error } = await supabaseAdmin
        .from("clinic_details")
        .select("address,email,owner_name,accessibility_contact")
        .maybeSingle();
      if (error || !data) {
        if (error) console.error(error);
        return NO_DETAILS;
      }
      return {
        address: data.address,
        email: data.email,
        ownerName: data.owner_name,
        accessibilityContact: data.accessibility_contact,
      };
    } catch (e) {
      console.error(e);
      return NO_DETAILS;
    }
  },
);

export const getProducts = createServerFn({ method: "GET" }).handler(
  async (): Promise<Product[]> => {
    const { data, error } = await publicClient()
      .from("products")
      .select("id,name,description,price,category,image_url")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) {
      console.error(error);
      throw new Error("products_unavailable");
    }
    const paths = data.map((p) => p.image_url).filter((p): p is string => !!p);
    const urls = new Map<string, string>();
    if (paths.length) {
      // The image bucket is private: sign links only for images of products guests may already see.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: signed } = await supabaseAdmin.storage
        .from("product-images")
        .createSignedUrls(paths, 60 * 60 * 12);
      const srv = process.env["SUPABASE_URL"]?.replace(/\/+$/, "");
      const pub = (import.meta.env["VITE_SUPABASE_URL"] as string | undefined)?.replace(/\/+$/, "");
      for (const s of signed ?? [])
        if (s.path && s.signedUrl)
          urls.set(s.path, srv && pub ? s.signedUrl.replace(srv, pub) : s.signedUrl);
    }
    return data.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      price: p.price,
      category: p.category,
      image: p.image_url ? (urls.get(p.image_url) ?? null) : null,
    }));
  },
);

export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Past and future appointments stay in the clinic diary, no longer linked to an account.
    const unlink = await supabaseAdmin
      .from("appointments")
      .update({ user_id: null })
      .eq("user_id", context.userId);
    if (unlink.error) {
      console.error(unlink.error);
      throw new Error("delete_failed");
    }
    const { error } = await supabaseAdmin.auth.admin.deleteUser(context.userId);
    if (error) {
      console.error(error);
      throw new Error("delete_failed");
    }
    return { ok: true };
  });
