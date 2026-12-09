// Manages the personal access tokens a coding harness uses to read SpecGate through the MCP server.
import type { Metadata } from "next";
import { Suspense } from "react";

import { PageBody } from "@/components/PageBody";
import { PageHeader } from "@/components/PageHeader";
import { PageLayout } from "@/components/PageLayout";
import { SettingsSection } from "@/components/SettingsSection";
import { appConfig } from "@/config/app-config";
import { AccessTokenList, McpSetupGuide, toAccessTokenRows } from "@/features/personal";
import { listAccessTokens } from "@/features/personal/server";
import { ContentSkeleton } from "@/features/workspace";
import { requirePersonalWorkspace } from "@/features/workspace/server";
import { t } from "@/lib/i18n";
import { toContentWidthClassName } from "@/utils/content-width";
import { toDateClock } from "@/utils/date-format";
import { startEarly } from "@/utils/start-early";

export const metadata: Metadata = { title: t.accessTokens.title };

export default function AccessTokensPage(props: PageProps<"/w/[workspaceId]/chat/tokens">) {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <AccessTokensContent {...props} />
    </Suspense>
  );
}

async function AccessTokensContent({ params }: PageProps<"/w/[workspaceId]/chat/tokens">) {
  const pendingTokens = startEarly(listAccessTokens());
  await requirePersonalWorkspace(params);
  const rows = toAccessTokenRows(await pendingTokens, toDateClock);

  return (
    <PageLayout>
      <PageHeader title={t.accessTokens.title} />
      <PageBody>
        <div className={toContentWidthClassName("reading")}>
          <section className="border-b border-border pt-1 pb-7">
            <McpSetupGuide serverUrl={appConfig.mcpServerUrl} hasLiveToken={rows.some((row) => !row.isRevoked)} />
          </section>
          <SettingsSection title={t.accessTokens.listSection} description={t.accessTokens.listSectionDescription}>
            <AccessTokenList rows={rows} />
          </SettingsSection>
        </div>
      </PageBody>
    </PageLayout>
  );
}
