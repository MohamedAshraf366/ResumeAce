import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { Toaster } from "@/components/ui/sonner";
import { supabase } from "@/integrations/supabase/client";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "ResumeAce — ATS-ready resumes, powered by AI" },
      {
        name: "description",
        content:
          "ResumeAce is the AI resume builder that scores 100% on ATS. Rewrite bullets, add links, and export polished PDFs recruiters actually read.",
      },
      { name: "author", content: "ResumeAce" },
      { property: "og:title", content: "ResumeAce — ATS-ready resumes, powered by AI" },
      {
        property: "og:description",
        content:
          "Build, tailor, and export ATS-optimized resumes in minutes. AI rewrites your bullets, you own the final draft.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700&family=Inter:wght@400;500;600&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  // Public Supabase config for the browser bundle. VITE_* vars are baked in
  // at build time; when the host only defines the server-side names
  // (SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY), SSR forwards the public pair
  // (publishable key only — never a secret key) so the client can init.
  // On the client, read back what the inline script set so hydration matches.
  const injected =
    typeof window !== "undefined"
      ? (
          window as unknown as {
            __RESUMEACE_SUPABASE__?: { url?: string; publishableKey?: string };
          }
        ).__RESUMEACE_SUPABASE__
      : undefined;
  const url =
    injected?.url ||
    (typeof process !== "undefined"
      ? process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
      : undefined);
  const publishableKey =
    injected?.publishableKey ||
    (typeof process !== "undefined"
      ? process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY
      : undefined);
  const publicConfig =
    url && publishableKey && !publishableKey.startsWith("sb_secret_")
      ? JSON.stringify({ url, publishableKey }).replace(/</g, "\\u003c")
      : null;
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {publicConfig ? (
          <script
            suppressHydrationWarning
            dangerouslySetInnerHTML={{
              __html: `window.__RESUMEACE_SUPABASE__=${publicConfig}`,
            }}
          />
        ) : null}
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => {
    if (!import.meta.env.DEV || !import.meta.hot) return;

    const recoveryKey = "resumeace:vite-recovery";
    let recoveryTimer: number | undefined;

    const markDisconnected = () => {
      window.sessionStorage.setItem(recoveryKey, "disconnected");
      if (recoveryTimer) return;
      recoveryTimer = window.setInterval(async () => {
        try {
          const response = await fetch(window.location.origin, {
            method: "HEAD",
            cache: "no-store",
          });
          if (response.ok) refreshAfterReconnect();
        } catch {
          // Keep polling until the dev server is available again.
        }
      }, 1500);
    };
    const refreshAfterReconnect = () => {
      if (window.sessionStorage.getItem(recoveryKey) !== "disconnected") return;
      window.sessionStorage.removeItem(recoveryKey);
      if (recoveryTimer) window.clearInterval(recoveryTimer);
      window.location.reload();
    };

    import.meta.hot.on("vite:ws:disconnect", markDisconnected);
    import.meta.hot.on("vite:ws:connect", refreshAfterReconnect);

    return () => {
      if (recoveryTimer) window.clearInterval(recoveryTimer);
      import.meta.hot?.off("vite:ws:disconnect", markDisconnected);
      import.meta.hot?.off("vite:ws:connect", refreshAfterReconnect);
    };
  }, []);

  useEffect(() => {
    let mounted = false;
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (!mounted) {
        mounted = true;
        return;
      }
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => sub.subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <Toaster richColors position="top-right" />
    </QueryClientProvider>
  );
}
