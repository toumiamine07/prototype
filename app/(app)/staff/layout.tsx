// app/(app)/staff/layout.tsx
//
// Wraps every /staff/* route with the StaffAccessGuard (capability
// check — canManageStaff). The Internal Test User hits the no-permission
// panel for all sub-routes (the directory, /staff/[id] detail pages
// added in Phase 4, and any future /staff/* surface).
//
// Lite mode boundary: route-level guard only; handler-side enforcement
// lands in Slice 5 (permission matrix). Mirrors the Slice 2
// /settings layout pattern.

import type { ReactNode } from "react";
import { StaffAccessGuard } from "@/app/(app)/staff/_components/StaffAccessGuard";

export default function StaffLayout({ children }: { children: ReactNode }) {
  return <StaffAccessGuard>{children}</StaffAccessGuard>;
}
