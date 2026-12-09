// Renders the home page reached after sign-in and from the logo: the workspace rail, a greeting, the agent entry and the shared workspace overview.
import { MessageSquare } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { AccountSwitchGuard } from "@/components/AccountSwitchGuard";
import { requireMe } from "@/features/auth/server";
import { RobotIllustration, WorkspaceOverview } from "@/features/home";
import { AccountMenu, ShellSkeleton, WorkspaceRail } from "@/features/workspace";
import { format, t } from "@/lib/i18n";
import { toPersonalHomePath } from "@/utils/route-paths";

export const metadata: Metadata = { title: t.home.pageTitle };

export default function HomePage() {
  return (
    <div className="flex h-dvh overflow-hidden">
      <Suspense fallback={<ShellSkeleton />}>
        <Home />
      </Suspense>
    </div>
  );
}

async function Home() {
  const me = await requireMe("/");
  const personalWorkspaceId = me.personalWorkspaceId ?? "";
  const personalHome = toPersonalHomePath(personalWorkspaceId);
  const firstName = me.user.displayName.split(" ").slice(-1)[0];

  return (
    <>
      <AccountSwitchGuard userId={me.user.id} />
      <WorkspaceRail workspaces={me.workspaces} pendingJoins={me.pendingJoins} activeId="" personalId={personalWorkspaceId} />
      <main className="flex min-w-0 flex-1 flex-col bg-canvas">
        <header className="flex h-14 shrink-0 items-center justify-end px-4 sm:px-6">
          <AccountMenu user={me.user} settingsHref={`${personalHome}/key`} settingsLabel={t.workspace.keyAndModel} />
        </header>
        <div className="flex flex-1 flex-col items-center gap-10 overflow-y-auto px-4 pt-2 pb-16 sm:px-8">
          <section className="flex w-full max-w-5xl flex-col items-center gap-5 rounded-2xl border border-border bg-card px-6 py-8 text-center sm:flex-row sm:text-left">
            <RobotIllustration className="h-32 w-auto shrink-0 sm:h-36" />
            <div className="flex min-w-0 flex-1 flex-col items-center sm:items-start">
              <h1 className="text-2xl font-bold text-sidebar-accent-foreground">
                {format(t.home.greeting, { name: firstName })}
              </h1>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">{t.home.lead}</p>
              <HomeButton href={me.key ? personalHome : `${personalHome}/key`} icon={<MessageSquare />}>
                {me.key ? t.home.chatWithAgent : t.home.enterKey}
              </HomeButton>
            </div>
          </section>
          <WorkspaceOverview
            workspaces={me.workspaces}
            pendingJoins={me.pendingJoins}
            lastSharedPath={me.lastSharedPath}
            explorePath={`/w/${personalWorkspaceId}/explore`}
          />
        </div>
      </main>
    </>
  );
}

function HomeButton({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-[0.9375rem] font-medium whitespace-nowrap text-primary-foreground transition-colors hover:bg-primary-strong focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&_svg]:size-4.5"
    >
      {icon}
      {children}
    </Link>
  );
}
