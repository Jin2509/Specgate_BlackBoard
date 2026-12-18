// Verifies the choice of quoted and human-authored content when pinning a mixed channel message.
import type { Page } from "@playwright/test";

import { format, t } from "@/lib/i18n";

import type { BackendApi, TestUser, TestWorkspace } from "../fixtures/backend-api";
import backendMessages from "../fixtures/backend-messages.json";
import { expect, test } from "../fixtures/test";

const QUOTED = "Check all three questions";
const COMMENT = "Please review these questions";

async function postMixedMessage(api: BackendApi, user: TestUser, workspace: TestWorkspace): Promise<string> {
  const conversation = await api.createConversation(user);
  await api.createTurn(user, conversation.id, QUOTED);
  const answer = (await api.listTurns(user, conversation.id)).at(-1)!;
  const highlight = await api.createPrivateHighlight(user, conversation.id, answer.id, QUOTED);
  const posted = await api.callJson<{ id: string }>("POST", "/private-highlights/send", {
    token: user.token,
    body: { workspaceId: workspace.id, channelId: "chung", ids: [highlight.id], text: COMMENT },
  });
  return posted.id;
}

test(
  "should offer a choice when pinning a message with a quote",
  { tag: "@TC-UC14-05" },
  async ({ page, team, backendApi, signIn }) => {
    const id = await postMixedMessage(backendApi, team.owner, team.workspace);
    await signIn(page, team.member);
    await page.goto(`/w/${team.workspace.id}/c/chung`);
    await submitPin(page, id);
    await expect(page.getByText(backendMessages.pin.choiceNotice).first()).toBeVisible();
    test.fail(true, "The web client shows a notice without the pin-choice buttons.");
    await expect(page.getByRole("button", { name: backendMessages.pin.pinBoth })).toBeVisible({ timeout: 3000 });
  },
);

test(
  "should let the mascot show and clear a missed error",
  { tag: "@TC-UC02-05" },
  async ({ page, team, backendApi, signIn }) => {
    const id = await postMixedMessage(backendApi, team.owner, team.workspace);
    await signIn(page, team.member);
    await page.goto(`/w/${team.workspace.id}/c/chung`);
    const toast = page
      .getByRole("listitem")
      .filter({ hasText: backendMessages.pin.choiceNotice })
      .filter({ has: page.getByRole("button", { name: t.common.close, exact: true }) });
    const missed = page.getByRole("region", { name: t.common.mascotNoticesTitle });

    await submitPin(page, id);
    await expect(toast).toBeVisible();
    await missed.getByRole("button", { name: format(t.common.mascotNoticesOpen, { count: 1 }) }).click();
    const notice = missed.getByRole("listitem").filter({ hasText: backendMessages.pin.choiceNotice });
    await notice.getByRole("button", { name: t.common.mascotNoticeDismiss }).click();
    await expect(missed).toBeHidden();

    await submitPin(page, id);
    await toast.getByRole("button", { name: t.common.close, exact: true }).click();
    await expect(toast).toBeHidden();
    await expect(missed).toBeHidden();
  },
);

async function submitPin(page: Page, id: string): Promise<void> {
  const original = page.locator(`article[data-message-id="${id}"]`);
  await original.hover();
  await original.getByRole("button", { name: t.channel.replyAction }).click();
  const composer = page.getByLabel(t.channel.messageLabel);
  await composer.fill("/pin");
  await composer.press("Escape");
  await composer.press("Enter");
  await page.getByRole("button", { name: t.board.confirmAdd }).click();
}

test(
  "should retain the selected speakers when a pin choice is submitted",
  { tag: "@TC-UC14-05" },
  async ({ team, backendApi }) => {
    const id = await postMixedMessage(backendApi, team.owner, team.workspace);
    const path = `/workspaces/${team.workspace.id}`;
    for (const pinPart of ["both", "text"] as const) {
      await backendApi.callJson("POST", `${path}/channels/chung/messages`, {
        token: team.member.token,
        body: { text: "/pin", replyToId: id, pinPart },
      });
      const board = await backendApi.callJson<{
        columns: Array<{ items: Array<{ number: number; body: string; parts?: Array<{ speaker: string; text: string }> }> }>;
      }>("GET", `${path}/board`, { token: team.member.token });
      const latest = board.columns.flatMap((column) => column.items).sort((left, right) => right.number - left.number)[0];
      if (pinPart === "both") {
        expect(latest.parts?.map((part) => part.text)).toEqual([COMMENT, QUOTED]);
        expect(latest.parts?.[0].speaker).not.toEqual(latest.parts?.[1].speaker);
      } else {
        expect(latest.body).toContain(COMMENT);
        expect(latest.body).not.toContain(QUOTED);
      }
    }
  },
);
