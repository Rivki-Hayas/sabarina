import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ImagePlus, Pencil, Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Field, Loading, StateCard, cactus } from "@/components/clinic";
import { Modal } from "@/components/modal";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { dbMessage } from "@/lib/admin";
import { fmtPrice } from "@/lib/time";

export const Route = createFileRoute("/_authenticated/admin/products")({
  staticData: { sitemap: false }, component: Products });
type Row = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  category: string | null;
  image_url: string | null;
  is_active: boolean;
};
type Draft = {
  id?: string;
  name: string;
  price: string;
  category: string;
  description: string;
  image_url: string | null;
};
const BUCKET = "product-images";

async function fetchProducts(): Promise<Row[]> {
  const { data, error } = await supabase
    .from("products")
    .select("id,name,description,price,category,image_url,is_active")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  return data;
}
/** The stored image, read with the manager's own rights each time; no link that would outlive them is created. */
function useStoredImage(path: string | null) {
  const { data } = useQuery({
    queryKey: ["admin", "product-image", path],
    enabled: !!path,
    staleTime: Infinity,
    queryFn: async () => {
      const { data: file, error } = await supabase.storage.from(BUCKET).download(path!);
      if (error) throw error;
      return new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result));
        r.onerror = () => rej(new Error("read"));
        r.readAsDataURL(file);
      });
    },
  });
  return data ?? null;
}
function Thumb({ path }: { path: string | null }) {
  const image = useStoredImage(path);
  return <img className="thumb" src={image ?? cactus.url} alt="" width="48" height="60" />;
}
/** Crop to 4:5 around the chosen focus point and compress to WebP. */
function cropToWebp(bitmap: ImageBitmap, focus: number): Promise<Blob> {
  const W = 800,
    H = 1000,
    target = W / H,
    ratio = bitmap.width / bitmap.height;
  let sw = bitmap.width,
    sh = bitmap.height,
    sx = 0,
    sy = 0;
  if (ratio > target) {
    sw = bitmap.height * target;
    sx = (bitmap.width - sw) * focus;
  } else {
    sh = bitmap.width / target;
    sy = (bitmap.height - sh) * focus;
  }
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  c.getContext("2d")?.drawImage(bitmap, sx, sy, sw, sh, 0, 0, W, H);
  return new Promise((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/webp", 0.82),
  );
}

function Products() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "products"], queryFn: fetchProducts });
  const [draft, setDraft] = useState<Draft | null>(null);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["admin", "products"] });
    void qc.invalidateQueries({ queryKey: ["products"] });
  };
  const list = q.data ?? [];
  const categories = [...new Set(list.map((p) => p.category).filter((c): c is string => !!c))];
  async function toggle(p: Row, on: boolean) {
    const { error } = await supabase.from("products").update({ is_active: on }).eq("id", p.id);
    if (error) toast.error(dbMessage(error));
    else {
      toast.success(on ? "המוצר מוצג בקטלוג" : "המוצר הוסתר מהקטלוג");
      refresh();
    }
  }
  const blank: Draft = {
    name: "",
    price: "",
    category: "",
    description: "",
    image_url: null,
  };
  return (
    <div className="admin-page">
      <div className="admin-head">
        <h1>מוצרים</h1>
        <button className="primary" onClick={() => setDraft(blank)}>
          <Plus size={18} />
          הוספת מוצר
        </button>
      </div>
      {q.isPending ? (
        <Loading rows={5} />
      ) : q.isError ? (
        <StateCard
          title="לא הצלחנו לטעון את המוצרים"
          action={
            <button className="primary" onClick={() => void q.refetch()}>
              לנסות שוב
            </button>
          }
        />
      ) : !list.length ? (
        <StateCard
          icon={<ShoppingBag size={26} />}
          title="עוד אין מוצרים בקטלוג"
          action={
            <button className="primary" onClick={() => setDraft(blank)}>
              הוספת מוצר
            </button>
          }
        >
          הוסיפי מוצר ראשון עם תמונה ומחיר.
        </StateCard>
      ) : (
        <ul className="manage-list">
          {list.map((p) => (
            <li key={p.id} className={p.is_active ? "" : "inactive"}>
              <Thumb path={p.image_url} />
              <div className="manage-main">
                <strong>{p.name}</strong>
                <span>
                  <bdi>{fmtPrice(p.price)}</bdi>
                  {p.category ? ` · ${p.category}` : ""}
                  {p.is_active ? "" : " · מושבת"}
                </span>
              </div>
              <div className="manage-actions">
                <label className="switch-label">
                  <span dir="ltr">
                    <Switch
                      checked={p.is_active}
                      onCheckedChange={(v) => void toggle(p, v)}
                      aria-label={`${p.name}: פעיל בקטלוג`}
                    />
                  </span>
                  <span>פעיל</span>
                </label>
                <button
                  className="icon-btn"
                  onClick={() =>
                    setDraft({
                      id: p.id,
                      name: p.name,
                      price: String(p.price),
                      category: p.category ?? "",
                      description: p.description ?? "",
                      image_url: p.image_url,
                    })
                  }
                  aria-label={`עריכת ${p.name}`}
                >
                  <Pencil size={19} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {draft && (
        <ProductForm
          initial={draft}
          categories={categories}
          onClose={() => setDraft(null)}
          onSaved={refresh}
        />
      )}
    </div>
  );
}

function ProductForm({
  initial,
  categories,
  onClose,
  onSaved,
}: {
  initial: Draft;
  categories: string[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState<{ name?: string; price?: string; form?: string }>({});
  const [pending, setPending] = useState(false);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [focus, setFocus] = useState(0.5);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: "name" | "price" | "category" | "description") => (v: string) =>
    setF((p) => ({ ...p, [k]: v }));
  useEffect(() => {
    if (!bitmap) return;
    let cancelled = false,
      url: string | null = null;
    cropToWebp(bitmap, focus)
      .then((b) => {
        if (cancelled) return;
        url = URL.createObjectURL(b);
        setBlob(b);
        setPreviewUrl(url);
      })
      .catch(() => setErrors({ form: "לא הצלחנו לעבד את התמונה. נסי תמונה אחרת." }));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [bitmap, focus]);
  async function pick(file: File | undefined) {
    if (!file) return;
    try {
      setBitmap(await createImageBitmap(file, { imageOrientation: "from-image" }));
      setFocus(0.5);
      setErrors({});
    } catch {
      setErrors({ form: "הקובץ אינו תמונה שאפשר לקרוא. נסי JPG או PNG." });
    }
  }
  const price = Number(f.price);
  const stored = useStoredImage(f.image_url);
  const image = previewUrl ?? stored;
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    const next: typeof errors = {};
    if (!f.name.trim()) next.name = "שם המוצר הוא שדה חובה";
    if (f.price.trim() === "" || !Number.isFinite(price) || price < 0)
      next.price = "המחיר צריך להיות 0 ומעלה";
    setErrors(next);
    if (Object.keys(next).length) return;
    setPending(true);
    try {
      let path = f.image_url;
      if (blob) {
        path = `${crypto.randomUUID()}.${blob.type === "image/webp" ? "webp" : "png"}`;
        const up = await supabase.storage
          .from(BUCKET)
          .upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
        if (up.error) throw new Error("upload");
      }
      const row = {
        name: f.name.trim(),
        price,
        category: f.category.trim() || null,
        description: f.description.trim() || null,
        image_url: path,
      };
      const res = f.id
        ? await supabase.from("products").update(row).eq("id", f.id)
        : await supabase.from("products").insert(row);
      if (res.error) throw res.error;
      if (blob && f.image_url && f.image_url !== path)
        void supabase.storage.from(BUCKET).remove([f.image_url]);
      toast.success("המוצר נשמר");
      onSaved();
      onClose();
    } catch (err) {
      setErrors({
        form:
          (err as Error).message === "upload"
            ? "העלאת התמונה נכשלה. בדקי את החיבור ונסי שוב."
            : dbMessage(err as { code?: string; message: string }),
      });
    }
    setPending(false);
  }
  return (
    <Modal
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={f.id ? "עריכת מוצר" : "הוספת מוצר"}
      description="כדי להסיר מוצר מהקטלוג, כבי את המתג 'פעיל' ברשימה."
      footer={
        <div className="modal-actions">
          <button className="primary" type="submit" form="product-form" disabled={pending}>
            {pending ? "שומרת…" : "שמירה"}
          </button>
          <button className="secondary" type="button" onClick={onClose}>
            ביטול
          </button>
        </div>
      }
    >
      <form id="product-form" onSubmit={submit} noValidate>
        <Field
          id="pr-name"
          label="שם המוצר"
          value={f.name}
          onChange={set("name")}
          error={errors.name}
          required
          maxLength={120}
        />
        <div className="grid-2">
          <Field
            id="pr-price"
            label="מחיר (₪)"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={f.price}
            onChange={set("price")}
            error={errors.price}
            required
          />
          <Field
            id="pr-cat"
            label="קטגוריה"
            value={f.category}
            onChange={set("category")}
            maxLength={40}
            hint="בחרי קיימת או כתבי חדשה"
          />
        </div>
        {categories.length > 0 && (
          <div className="cat-picks" role="group" aria-label="קטגוריות קיימות">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={f.category === c}
                onClick={() => set("category")(c)}
              >
                {c}
              </button>
            ))}
          </div>
        )}
        <Field
          id="pr-desc"
          label="תיאור"
          value={f.description}
          onChange={set("description")}
          textarea
          rows={4}
          maxLength={1000}
          counter
        />
        <div className="field">
          <span className="field-label">תמונה</span>
          <input
            ref={fileRef}
            id="pr-img"
            className="sr-only"
            type="file"
            accept="image/*"
            onChange={(e) => void pick(e.target.files?.[0])}
          />
          <button type="button" className="secondary" onClick={() => fileRef.current?.click()}>
            <ImagePlus size={18} />
            {image ? "החלפת תמונה" : "צילום או בחירה מהגלריה"}
          </button>
          {bitmap && (
            <>
              <label htmlFor="pr-focus" className="field-hint">
                מיקום החיתוך (יחס 4:5)
              </label>
              <input
                id="pr-focus"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={focus}
                onChange={(e) => setFocus(Number(e.target.value))}
              />
            </>
          )}
        </div>
        <div className="preview-block">
          <span className="field-label">כך המוצר ייראה בקטלוג</span>
          <div className="product-card preview">
            <span className="product-img">
              <img src={image ?? cactus.url} alt="" className={image ? "" : "placeholder"} />
            </span>
            <strong>{f.name || "שם המוצר"}</strong>
            <bdi>{Number.isFinite(price) && f.price !== "" ? fmtPrice(price) : "₪—"}</bdi>
          </div>
        </div>
        {errors.form && (
          <p role="alert" className="notice-error">
            {errors.form}
          </p>
        )}
      </form>
    </Modal>
  );
}
