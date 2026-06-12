// app/(app)/bids/layout.tsx
//
// Slice 9 / Phase 2 — Wraps every /bids/* route with the
// `BidsAccessGuard` (capability check — `canViewBids`). Linked Users
// (Sarah, Toumi) hit the no-permission panel for the board and any
// sub-route. The Slice 8 friendly placeholder at `/bids/[id]` inherits
// this guard — no per-page wrapping needed. Phase 4 will replace that
// placeholder with the real bid detail shell (the guard stays in place).
//
// Extends the Slice 8 / Phase 8 minimal layout, which intentionally
// shipped no guard so the Slice 8 create-bid handoffs could land
// somewhere coherent. Phase 0+1 of Slice 9 added the `bid.view`
// permission + `canViewBids` predicate; this layout now enforces it.
//
// Mirrors the Slice 7 `/crm` + Slice 8 `/rfqs` layout pattern.

import type { ReactNode } from "react";
import { BidsAccessGuard } from "@/app/(app)/bids/_components/BidsAccessGuard";

export default function BidsLayout({ children }: { children: ReactNode }) {
  return <BidsAccessGuard>{children}</BidsAccessGuard>;
}
