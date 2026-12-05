"use client";
// Signs in or creates an account with Google, GitHub or an emailed code; ?mode=signup switches between the two modes.
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type MouseEvent } from "react";

import { Button } from "@/components/ui/Button";
import { useQueryParam } from "@/hooks/use-query-param";
import { toApiPath } from "@/lib/api/api-base-path";
import { format, t } from "@/lib/i18n";
import { showErrorToast } from "@/stores/toast-store";
import type { AuthProvider } from "@/types/profile";
import { cn } from "@/utils/cn";

import { EmailSignInForm } from "./EmailSignInForm";
import { AUTH_PROVIDERS, PROVIDER_DETAILS } from "../utils/auth-providers";

/** Gap between the sign-in options as they rise in one after another. */
const STAGGER_MS = 70;

const ERROR_MESSAGES: Record<string, string> = {
  oauth: t.auth.errorOauth,
  cancelled: t.auth.errorCancelled,
  backend: t.auth.errorBackend,
};

interface LoginFormProps {
  /** Providers with real OAuth on the backend go straight there. */
  oauthProviders?: Partial<Record<AuthProvider, boolean>>;
  /** Development only: providers without real OAuth open the simulated screen instead of being hidden. */
  isDevLogin?: boolean;
  isEmailEnabled?: boolean;
}

export function LoginForm({ oauthProviders = {}, isDevLogin = false, isEmailEnabled = false }: LoginFormProps) {
  const next = useQueryParam("next") ?? "";
  const errorCode = useQueryParam("error");
  const errorMessage = errorCode ? (ERROR_MESSAGES[errorCode] ?? ERROR_MESSAGES.oauth) : null;
  const isSignUp = useQueryParam("mode") === "signup";
  useEffect(() => {
    if (errorMessage) showErrorToast(errorMessage);
  }, [errorMessage]);
  const visibleProviders = AUTH_PROVIDERS.filter((provider) => oauthProviders[provider] || isDevLogin);
  const [pendingProvider, setPendingProvider] = useState<AuthProvider | null>(null);

  // Going back from the provider restores this page from the back-forward cache with the spinner still on.
  useEffect(() => {
    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) setPendingProvider(null);
    }
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  function handleProviderClick(event: MouseEvent<HTMLAnchorElement>, provider: AuthProvider) {
    if (pendingProvider) return event.preventDefault();
    // A modified click opens a new tab, so this page is not leaving and must stay usable.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    setPendingProvider(provider);
  }

  function toQuery(extra: Record<string, string>): string {
    const params = new URLSearchParams(extra);
    if (next) params.set("next", next);
    const query = params.toString();
    return query ? `?${query}` : "";
  }

  return (
    <div>
      <div
        role="tablist"
        aria-label={t.auth.modeTabs}
        className="relative grid grid-cols-2 gap-1 rounded-xl bg-background/50 p-1"
      >
        <span
          aria-hidden
          className={cn(
            "absolute inset-y-1 left-1 w-[calc(50%-0.375rem)] rounded-lg bg-foreground shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            isSignUp && "translate-x-[calc(100%+0.25rem)]",
          )}
        />
        <ModeTab href={`/login${toQuery({})}`} isSelected={!isSignUp}>
          {t.auth.signIn}
        </ModeTab>
        <ModeTab href={`/login${toQuery({ mode: "signup" })}`} isSelected={isSignUp}>
          {t.auth.signUp}
        </ModeTab>
      </div>

      <h1 className="sr-only">{isSignUp ? t.auth.signUp : t.auth.signIn}</h1>

      <div className="mt-8 grid gap-3">
        {visibleProviders.map((provider, index) => {
          const details = PROVIDER_DETAILS[provider];
          const isPending = pendingProvider === provider;
          const label = (
            <>
              {isPending ? <LoaderCircle className="size-5 animate-spin" /> : details.renderIcon("size-5")}{" "}
              {format(isSignUp ? t.auth.signUpWith : t.auth.continueWith, { provider: details.label })}
            </>
          );
          return (
            <Button
              key={provider}
              asChild
              variant="outline"
              style={{ animationDelay: `${index * STAGGER_MS}ms` }}
              className={cn(
                "auth-rise auth-shine h-11 w-full justify-center gap-3 rounded-xl border-transparent bg-foreground px-4 text-sm font-medium text-background shadow-lg transition-[translate,scale,background-color,opacity] hover:-translate-y-px hover:bg-foreground/90 hover:text-background active:translate-y-0 active:scale-[0.99]",
                pendingProvider && !isPending && "pointer-events-none opacity-60",
              )}
            >
              {oauthProviders[provider] ? (
                <a
                  href={`${toApiPath(`/auth/${provider}/start`)}${toQuery({ mode: isSignUp ? "signup" : "login" })}`}
                  aria-busy={isPending || undefined}
                  onClick={(event) => handleProviderClick(event, provider)}
                >
                  {label}
                </a>
              ) : (
                <Link
                  href={`/login/${provider}${toQuery(isSignUp ? { intent: "signup" } : {})}`}
                  prefetch={false}
                  aria-busy={isPending || undefined}
                  onClick={(event) => handleProviderClick(event, provider)}
                >
                  {label}
                </Link>
              )}
            </Button>
          );
        })}
      </div>

      {isEmailEnabled ? (
        <>
          {visibleProviders.length > 0 ? (
            <div
              className="auth-rise my-5 flex items-center gap-3 text-xs text-muted-foreground"
              style={{ animationDelay: `${visibleProviders.length * STAGGER_MS}ms` }}
              aria-hidden="true"
            >
              <span className="h-px flex-1 bg-foreground/15" />
              {t.auth.orDivider}
              <span className="h-px flex-1 bg-foreground/15" />
            </div>
          ) : null}
          <div className="auth-rise" style={{ animationDelay: `${(visibleProviders.length + 1) * STAGGER_MS}ms` }}>
            <EmailSignInForm next={next} />
          </div>
        </>
      ) : null}
    </div>
  );
}

function ModeTab({ href, isSelected, children }: { href: string; isSelected: boolean; children: string }) {
  return (
    <Link
      href={href}
      role="tab"
      aria-selected={isSelected}
      className={cn(
        "relative rounded-lg px-3 py-2 text-center text-sm font-medium transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        isSelected ? "text-background" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </Link>
  );
}
