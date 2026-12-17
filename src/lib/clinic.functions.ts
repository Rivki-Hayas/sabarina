import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { publicClient } from './clinic.server';
import type { HoursRow, SpecialRow } from './time';

export type Service = { id: string; name: string; description: string | null; duration_minutes: number | null; price: number | null; is_active: boolean; suitable_for: string | null; preparation: string | null; aftercare: string | null; important_info: string | null; sort_order: number };
export type Product = { id: string; name: string; description: string | null; price: number; category: string | null; image: string | null };

export const getServices = createServerFn({ method: 'GET' }).handler(async (): Promise<Service[]> => {
  const { data, error } = await publicClient().rpc('list_public_services');
  if (error) { console.error(error); throw new Error('services_unavailable'); }
  return (data ?? []) as Service[];
});

export const getHours = createServerFn({ method: 'GET' }).handler(async (): Promise<{ hours: HoursRow[]; special: SpecialRow[] }> => {
  const sb = publicClient();
  const today = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const [h, s] = await Promise.all([
    sb.from('working_hours').select('day_of_week,start_time,end_time,is_working').order('day_of_week').order('start_time'),
    sb.from('special_hours').select('date,start_time,end_time,is_working').gte('date', today).order('date').limit(500),
  ]);
  if (h.error || s.error) { console.error(h.error ?? s.error); throw new Error('hours_unavailable'); }
  return { hours: h.data, special: s.data };
});

export const getProducts = createServerFn({ method: 'GET' }).handler(async (): Promise<Product[]> => {
  const { data, error } = await publicClient().from('products').select('id,name,description,price,category,image_url').eq('is_active', true).order('created_at', { ascending: false }).limit(300);
  if (error) { console.error(error); throw new Error('products_unavailable'); }
  const paths = data.map((p) => p.image_url).filter((p): p is string => !!p);
  const urls = new Map<string, string>();
  if (paths.length) {
    // The image bucket is private: sign links only for images of products guests may already see.
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: signed } = await supabaseAdmin.storage.from('product-images').createSignedUrls(paths, 60 * 60 * 12);
    const srv = process.env['SUPABASE_URL']?.replace(/\/+$/, '');
    const pub = (import.meta.env['VITE_SUPABASE_URL'] as string | undefined)?.replace(/\/+$/, '');
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, srv && pub ? s.signedUrl.replace(srv, pub) : s.signedUrl);
  }
  return data.map((p) => ({ id: p.id, name: p.name, description: p.description, price: p.price, category: p.category, image: p.image_url ? urls.get(p.image_url) ?? null : null }));
});

export const deleteMyAccount = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  // Past and future appointments stay in the clinic diary, no longer linked to an account.
  const unlink = await supabaseAdmin.from('appointments').update({ user_id: null }).eq('user_id', context.userId);
  if (unlink.error) { console.error(unlink.error); throw new Error('delete_failed'); }
  const { error } = await supabaseAdmin.auth.admin.deleteUser(context.userId);
  if (error) { console.error(error); throw new Error('delete_failed'); }
  return { ok: true };
});
