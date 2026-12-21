// Covers UC12 replies and files: pinning the message being answered and sending a PDF into a channel.
import { expect, test } from "@e2e/fixtures/test";
import { createBlankPdf, createTextPdf } from "@e2e/support/sample-files";

interface ChannelMessage {
  id: string;
  text: string;
  replyTo?: { id: string };
  attachment?: { type: string };
}

test.describe("UC12 replies and channel files", () => {
  test("should pin the message being answered onto the board", { tag: "@TC-UC12-04" }, async ({ team, backendApi }) => {
    const [original] = await backendApi.createMessage(team.member, team.workspace, "Keep twenty percent as holdout");

    const posted = await backendApi.callJson<{ messages: ChannelMessage[] }>(
      "POST",
      `/workspaces/${team.workspace.id}/channels/chung/messages`,
      { token: team.owner.token, body: { text: "/pin", replyToId: original.id } },
    );
    const board = await backendApi.callJson<{ columns: Array<{ items: Array<{ body: string }> }> }>(
      "GET",
      `/workspaces/${team.workspace.id}/board`,
      { token: team.owner.token },
    );

    expect(posted.messages[0].replyTo?.id).toBe(original.id);
    expect(board.columns.flatMap((column) => column.items).map((item) => item.body)).toContain("Keep twenty percent as holdout");
  });

  test("should refuse a reply to a message of another workspace", async ({ team, backendApi, createUser, uniqueId }) => {
    const stranger = await createUser("Elsewhere");
    const other = await backendApi.createWorkspace(stranger, { name: `Elsewhere ${uniqueId}` });
    const [foreign] = await backendApi.createMessage(stranger, other, "Foreign message");

    const response = await backendApi.call("POST", `/workspaces/${team.workspace.id}/channels/chung/messages`, {
      token: team.member.token,
      body: { text: "/pin", replyToId: foreign.id },
    });

    expect(response.status()).toBe(404);
  });

  test("should post a PDF into the channel as a file message", { tag: "@TC-UC12-06" }, async ({ team, backendApi }) => {
    const response = await backendApi.upload(team.member, `/workspaces/${team.workspace.id}/channels/chung/documents`, {
      name: "spec.pdf",
      mimeType: "application/pdf",
      buffer: createTextPdf("Team specification draft"),
    });
    const channel = await backendApi.callJson<{ messages: ChannelMessage[] }>(
      "GET",
      `/workspaces/${team.workspace.id}/channels/chung/messages`,
      { token: team.owner.token },
    );

    expect(response.status()).toBe(201);
    expect(channel.messages.some((message) => message.attachment)).toBe(true);
  });

  test("should refuse a scanned PDF in the channel and a file from an outsider", async ({ team, backendApi, createUser }) => {
    const outsider = await createUser("Uploader");

    const scanned = await backendApi.upload(team.member, `/workspaces/${team.workspace.id}/channels/chung/documents`, {
      name: "scan.pdf",
      mimeType: "application/pdf",
      buffer: createBlankPdf(),
    });
    const intruder = await backendApi.upload(outsider, `/workspaces/${team.workspace.id}/channels/chung/documents`, {
      name: "spam.pdf",
      mimeType: "application/pdf",
      buffer: createTextPdf("Spam"),
    });

    expect(scanned.status()).toBe(422);
    expect(intruder.status()).toBe(403);
  });
});
