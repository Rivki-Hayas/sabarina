import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { Header, Footer, Loading } from "../components/clinic";
import { DevGate } from "../components/dev-gate";
import { animate } from "motion";
import { Splash, splashBootScript, REDUCED_MOTION } from "../components/splash";
import { SiteMotion } from "../components/site-motion";
import { SabarinaBot } from "../components/sabarina-bot";
import { EdgeGlow } from "@/components/edge-glow";
import { AuthProvider, useAuth } from "../hooks/use-auth";
import { Toaster } from "../components/ui/sonner";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { getClinicDetails } from "../lib/clinic.functions";
import { getSiteClosed, unlockSite } from "../lib/site-access.functions";
import { recoveryBootScript } from "../lib/recovery-link";
import { holdHomeReload, homeTopBootScript } from "../lib/home-top";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">העמוד לא נמצא</h2>
        <p className="mt-2 text-sm text-muted-foreground">ייתכן שהקישור השתנה או שהעמוד הוסר.</p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            לדף הבית
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">העמוד לא נטען</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          משהו השתבש אצלנו. אפשר לנסות שוב או לחזור לדף הבית.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            לנסות שוב
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            לדף הבית
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  staticData: { sitemap: false },
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "google-site-verification", content: "8iAj3gaf_h6rtgsiwLHQfH3xuhDwE8x07vZr55T26VM" },
      { title: "סברינה | קוסמטיקה פרא רפואית" },
      { name: "description", content: "טיפולים, טיפוח וקביעת תור בקליניקת סברינה" },

      { property: "og:title", content: "סברינה | קוסמטיקה פרא רפואית" },
      { property: "og:description", content: "טיפולים, טיפוח וקביעת תור בקליניקת סברינה" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#ffffff" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Assistant:wght@300;400;500;600;700;800&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.png", type: "image/png", sizes: "192x192" },
      { rel: "apple-touch-icon", href: "/favicon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
  }),
  // Clinic details the manager edits (every page reads them through useClinic()),
  // and whether development mode holds this visitor at the entrance screen.
  loader: async () => {
    const [details, closed] = await Promise.all([getClinicDetails(), getSiteClosed()]);
    return { ...details, closed };
  },
  staleTime: 5 * 60_000,
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="he" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: recoveryBootScript }} />
        <script dangerouslySetInnerHTML={{ __html: splashBootScript }} />
        <script dangerouslySetInnerHTML={{ __html: homeTopBootScript }} />
        <HeadContent />
      </head>
      <body>
        {/* A thin gold line that crosses the top edge on opening and keeps shimmering. CSS only. */}
        <div className="gold-line" aria-hidden="true">
          <span />
        </div>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

// Reachable in development mode too: signing in, managing, the personal appointment link and the legal pages.
const ALWAYS_OPEN = ["/auth", "/reset-password", "/manage", "/privacy", "/accessibility", "/admin"];

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Site />
      </AuthProvider>
    </QueryClientProvider>
  );
}

function Site() {
  const { closed } = Route.useLoaderData();
  const { user } = useAuth();
  // A signed-in manager or approved address is let in, and gets a pass for the next visit.
  const unlock = useQuery({
    queryKey: ["unlock", user?.id],
    enabled: closed && !!user,
    queryFn: () => unlockSite(),
    staleTime: Infinity,
  });
  const held = closed && !unlock.data?.open;
  const path = useRouterState({ select: (s) => s.location.pathname });
  const admin = path.startsWith("/admin");
  // The opening screen plays once per visit, on the first entry to the home page; the head script decides.
  const [splash, setSplash] = useState(() => path === "/");
  const lastPath = useRef(path);
  const main = useRef<HTMLElement>(null);
  useEffect(holdHomeReload, []);
  useLayoutEffect(() => {
    if (lastPath.current === path) return;
    lastPath.current = path;
    const html = document.documentElement;
    delete html.dataset["splashSkip"];
    delete html.dataset["splash"];
    setSplash(false);
    // Pages change with a soft fade (opacity only, so fixed bars inside the page stay put).
    if (main.current && !window.matchMedia(REDUCED_MOTION).matches) {
      animate(main.current, { opacity: [0, 1] }, { duration: 0.45, ease: "easeOut" });
    }
  }, [path]);

  const blocked = held && !ALWAYS_OPEN.some((p) => path === p || path.startsWith(`${p}/`));
  const chrome = !held && !admin;
  return (
    <>
      {/* Required: nested routes render in <Outlet />. The management area brings its own navigation. */}
      {splash && <Splash />}
      {chrome && <Header />}
      <SiteMotion />
      <main id="main" ref={main}>
        {!blocked ? (
          <Outlet />
        ) : user && unlock.isPending ? (
          <div className="page-wrap narrow">
            <Loading />
          </div>
        ) : (
          <DevGate />
        )}
      </main>
      {chrome && <Footer />}
      {chrome && <SabarinaBot />}
      {chrome && <EdgeGlow />}
      <Toaster position="top-center" dir="rtl" />
    </>
  );
}
