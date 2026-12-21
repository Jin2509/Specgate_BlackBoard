// Verifies channel catch-up and recovery after a private answer stream is interrupted.
import { t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";

test(
  "should catch up once in order and keep the draft after reconnecting",
  { tag: "@TC-UC17-02" },
  async ({ page, team, signIn, backendApi }) => {
    let disconnected = false;
    await page.routeWebSocket("**/realtime*", (client) => {
      const server = client.connectToServer();
      server.onMessage((message) => {
        if (!disconnected) client.send(message);
      });
    });
    await signIn(page, team.member);
    await page.goto(`/w/${team.workspace.id}/c/chung`);
    const composer = page.getByLabel(t.channel.messageLabel);
    await expect(composer).toBeVisible();
    disconnected = true;
    await page.context().setOffline(true);
    await expect(page.getByText(t.common.offline)).toBeVisible();
    await composer.fill("My draft");
    const texts = ["First missed message", "Second missed message"];
    for (const text of texts) await backendApi.createMessage(team.owner, team.workspace, text);
    await expect(page.getByText(texts[0], { exact: true })).toHaveCount(0);
    disconnected = false;
    await page.context().setOffline(false);
    await expect(page.getByText(t.common.offline)).toBeHidden();
    await expect(composer).toHaveValue("My draft");
    const missed = page.getByText(/^First missed message$|^Second missed message$/);
    await expect(missed).toHaveText(texts);
    await composer.press("Enter");
    await expect(page.getByText("My draft", { exact: true })).toBeVisible();
  },
);

test(
  "should retain a visible answer fragment and regenerate after reconnecting",
  { tag: "@TC-UC17-03" },
  async ({ page, team, backendApi, signIn }) => {
    const conversation = await backendApi.createConversation(team.member);
    await backendApi.createTurn(team.member, conversation.id, "Start conversation");
    await signIn(page, team.member);
    await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversation.id}`);
    // Deliver only the first delta from the real response so the fake provider cannot finish before the disconnect.
    await page.evaluate(() => {
      const fetchResponse = window.fetch.bind(window);
      window.fetch = async (input, init) => {
        const response = await fetchResponse(input, init);
        if (!response.headers.get("content-type")?.includes("text/event-stream") || !response.body) return response;
        window.fetch = fetchResponse;
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
        let prefix = "";
        const stream = new ReadableStream<Uint8Array>({
          async start(controller) {
            while (true) {
              const chunk = await reader.read();
              if (chunk.done) throw new Error("The answer ended before its first delta.");
              prefix += chunk.value;
              const delta = prefix.match(/event: delta\r?\n[^\n]+\r?\n\r?\n/);
              if (!delta || delta.index === undefined) continue;
              window.addEventListener(
                "offline",
                () => {
                  controller.error(new Error("Connection interrupted"));
                  void reader.cancel().catch(() => undefined);
                },
                { once: true },
              );
              controller.enqueue(new TextEncoder().encode(prefix.slice(0, delta.index + delta[0].length)));
              return;
            }
          },
        });
        return new Response(stream, { headers: response.headers, status: response.status });
      };
    });
    const question = "Check the current plan";
    await page.getByLabel(t.personal.questionLabel).fill(question);
    const firstDelta = page
      .waitForResponse((response) => response.url().endsWith("/turns") && response.request().method() === "POST")
      .then(async (response) => {
        const match = (await response.text()).match(/event: delta\r?\ndata: (.+)/);
        if (!match) throw new Error("The provider emitted no answer delta.");
        return (JSON.parse(match[1]) as { text: string }).text;
      });
    await page.getByRole("button", { name: t.personal.sendQuestion }).click();
    const deltaText = await firstDelta;
    const fragment = page.getByText(deltaText.trim(), { exact: false }).last();
    await expect(fragment).toBeVisible();
    await page.context().setOffline(true);
    await expect(page.getByText(t.personal.streamInterrupted).first()).toBeVisible();
    await page.context().setOffline(false);
    await page.reload();
    await expect(page.locator("[data-turn-id]").last()).toContainText(deltaText.trim());
    await page.getByRole("button", { name: t.personal.regenerate }).click();
    await expect
      .poll(async () => {
        const saved = await backendApi.callJson<{ turns: Array<{ text: string; versions?: string[] }> }>(
          "GET",
          `/conversations/${conversation.id}`,
          { token: team.member.token },
        );
        const answer = saved.turns.at(-1);
        return answer?.text.includes(question) ? answer.versions?.length : 0;
      })
      .toBe(2);
  },
);
