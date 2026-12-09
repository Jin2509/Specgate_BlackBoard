"use client";
// Lists the personal workspace: the agent, conversations (a team icon means team context), highlights, key and model, access tokens.
import { Bot, ChevronRight, Highlighter, KeyRound, MessageSquare, PlugZap, SquarePen, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { MascotAvatar } from "@/components/MascotAvatar";
import { NavGroup } from "@/components/NavGroup";
import { NavItem } from "@/components/NavItem";
import { t } from "@/lib/i18n";
import type { ProviderKey } from "@/types/agent";
import type { ConversationSummary } from "@/types/conversation";

export function PersonalSidebar({
  home,
  providerKey,
  conversations,
  privateHighlightCount,
  agentHighlightCount,
  footer,
}: {
  home: string;
  providerKey: ProviderKey | null;
  conversations: ConversationSummary[];
  privateHighlightCount: number;
  agentHighlightCount: number;
  footer: ReactNode;
}) {
  const pathname = usePathname();

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-sidebar-border px-4">
        <h2 className="flex-1 truncate text-[0.9375rem] font-semibold text-sidebar-accent-foreground">
          {t.personal.sidebarTitle}
        </h2>
      </div>

      <div className="flex-1 scrollbar-thin overflow-y-auto px-2 pb-3">
        {providerKey ? (
          <Link
            href={`${home}/key`}
            aria-label={t.personal.openKeySettings}
            className="group/agent mx-1 mt-3 flex items-center gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-agent-soft text-agent">
              <Bot className="size-4" />
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-[0.6875rem] font-medium tracking-wide text-subtle uppercase">
                {t.personal.yourAgent}
              </span>
              <span className="block truncate font-mono text-[0.8125rem] text-foreground">{providerKey.model}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-subtle transition-transform group-hover/agent:translate-x-0.5" />
          </Link>
        ) : (
          <Link
            href={`${home}/key`}
            aria-label={t.personal.openKeySettings}
            className="mx-1 mt-3 block rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <span className="flex items-start gap-2.5">
              <MascotAvatar mood="happy" className="size-8 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-[0.8125rem] font-semibold text-foreground">{t.personal.noApiKey}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{t.personal.enterKeyToStart}</span>
              </span>
            </span>
            <span className="mt-3 flex h-8 items-center justify-center rounded-md bg-primary text-[0.8125rem] font-medium text-primary-foreground">
              {t.personal.enterKeyAction}
            </span>
          </Link>
        )}

        <NavGroup
          label={t.personal.conversations}
          action={
            <Link
              href={home}
              aria-label={t.personal.newConversation}
              title={t.personal.newConversation}
              className="rounded p-0.5 text-subtle hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <SquarePen className="size-4" />
            </Link>
          }
        >
          {conversations.map((conversation) => (
            <NavItem
              key={conversation.id}
              href={`${home}/${conversation.id}`}
              isActive={pathname === `${home}/${conversation.id}`}
              icon={conversation.workspaceId ? <Users /> : <MessageSquare />}
            >
              {conversation.title}
            </NavItem>
          ))}
          {conversations.length === 0 ? <p className="px-2 py-1 text-xs text-subtle">{t.personal.noConversations}</p> : null}
        </NavGroup>

        <NavGroup label={t.personal.filterIdeas}>
          <NavItem
            href={`${home}/highlights`}
            isActive={pathname === `${home}/highlights`}
            icon={<Highlighter />}
            count={privateHighlightCount}
          >
            {t.personal.privateHighlights}
          </NavItem>
          <NavItem
            href={`${home}/agent-highlights`}
            isActive={pathname === `${home}/agent-highlights`}
            icon={<Bot />}
            count={agentHighlightCount}
          >
            {t.personal.agentHighlights}
          </NavItem>
          <NavItem href={`${home}/key`} isActive={pathname === `${home}/key`} icon={<KeyRound />}>
            {t.personal.keyAndModel}
          </NavItem>
          <NavItem href={`${home}/tokens`} isActive={pathname === `${home}/tokens`} icon={<PlugZap />}>
            {t.accessTokens.title}
          </NavItem>
        </NavGroup>
      </div>

      {footer}
    </aside>
  );
}
