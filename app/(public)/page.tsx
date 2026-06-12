// app/(public)/page.tsx
//
// Slice 12 — OAuth-shaped sign-in landing.
//
// The previous PickAUserLandingPage moved to `/demo/users` to keep the
// walkthrough-friendly picker one click away. This page now presents a
// realistic-looking sign-in card: Red Cedar Steel logo, email + password,
// "Continue with Google / Microsoft" buttons, helper text, demo link, and
// a footer with a clearly-marked "Demo mode" badge so the screen is never
// mistaken for real auth.
//
// All sign-in logic (resolver, routeForUser timing, signInAs) lives inside
// `<LoginForm />`. Cmd+K palette is mounted in `Providers` and works on
// this page without modification.

"use client";

import Image from "next/image";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LoginForm } from "@/app/(public)/_components/LoginForm";

export default function SignInLandingPage() {
  return (
    <main className="min-h-screen bg-background flex flex-col items-center px-4 pt-16 md:pt-[20vh] pb-12">
      <Card className="w-full max-w-[440px]">
        <CardContent className="px-6 pt-8 pb-6">
          <div className="pb-2">
            <Image
              src="/Untitled+design+(8).webp"
              alt="Red Cedar Steel"
              width={200}
              height={50}
              priority
              className="mx-auto h-[50px] w-auto"
            />
          </div>

          <h1 className="text-xl font-semibold tracking-tight text-center mt-6">
            Sign in to Red Cedar Steel
          </h1>
          <p className="text-sm text-muted-foreground text-center mt-1 mb-6">
            Welcome back. Sign in to continue.
          </p>

          <LoginForm />

          <p className="mt-4 text-xs text-muted-foreground text-center">
            Need access? Contact your administrator.
          </p>
          <Link
            href="/demo/users"
            className="mt-2 block text-center text-xs text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
          >
            View all demo users →
          </Link>
        </CardContent>
      </Card>

      <footer className="mt-auto pt-8 flex items-center justify-center gap-3 text-[11px] text-muted-foreground">
        <span>© Red Cedar Steel</span>
        <Badge
          variant="outline"
          className="text-[10px] uppercase tracking-wide"
        >
          Demo mode
        </Badge>
      </footer>
    </main>
  );
}
