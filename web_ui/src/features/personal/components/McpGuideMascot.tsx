// Shows the SpecGate robot with one plain instruction for the current setup step, and a restart once finished.
import { MascotNote } from "@/components/MascotNote";
import { Button } from "@/components/ui/Button";
import { format, t } from "@/lib/i18n";

import { MCP_TOKEN_ENV_NAME } from "../utils/mcp-config";
import type { McpGuidePosition } from "../utils/mcp-setup-step";

function toTip(position: McpGuidePosition): string {
  if (position === "done") return t.mcpGuide.doneTip;
  return format(t.mcpGuide.steps[position].tip, { env: MCP_TOKEN_ENV_NAME });
}

export function McpGuideMascot({ position, onRestart }: { position: McpGuidePosition; onRestart: () => void }) {
  return (
    <MascotNote
      label={t.mcpGuide.mascotLabel}
      action={
        position === "done" ? (
          <Button variant="outline" size="sm" onClick={onRestart}>
            {t.mcpGuide.restart}
          </Button>
        ) : null
      }
    >
      <p key={position} aria-live="polite" className="tip-in">
        {toTip(position)}
      </p>
    </MascotNote>
  );
}
