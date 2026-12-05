"use client";
// Docks the SpecGate robot in the corner holding the errors whose toast timed out, until the person reads them.
import { X } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

import { MascotAvatar } from "@/components/MascotAvatar";
import { format, t } from "@/lib/i18n";
import {
  deleteMascotNotice,
  deleteMascotNotices,
  listMascotNotices,
  listServerMascotNotices,
  subscribeMascotNotices,
} from "@/stores/mascot-notice-store";
import { cn } from "@/utils/cn";

const BUBBLE_CLASS_NAME =
  "rounded-2xl rounded-br-sm border border-rejected-line bg-popover text-[0.8125rem] text-popover-foreground shadow-lg";
const FOCUS_RING_CLASS_NAME = "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

export function MascotNoticeDock() {
  const notices = useSyncExternalStore(subscribeMascotNotices, listMascotNotices, listServerMascotNotices);
  const [isOpen, setIsOpen] = useState(false);
  if (notices.length === 0) return null;

  const latestNotice = notices[notices.length - 1];
  const handleClear = () => {
    deleteMascotNotices();
    setIsOpen(false);
  };

  return (
    <section
      aria-label={t.common.mascotNoticesTitle}
      onKeyDown={(event) => {
        if (event.key === "Escape") setIsOpen(false);
      }}
      className="fixed right-4 bottom-4 z-[90] flex max-w-sm items-end gap-2"
    >
      {isOpen ? (
        <div className={cn(BUBBLE_CLASS_NAME, "w-80 p-3")}>
          <p className="mb-2 font-semibold">{t.common.mascotNoticesTitle}</p>
          <ul className="flex max-h-64 flex-col gap-1.5 overflow-y-auto">
            {[...notices].reverse().map((notice) => (
              <li key={notice.id} className="flex items-start gap-1.5 rounded-lg bg-rejected-soft py-1.5 pr-1 pl-2.5">
                <span className="min-w-0 flex-1 leading-snug break-words">{notice.text}</span>
                <button
                  type="button"
                  aria-label={t.common.mascotNoticeDismiss}
                  onClick={() => deleteMascotNotice(notice.id)}
                  className={cn(
                    "inline-flex size-5 shrink-0 items-center justify-center rounded text-subtle hover:bg-hover hover:text-foreground",
                    FOCUS_RING_CLASS_NAME,
                  )}
                >
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={handleClear}
            className={cn("mt-2 w-full rounded-md py-1 text-center font-medium hover:bg-hover", FOCUS_RING_CLASS_NAME)}
          >
            {t.common.mascotNoticesClear}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className={cn(BUBBLE_CLASS_NAME, "min-w-0 px-3 py-2 text-left leading-snug hover:bg-hover", FOCUS_RING_CLASS_NAME)}
        >
          <span className="line-clamp-2 break-words">{latestNotice.text}</span>
        </button>
      )}
      <button
        type="button"
        aria-expanded={isOpen}
        aria-label={isOpen ? t.common.mascotNoticesClose : format(t.common.mascotNoticesOpen, { count: notices.length })}
        onClick={() => setIsOpen((wasOpen) => !wasOpen)}
        className={cn("relative shrink-0 rounded-full", FOCUS_RING_CLASS_NAME)}
      >
        <MascotAvatar mood="worried" className="size-12" />
        <span
          aria-hidden
          className="absolute -top-1 -right-1 inline-flex min-w-5 items-center justify-center rounded-full bg-rejected px-1 text-[0.6875rem] font-semibold text-primary-foreground"
        >
          {notices.length}
        </span>
      </button>
    </section>
  );
}
