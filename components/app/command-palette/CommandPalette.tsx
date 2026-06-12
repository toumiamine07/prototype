// components/app/command-palette/CommandPalette.tsx
//
// Slice 9.10 — lightweight wrapper that owns the Cmd+K keyboard listener
// and lazy-loads the heavy palette body via `next/dynamic` only when the
// user actually opens it.
//
// Before: the full palette (cmdk + 4 query hooks + 200 lines of JSX +
// the User/Invitation types graph) was eagerly bundled into every page's
// initial module graph because <CommandPalette /> mounted at the root of
// `Providers`.
//
// After: this thin wrapper is the only thing bundled by default. It owns
// `open` state and a `keydown` listener. On first open, it dynamically
// imports `CommandPaletteBody`, which then loads cmdk + the hooks + the
// query graph. Subsequent opens use the cached module.
//
// Gated by `NEXT_PUBLIC_DEV_ROLE_SWITCHER === "true"` — when the flag is
// off, the wrapper renders nothing AND the keydown listener never
// registers, so non-dev builds carry zero overhead.

"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const DEV_SWITCHER_ENABLED =
  process.env.NEXT_PUBLIC_DEV_ROLE_SWITCHER === "true";

// Lazy-load the body. `ssr: false` because the palette is a client-only
// affordance — no value in pre-rendering it.
const CommandPaletteBody = dynamic(() => import("./CommandPaletteBody"), {
  ssr: false,
});

export function CommandPalette() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!DEV_SWITCHER_ENABLED) return;
    function handler(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  if (!DEV_SWITCHER_ENABLED) return null;

  // Only render the body after the user has opened the palette at least
  // once. Keeps the body's module graph (cmdk + hooks) out of the initial
  // bundle entirely until someone actually uses it.
  if (!open) return null;

  return <CommandPaletteBody open={open} onOpenChange={setOpen} />;
}
