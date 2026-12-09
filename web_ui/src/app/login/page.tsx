// Renders the sign-in page: the chalk mascot with rotating tips beside a frosted-glass card that rises in over a soft glow.
import type { Metadata } from "next";
import { Suspense } from "react";

import { LogoMark } from "@/components/LogoMark";
import { LoginForm, MascotGuide, WorkspaceBackdrop, getOAuthProviders } from "@/features/auth";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.auth.pageTitle };

export default function LoginPage() {
  return (
    // The sign-in photo is dark, so this page keeps the dark theme whichever one the person chose.
    <main data-theme="dark" className="relative isolate flex min-h-dvh flex-col bg-canvas px-4 py-8 sm:px-10">
      <WorkspaceBackdrop />
      <span className="inline-flex shrink-0 items-center gap-2 self-start text-lg font-semibold text-foreground">
        <LogoMark className="size-8 text-foreground" />
        {t.common.brand}
      </span>
      {/* The content fills the height under the brand and sits in its middle, so no empty band is left below. */}
      <div className="flex flex-1 items-center py-8">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 lg:grid-cols-[minmax(0,1fr)_30rem] lg:gap-16">
          <div className="auth-rise order-2 [animation-delay:150ms] lg:order-1">
            <MascotGuide />
          </div>
          <div className="auth-rise relative isolate order-1 lg:order-2">
            <div aria-hidden className="auth-glow pointer-events-none absolute -inset-10 -z-10 rounded-full" />
            <div className="w-full rounded-3xl border border-foreground/15 bg-background/55 p-8 text-foreground shadow-2xl backdrop-blur-2xl backdrop-saturate-150 sm:p-10">
              <Suspense fallback={<LoginForm />}>
                <LoginWithProviders />
              </Suspense>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

async function LoginWithProviders() {
  const { google, github, devLogin, email } = await getOAuthProviders();
  return <LoginForm oauthProviders={{ google, github }} isDevLogin={devLogin} isEmailEnabled={email} />;
}
