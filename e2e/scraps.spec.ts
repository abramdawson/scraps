import { expect, test } from "@playwright/test";

test.describe("Scraps E2E", () => {
  test("preserves caret order while typing and persists across reload", async ({
    page,
  }) => {
    await page.goto("/");

    const colOne = page.getByLabel("Scratchpad");
    await colOne.click();
    await page.keyboard.type("hello world");

    await expect(colOne).toHaveText("hello world");

    await page.reload();
    await expect(page.getByLabel("Scratchpad")).toHaveText("hello world");
  });

  test("preserves legacy localStorage HTML untouched on load", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem("colOne", "<div>legacy <b>draft</b></div>");
        localStorage.setItem("colTwo", "old<br>archive");
        sessionStorage.setItem("seeded", "1");
      }
    });

    await page.goto("/");

    const colOne = page.getByLabel("Scratchpad");
    const colTwo = page.getByLabel("Notes");
    await expect(colOne).toContainText("legacy draft");
    await expect(colOne.locator("b")).toHaveText("draft");
    await expect(colTwo).toContainText("old");
    await expect(colTwo).toContainText("archive");
  });

  test("commits reverse-chronologically by default and switches to chronological via Settings", async ({
    page,
  }) => {
    await page.goto("/");

    const colOne = page.getByLabel("Scratchpad");
    const colTwo = page.getByLabel("Notes");

    // Default: Insert (reverse chronological).
    await colOne.click();
    await page.keyboard.type("first entry");
    await page.keyboard.press("Control+Enter");
    await expect(colTwo).toHaveText("first entry");

    await page.keyboard.type("second entry");
    await page.keyboard.press("Meta+Enter");
    await expect(colTwo).toContainText(
      /second entry[\s\S]*---[\s\S]*first entry/,
    );

    // Open Settings via Cmd+Shift+, and update insert order, horizontal break, font, and font size.
    await page.keyboard.press("Meta+Shift+Comma");
    const settingsDialog = page.getByRole("dialog", { name: /settings/i });
    await expect(settingsDialog).toBeVisible();
    await expect(settingsDialog).toContainText(/local storage only/i);
    await expect(settingsDialog).toHaveCSS(
      "background-color",
      "rgb(255, 255, 255)",
    );

    await page.getByLabel(/insert order/i).selectOption("append");
    await page
      .getByRole("switch", { name: /include horizontal break on insert/i })
      .click();
    await page.getByLabel(/^font$/i).selectOption("serif");
    await page.getByLabel(/font size/i).selectOption("lg");
    await page.keyboard.press("Escape");
    await expect(settingsDialog).toBeHidden();

    // Reload to verify all settings persisted in localStorage.
    await page.reload();
    await expect(colOne).toHaveCSS("font-family", /Georgia/);
    await expect(colOne).toHaveCSS("font-size", "18px");
    await colOne.click();
    await page.keyboard.type("third entry");
    await expect(page.getByRole("button", { name: /insert/i })).toBeVisible();
    await page.keyboard.press("Meta+Enter");

    const notesText = await colTwo.innerText();
    expect(notesText.indexOf("first entry")).toBeLessThan(
      notesText.indexOf("third entry"),
    );
    // Horizontal break was turned off, so third entry follows directly without a new ---.
    expect(notesText.split("---").length - 1).toBe(1);

    // Collapse / expand shortcut.
    await page.keyboard.press("Control+\\");
    await expect(colTwo).toBeHidden();
    await expect(page.getByRole("button", { name: /expand/i })).toBeVisible();

    await page.keyboard.press("Control+\\");
    await expect(colTwo).toBeVisible();
    await expect(page.getByRole("button", { name: /collapse/i })).toBeVisible();
  });

  test("opens Shortcuts in a dialog modal instead of inserting text", async ({
    page,
  }) => {
    await page.goto("/");

    const colOne = page.getByLabel("Scratchpad");
    await page.keyboard.press("Control+/");

    const dialog = page.getByRole("dialog", { name: /keyboard shortcuts/i });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(/insert note/i);
    await expect(dialog).toContainText(/pop out left column/i);
    await expect(dialog).toContainText(/focus right column/i);
    await expect(dialog).toContainText(/focus left column/i);
    await expect(dialog).toContainText(/settings/i);
    await expect(colOne).toHaveText("");

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("pop-out button opens a synced popup window when always-on-top is off", async ({
    context,
    page,
  }) => {
    await page.goto("/");

    // Disable always-on-top so Playwright reliably receives a standard popup page.
    await page.getByRole("button", { name: /settings/i }).click();
    await page
      .getByRole("switch", { name: /keep pop-out window always on top/i })
      .click();
    await page.keyboard.press("Escape");

    const [popup] = await Promise.all([
      context.waitForEvent("page"),
      page.getByRole("button", { name: /pop out/i }).click(),
    ]);
    await popup.waitForLoadState();

    expect(popup.url()).toContain("popout=1");
    await expect(popup.getByLabel("Scratchpad")).toBeVisible();
    await expect(popup.getByLabel("Notes")).toHaveCount(0);

    await popup.getByLabel("Scratchpad").click();
    await popup.keyboard.type("typed in popout");
    await expect(page.getByLabel("Scratchpad")).toHaveText("typed in popout");
  });

  test("syncs edits across two open tabs in real time", async ({ context }) => {
    const tab1 = await context.newPage();
    const tab2 = await context.newPage();

    await tab1.goto("/");
    await tab2.goto("/");

    const tab2ColOne = tab2.getByLabel("Scratchpad");
    await tab2ColOne.click();
    await tab2.keyboard.type("synced from tab 2");

    await expect(tab1.getByLabel("Scratchpad")).toHaveText("synced from tab 2");
  });

  test("auto-recovers notes from IndexedDB if localStorage is cleared", async ({
    page,
  }) => {
    await page.goto("/");

    const colOne = page.getByLabel("Scratchpad");
    await colOne.click();
    await page.keyboard.type("important scratch note");

    await page.waitForFunction(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open("scraps-backup", 1);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const rec = await new Promise<{ colOne?: string } | undefined>(
        (resolve) => {
          const tx = db.transaction("latest", "readonly");
          const get = tx.objectStore("latest").get("columns");
          get.onsuccess = () =>
            resolve(get.result as { colOne?: string } | undefined);
          get.onerror = () => resolve(undefined);
        },
      );
      db.close();
      return rec?.colOne === "important scratch note";
    });

    await page.evaluate(() => localStorage.clear());
    await page.reload();

    await expect(page.getByLabel("Scratchpad")).toHaveText(
      "important scratch note",
    );
  });

  test("loads offline via Service Worker and preserves notes", async ({
    context,
    page,
  }) => {
    await page.goto("/");

    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await page.waitForFunction(() =>
      Boolean(navigator.serviceWorker.controller),
    );

    const colOne = page.getByLabel("Scratchpad");
    await colOne.click();
    await page.keyboard.type("works offline");

    await context.setOffline(true);
    await page.reload();

    await expect(page.getByLabel("Scratchpad")).toHaveText("works offline");
    await context.setOffline(false);
  });

  test("preserves focused white vs unfocused tinted column styling and toolbar layout", async ({
    page,
  }) => {
    await page.goto("/");

    const grid = page.locator(".grid");
    const colOne = page.getByLabel("Scratchpad");
    const colTwo = page.getByLabel("Notes");
    const toolbar = page.locator(".bg-gray-900");
    const firstBtn = toolbar.locator("button:visible").first();

    // Unfocused background tint on the grid container (#e2e8f0 at 25% alpha).
    await expect(grid).toHaveCSS(
      "background-color",
      "rgba(226, 232, 240, 0.25)",
    );

    // Focused colOne is pure white; unfocused colTwo stays transparent over the tinted grid.
    await colOne.focus();
    await expect(colOne).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(colTwo).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");

    // Focusing colTwo swaps the white background cleanly.
    await colTwo.focus();
    await expect(colTwo).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(colOne).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");

    // Center divider is 1px #cbd5e0 on colTwo's wrapper.
    await expect(colTwo.locator("..")).toHaveCSS(
      "border-left-color",
      "rgb(203, 213, 224)",
    );
    await expect(colTwo.locator("..")).toHaveCSS("border-left-width", "1px");

    // Toolbar is #1a202c, 32px tall, with full-height buttons and crisp SVG key icons.
    await expect(toolbar).toHaveCSS("background-color", "rgb(26, 32, 44)");
    expect((await toolbar.boundingBox())?.height).toBe(32);
    expect((await firstBtn.boundingBox())?.height).toBe(32);
    expect(await toolbar.locator("svg").count()).toBeGreaterThanOrEqual(5);

    // Pop out button is fixed in the bottom-right corner of Column 1.
    const popoutBtn = page.getByRole("button", { name: /pop out/i });
    await expect(popoutBtn).toBeVisible();
    const colOneBox = await colOne.boundingBox();
    const popoutBox = await popoutBtn.boundingBox();
    expect(colOneBox).not.toBeNull();
    expect(popoutBox).not.toBeNull();
    if (colOneBox && popoutBox) {
      expect(popoutBox.x + popoutBox.width).toBeLessThanOrEqual(
        colOneBox.x + colOneBox.width,
      );
      expect(popoutBox.y).toBeGreaterThan(colOneBox.y + colOneBox.height - 80);
    }

    // Insert button only appears when colOne has text; Shortcuts and Settings are always visible.
    const insertBtn = page.getByRole("button", { name: /insert/i });
    const shortcutsBtn = page.getByRole("button", { name: /shortcuts/i });
    const settingsBtn = page.getByRole("button", { name: /settings/i });
    await expect(insertBtn).toBeHidden();
    await expect(shortcutsBtn).toBeVisible();
    await expect(settingsBtn).toBeVisible();

    await colOne.click();
    await page.keyboard.type("draft");
    await expect(insertBtn).toBeVisible();
  });
});
