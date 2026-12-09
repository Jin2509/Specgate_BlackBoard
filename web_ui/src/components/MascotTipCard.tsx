"use client";
// Shows one mascot tip and remembers, in a cookie the server reads, when the person dismisses it.
import { useState } from "react";

import { MascotNote } from "@/components/MascotNote";
import { Button } from "@/components/ui/Button";
import { t } from "@/lib/i18n";
import {
  DISMISSED_TIPS_COOKIE,
  DISMISSED_TIPS_MAX_AGE_S,
  toDismissedTipIds,
  toDismissedTipsCookieValue,
  type MascotTipId,
} from "@/utils/dismissed-tips";

function readDismissedCookie(): string | undefined {
  const prefix = `${DISMISSED_TIPS_COOKIE}=`;
  const entry = document.cookie.split("; ").find((part) => part.startsWith(prefix));
  return entry ? decodeURIComponent(entry.slice(prefix.length)) : undefined;
}

function rememberDismissed(id: MascotTipId): void {
  const value = toDismissedTipsCookieValue([...toDismissedTipIds(readDismissedCookie()), id]);
  document.cookie = `${DISMISSED_TIPS_COOKIE}=${encodeURIComponent(value)}; path=/; max-age=${DISMISSED_TIPS_MAX_AGE_S}; samesite=lax`;
}

export function MascotTipCard({
  id,
  text,
  isDismissible,
  className,
}: {
  id: MascotTipId | null;
  text: string;
  isDismissible: boolean;
  className?: string;
}) {
  const [isHidden, setIsHidden] = useState(false);
  if (isHidden) return null;
  const handleDismiss = () => {
    if (id) rememberDismissed(id);
    setIsHidden(true);
  };
  return (
    <MascotNote
      label={t.common.guideLabel}
      className={className}
      action={
        isDismissible && id ? (
          <Button variant="ghost" size="sm" onClick={handleDismiss}>
            {t.common.tipDismiss}
          </Button>
        ) : null
      }
    >
      {text}
    </MascotNote>
  );
}
