// Introduces the site on the sign-in page: what a team does in a shared workspace, one line per feature.
import { ClipboardList, FileText, Hash, Highlighter, KanbanSquare, NotebookPen } from "lucide-react";
import type { ReactNode } from "react";

import { t } from "@/lib/i18n";

const FEATURES: Array<{ icon: ReactNode; title: string; body: string }> = [
  { icon: <NotebookPen />, title: t.auth.featurePersonalTitle, body: t.auth.featurePersonalBody },
  { icon: <Hash />, title: t.auth.featureChannelsTitle, body: t.auth.featureChannelsBody },
  { icon: <Highlighter />, title: t.auth.featureHighlightTitle, body: t.auth.featureHighlightBody },
  { icon: <KanbanSquare />, title: t.auth.featureBoardTitle, body: t.auth.featureBoardBody },
  { icon: <FileText />, title: t.auth.featureBriefTitle, body: t.auth.featureBriefBody },
  { icon: <ClipboardList />, title: t.auth.featureTasksTitle, body: t.auth.featureTasksBody },
];

export function WorkspaceFeatures() {
  return (
    <section aria-labelledby="workspace-features-title" className="max-w-xl">
      <p className="text-sm font-medium text-primary-strong">{t.auth.heroEyebrow}</p>
      <h2
        id="workspace-features-title"
        className="mt-3 text-3xl leading-tight font-semibold tracking-tight text-foreground sm:text-4xl"
      >
        {t.auth.heroTitle}
      </h2>
      <p className="mt-4 text-[0.9375rem] leading-relaxed text-muted-foreground">{t.auth.heroLead}</p>
      <ul className="mt-8 grid gap-x-6 gap-y-5 sm:grid-cols-2">
        {FEATURES.map((feature) => (
          <li key={feature.title} className="flex gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-foreground/10 bg-background/60 text-primary-strong backdrop-blur [&_svg]:size-4">
              {feature.icon}
            </span>
            <span>
              <span className="block text-sm font-semibold text-foreground">{feature.title}</span>
              <span className="mt-0.5 block text-[0.8125rem] leading-snug text-muted-foreground">{feature.body}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
