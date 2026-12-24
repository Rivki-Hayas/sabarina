import { useEffect, useRef } from "react";

type Api = {
  render: (el: HTMLElement, o: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<Api> | null = null;
function load(): Promise<Api> {
  loading ??= new Promise<Api>((resolve, reject) => {
    const ready = () => {
      const api = (window as unknown as { turnstile?: Api }).turnstile;
      if (api) resolve(api);
      else reject(new Error("turnstile"));
    };
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.defer = true;
    s.onload = ready;
    s.onerror = () => {
      loading = null;
      reject(new Error("turnstile"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/** The "are you human" check before booking. Loads only when the form is shown; a new `round` asks for a fresh token. */
export function Turnstile({
  siteKey,
  round,
  onToken,
}: {
  siteKey: string;
  round: number;
  onToken: (token: string | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const cb = useRef(onToken);
  cb.current = onToken;
  useEffect(() => {
    let id: string | null = null,
      gone = false,
      api: Api | null = null;
    cb.current(null);
    void load()
      .then((a) => {
        if (gone || !box.current) return;
        api = a;
        id = a.render(box.current, {
          sitekey: siteKey,
          language: "he",
          theme: "light",
          callback: (t: string) => cb.current(t),
          "expired-callback": () => cb.current(null),
          "error-callback": () => cb.current(null),
        });
      })
      .catch(() => undefined);
    return () => {
      gone = true;
      if (api && id) api.remove(id);
    };
  }, [siteKey, round]);
  return <div ref={box} className="turnstile-box" />;
}
