"use client";
// Shows the chalk mascot with one short tip at a time; the tip changes every few seconds and pauses while pointed at.
import { useEffect, useState } from "react";

import { format, t } from "@/lib/i18n";
import { cn } from "@/utils/cn";

import { ChalkMascot } from "./ChalkMascot";

export const TIP_INTERVAL_MS = 6000;

export function MascotGuide() {
  const tips = t.auth.mascotTips;
  const [tipIndex, setTipIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setTimeout(() => setTipIndex((index) => (index + 1) % tips.length), TIP_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [tipIndex, isPaused, tips.length]);

  return (
    <section
      aria-label={t.auth.mascotLabel}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      className="mx-auto flex w-full max-w-md flex-col items-center lg:max-w-lg"
    >
      <div className="relative w-full rounded-3xl border-2 border-chalk/50 bg-black/25 px-7 py-6 backdrop-blur-sm">
        {/* Rotating text is announced only once the person is interacting with it, not every few seconds. */}
        <p
          key={tipIndex}
          aria-live={isPaused ? "polite" : "off"}
          className="tip-in min-h-[4.5rem] text-center text-xl leading-snug font-semibold text-chalk sm:text-2xl"
        >
          {tips[tipIndex]}
        </p>
        <span
          aria-hidden
          className="absolute -bottom-2.5 left-1/2 size-5 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-chalk/50 bg-black/25"
        />
      </div>

      <ChalkMascot className="mt-6 w-52 sm:w-64 lg:w-80" />

      <div className="mt-4 flex items-center gap-2">
        {tips.map((tip, index) => (
          <button
            key={tip}
            type="button"
            aria-label={format(t.auth.tipLabel, { number: index + 1, total: tips.length })}
            aria-current={index === tipIndex}
            onClick={() => setTipIndex(index)}
            className={cn(
              "h-2.5 rounded-full transition-all focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              index === tipIndex ? "w-6 bg-chalk" : "w-2.5 bg-chalk/35 hover:bg-chalk/60",
            )}
          />
        ))}
      </div>
    </section>
  );
}
