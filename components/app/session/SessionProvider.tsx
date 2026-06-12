// components/app/session/SessionProvider.tsx
//
// Dev-only session shim. Holds the "logged in" user id in React state.
// Lite mode: no real auth, no JWT, no cookie — picking a user from the
// landing or from Cmd+K calls signInAs(id). On every identity change we
// call queryClient.clear() to prevent cache contamination across users
// (plan §5 risk R3).

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { mockClient } from "@/lib/api/mock/handlers";
import { userKeys } from "@/lib/hooks/useUsers";
import type { User } from "@/lib/api/types";

interface SessionContextValue {
  currentUserId: string | null;
  currentUser: User | null;
  isLoading: boolean;
  signInAs: (userId: string) => void;
  signOut: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // Fetch the active user via the same query layer the rest of the app uses,
  // so changes to the seeded user record show up here too.
  const userQuery = useQuery({
    queryKey: currentUserId
      ? userKeys.byId(currentUserId)
      : [...userKeys.all, "byId", "none"],
    queryFn: () => mockClient.getUserById(currentUserId as string),
    enabled: !!currentUserId,
  });

  const signInAs = useCallback(
    (userId: string) => {
      // Clear the entire query cache before swapping identity (R3 mitigation).
      qc.clear();
      setCurrentUserId(userId);
    },
    [qc],
  );

  const signOut = useCallback(() => {
    qc.clear();
    setCurrentUserId(null);
  }, [qc]);

  const value = useMemo<SessionContextValue>(
    () => ({
      currentUserId,
      currentUser: userQuery.data ?? null,
      isLoading: !!currentUserId && userQuery.isPending,
      signInAs,
      signOut,
    }),
    [currentUserId, userQuery.data, userQuery.isPending, signInAs, signOut],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession must be used inside <SessionProvider>");
  }
  return ctx;
}
