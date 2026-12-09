"use client";
// Walks the person through creating a token, storing it, connecting a harness and trying a question, one step at a time.
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { t } from "@/lib/i18n";

import { AccessTokenForm, type CreatedTokenView } from "./AccessTokenForm";
import { McpGuideMascot } from "./McpGuideMascot";
import { McpHarnessStep } from "./McpHarnessStep";
import { McpSaveTokenStep } from "./McpSaveTokenStep";
import { McpSetupStepCard } from "./McpSetupStepCard";
import { McpStepper } from "./McpStepper";
import { McpTryStep } from "./McpTryStep";
import type { TokenShell } from "../utils/mcp-config";
import {
  MCP_SETUP_STEPS,
  toNextPosition,
  toPreviousStep,
  toStartStep,
  toStepNumber,
  type McpGuidePosition,
  type McpSetupStep,
} from "../utils/mcp-setup-step";

function toDefaultShell(): TokenShell {
  if (typeof navigator === "undefined") return "unix";
  return /windows/i.test(navigator.userAgent) ? "windows" : "unix";
}

export function McpSetupGuide({ serverUrl, hasLiveToken }: { serverUrl: string; hasLiveToken: boolean }) {
  const [position, setPosition] = useState<McpGuidePosition>(() => toStartStep(hasLiveToken));
  const [created, setCreated] = useState<CreatedTokenView | null>(null);
  const [shell, setShell] = useState<TokenShell>(toDefaultShell);

  const handleCreated = (view: CreatedTokenView) => {
    setCreated(view);
    setPosition("saveToken");
  };

  const toBody = (step: McpSetupStep): ReactNode => {
    switch (step) {
      case "createToken":
        return <AccessTokenForm onCreated={handleCreated} />;
      case "saveToken":
        return <McpSaveTokenStep created={created} shell={shell} onShellChange={setShell} />;
      case "connectHarness":
        return <McpHarnessStep serverUrl={serverUrl} token={created?.token ?? null} shell={shell} />;
      case "tryIt":
        return <McpTryStep />;
    }
  };

  const toActions = (step: McpSetupStep): ReactNode => {
    if (step === "createToken") {
      return hasLiveToken ? (
        <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setPosition("connectHarness")}>
          {t.mcpGuide.haveToken}
        </Button>
      ) : null;
    }
    const nextLabel = {
      saveToken: created ? t.accessTokens.savedIt : t.mcpGuide.next,
      connectHarness: t.mcpGuide.pastedIt,
      tryIt: t.mcpGuide.finish,
    }[step];
    return (
      <>
        <Button variant="ghost" size="sm" onClick={() => setPosition(toPreviousStep(step))}>
          {t.mcpGuide.back}
        </Button>
        <Button size="sm" onClick={() => setPosition(toNextPosition(step))}>
          {nextLabel}
        </Button>
      </>
    );
  };

  return (
    <div className="grid grid-cols-1 gap-4">
      <div>
        <h2 className="text-base font-semibold text-foreground">{t.mcpGuide.title}</h2>
        <p className="mt-1 text-[0.8125rem] leading-relaxed text-subtle">{t.mcpGuide.intro}</p>
      </div>
      <McpStepper position={position} onSelectStep={setPosition} />
      <McpGuideMascot position={position} onRestart={() => setPosition("createToken")} />
      {position === "done" ? null : (
        <McpSetupStepCard
          key={position}
          number={toStepNumber(position)}
          total={MCP_SETUP_STEPS.length}
          title={t.mcpGuide.steps[position].title}
          summary={t.mcpGuide.steps[position].summary}
          actions={toActions(position)}
        >
          {toBody(position)}
        </McpSetupStepCard>
      )}
    </div>
  );
}
