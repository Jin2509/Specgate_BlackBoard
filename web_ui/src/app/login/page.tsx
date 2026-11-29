// Renders the sign-in page: what a shared workspace offers beside a frosted-glass card with the sign-in options.
import type { Metadata } from "next";
import { Suspense } from "react";

import { LogoMark } from "@/components/LogoMark";
import { LoginForm, WorkspaceBackdrop, WorkspaceFeatures, getOAuthProviders } from "@/features/auth";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t.auth.pageTitle };

export default function LoginPage() {
  return (
    <main className="relative isolate min-h-dvh px-4 py-8 sm:px-10">
      <WorkspaceBackdrop />
      <span className="inline-flex items-center gap-2 text-lg font-semibold text-foreground">
        <LogoMark className="size-8 text-foreground" />
        {t.common.brand}
      </span>
      <div className="mx-auto mt-10 grid w-full max-w-6xl items-center gap-12 lg:mt-16 lg:grid-cols-[minmax(0,1fr)_28rem]">
        <div className="order-2 lg:order-1">
          <WorkspaceFeatures />
        </div>
        <div className="order-1 lg:order-2">
          <div className="w-full rounded-3xl border border-foreground/15 bg-background/55 p-8 text-foreground shadow-2xl backdrop-blur-2xl backdrop-saturate-150 sm:p-10">
            <Suspense fallback={<LoginForm />}>
              <LoginWithProviders />
            </Suspense>
          </div>
          <p className="mt-6 text-center text-xs text-muted-foreground">{t.auth.heroFoot}</p>
        </div>
      </div>
    </main>
  );
}

async function LoginWithProviders() {
  const { google, github, devLogin, email } = await getOAuthProviders();
  return <LoginForm oauthProviders={{ google, github }} isDevLogin={devLogin} isEmailEnabled={email} />;
}
