"use client";
// Renders status messages as chat bubbles from the SpecGate robot; errors that time out stay with the corner mascot.
import { X } from "lucide-react";
import Link from "next/link";
import { Toast } from "radix-ui";
import { useRef, useSyncExternalStore } from "react";

import { MascotAvatar } from "@/components/MascotAvatar";
import { MascotNoticeDock } from "@/components/MascotNoticeDock";
import { t } from "@/lib/i18n";
import { createMascotNotice } from "@/stores/mascot-notice-store";
import { dismissToast, listServerToasts, listToasts, subscribeToasts, type ToastTone } from "@/stores/toast-store";
import { cn } from "@/utils/cn";

export const DURATION_MS_BY_TONE: Record<ToastTone, number> = { error: 10000, success: 3500, info: 9000 };
const BORDER_CLASS_BY_TONE: Record<ToastTone, string> = {
  error: "border-rejected-line",
  success: "border-decided-line",
  info: "border-border",
};

export function Toaster() {
  const toasts = useSyncExternalStore(subscribeToasts, listToasts, listServerToasts);
  // Toasts the person closed or swiped away themself; only an error that times out unread goes to the mascot.
  const closedByPersonIds = useRef(new Set<number>());

  function handleClosed(toastId: number, tone: ToastTone, text: string): void {
    const wasClosedByPerson = closedByPersonIds.current.delete(toastId);
    if (tone === "error" && !wasClosedByPerson) createMascotNotice(text);
    dismissToast(toastId);
  }

  return (
    <Toast.Provider swipeDirection="right" label={t.common.notifications}>
      {toasts.map((toast) => (
        <Toast.Root
          key={toast.id}
          type={toast.tone === "error" ? "foreground" : "background"}
          duration={DURATION_MS_BY_TONE[toast.tone]}
          onOpenChange={(isOpen) => {
            if (!isOpen) handleClosed(toast.id, toast.tone, toast.text);
          }}
          onSwipeEnd={() => closedByPersonIds.current.add(toast.id)}
          className={cn(
            "pointer-events-auto flex w-full items-start gap-2",
            "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-2",
            "data-[swipe=end]:animate-out data-[swipe=move]:translate-x-(--radix-toast-swipe-move-x)",
          )}
        >
          <MascotAvatar mood={toast.tone === "error" ? "worried" : "happy"} className="size-9 shrink-0" />
          <div
            className={cn(
              "relative flex min-w-0 flex-1 items-start gap-1.5 rounded-2xl rounded-tl-sm border bg-popover py-2 pr-1.5 pl-3 text-[0.8125rem] text-popover-foreground shadow-lg",
              BORDER_CLASS_BY_TONE[toast.tone],
            )}
          >
            <div className="min-w-0 flex-1">
              <Toast.Description className="leading-snug break-words">{toast.text}</Toast.Description>
              {toast.link ? (
                <Toast.Action asChild altText={toast.link.label}>
                  <Link
                    href={toast.link.href}
                    onClick={() => dismissToast(toast.id)}
                    className="mt-1 inline-flex text-xs font-semibold text-primary-strong underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {toast.link.label}
                  </Link>
                </Toast.Action>
              ) : null}
            </div>
            <Toast.Close
              aria-label={t.common.close}
              onClick={() => closedByPersonIds.current.add(toast.id)}
              className="inline-flex size-5 shrink-0 items-center justify-center rounded text-subtle hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X className="size-3.5" />
            </Toast.Close>
          </div>
        </Toast.Root>
      ))}
      {/* One column, so new toasts stack under the kept errors instead of covering them. */}
      <div className="pointer-events-none fixed top-0 right-0 z-[100] flex max-h-dvh w-full max-w-sm flex-col items-end gap-2 p-4">
        <MascotNoticeDock />
        <Toast.Viewport className="flex w-full flex-col gap-2 outline-none" />
      </div>
    </Toast.Provider>
  );
}
