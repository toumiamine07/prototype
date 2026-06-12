"use client";

// app/providers.tsx
//
// Client-side providers for the prototype.
// Phase 0 wired QueryClientProvider; Slice 1 / Phase 2 adds SessionProvider
// and the dev-only CommandPalette. SessionProvider sits BELOW the query
// client so signInAs can call queryClient.clear() (R3 mitigation).
//
// Slice 9.9 — ReactQueryDevtools is now lazy-loaded via next/dynamic so
// it stays out of the initial dev-server module graph (it's a chunky
// component and was previously eagerly mounted on every page transition).
// Still dev-only via the `process.env.NODE_ENV` gate.

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider } from "@/components/app/session/SessionProvider";
import { CommandPalette } from "@/components/app/command-palette/CommandPalette";
import { Toaster } from "@/components/ui/sonner";

const ReactQueryDevtools = dynamic(
  () =>
    import("@tanstack/react-query-devtools").then((m) => ({
      default: m.ReactQueryDevtools,
    })),
  { ssr: false },
);

export function Providers({ children }: { children: ReactNode }) {
  // One QueryClient per browser session; useState ensures stability across re-renders.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            staleTime: 30_000,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        {children}
        <CommandPalette />
        {/* Mounted once at the root so Slice 2 Phase 3 (and future
            phases 4/6) can fire toasts from anywhere without each route
            wiring its own provider. */}
        <Toaster position="bottom-right" richColors closeButton />
        {process.env.NODE_ENV === "development" ? (
          <ReactQueryDevtools initialIsOpen={false} />
        ) : null}
      </SessionProvider>
    </QueryClientProvider>
  );
}
