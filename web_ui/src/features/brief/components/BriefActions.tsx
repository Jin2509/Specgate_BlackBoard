"use client";
// Copies and downloads the Markdown of the summary.
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { t } from "@/lib/i18n";
import { downloadTextFile } from "@/utils/download-text-file";

const COPIED_CONFIRMATION_MS = 1500;

export function BriefActions({ markdown }: { markdown: string | null }) {
  const [isCopied, setIsCopied] = useState(false);

  function handleDownload() {
    if (markdown) downloadTextFile(t.brief.fileName, markdown, "text/markdown;charset=utf-8");
  }

  async function handleCopy() {
    if (!markdown) return;
    await navigator.clipboard?.writeText(markdown);
    setIsCopied(true);
    window.setTimeout(() => setIsCopied(false), COPIED_CONFIRMATION_MS);
  }

  return (
    <>
      <Button variant="ghost" size="sm" onClick={handleCopy} disabled={!markdown} className="min-w-[5.5rem]">
        {isCopied ? t.brief.copied : t.brief.copy}
      </Button>
      <Button variant="outline" size="sm" onClick={handleDownload} disabled={!markdown}>
        {t.brief.download}
      </Button>
    </>
  );
}
