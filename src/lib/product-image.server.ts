import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { publicClient } from "./clinic.server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const IMAGE = /^image\/(webp|png|jpeg|gif|avif)$/;
const refuse = (status: number) =>
  new Response(null, { status, headers: { "cache-control": "no-store" } });

/**
 * The image of one product, checked on every view: the lookup runs with guest rights and only finds a product
 * that is shown now, so the address stops working the moment the manager hides it.
 */
export async function productImage(id: string, ifNoneMatch: string | null): Promise<Response> {
  if (!UUID.test(id)) return refuse(404);
  const { data, error } = await publicClient()
    .from("products")
    .select("image_url")
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();
  if (error) {
    console.error("product image lookup failed", error.code);
    return refuse(503);
  }
  if (!data?.image_url) return refuse(404);
  // Kept by the browser, but asked about again before each use. A new image always has a new path.
  const headers = {
    "cache-control": "private, no-cache",
    etag: `"${encodeURIComponent(data.image_url)}"`,
    "x-content-type-options": "nosniff",
  };
  if (ifNoneMatch?.replace(/^W\//, "") === headers.etag)
    return new Response(null, { status: 304, headers });
  const file = await supabaseAdmin.storage.from("product-images").download(data.image_url);
  if (file.error || !IMAGE.test(file.data.type)) return refuse(404);
  return new Response(file.data, { headers: { ...headers, "content-type": file.data.type } });
}
