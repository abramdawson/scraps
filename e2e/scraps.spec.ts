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

  test("keyboard shortcuts insert, append, collapse, and expand", async ({
    page,
  }) => {
    await page.goto("/");

    const colOne = page.getByLabel("Scratchpad");
    const colTwo = page.getByLabel("Notes");

    await colOne.click();
    await page.keyboard.type("first entry");
    await page.keyboard.press("Control+Enter");

    await expect(colOne).toHaveText("");
    await expect(colTwo).toHaveText("first entry");

    await page.keyboard.type("second entry");
    await page.keyboard.press("Control+'");

    await expect(colOne).toHaveText("");
    await expect(colTwo).toContainText("first entry");
    await expect(colTwo).toContainText("second entry");

    await page.keyboard.press("Control+\\");
    await expect(colTwo).toBeHidden();
    await expect(page.getByRole("button", { name: /expand/i })).toBeVisible();

    await page.keyboard.press("Control+\\");
    await expect(colTwo).toBeVisible();
    await expect(page.getByRole("button", { name: /collapse/i })).toBeVisible();

    // Also works with Meta (Cmd) modifier.
    await colOne.click();
    await page.keyboard.type("meta entry");
    await page.keyboard.press("Meta+Enter");
    await expect(colOne).toHaveText("");
    await expect(colTwo).toContainText("meta entry");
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

    // Wait until IndexedDB backup has recorded the note.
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

    // Wait for the Service Worker to install, activate, and claim this page.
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

    // Toolbar is #1a202c, 32px tall, with full-height buttons.
    await expect(toolbar).toHaveCSS("background-color", "rgb(26, 32, 44)");
    expect((await toolbar.boundingBox())?.height).toBe(32);
    expect((await firstBtn.boundingBox())?.height).toBe(32);

    // Toolbar toggles Shortcuts vs Insert/Append visibility cleanly.
    const shortcutsBtn = page.getByRole("button", { name: /shortcuts/i });
    const insertBtn = page.getByRole("button", { name: /insert/i });
    const appendBtn = page.getByRole("button", { name: /append/i });
    await expect(shortcutsBtn).toBeVisible();
    await expect(insertBtn).toBeHidden();
    await expect(appendBtn).toBeHidden();

    await colOne.click();
    await page.keyboard.type("draft");
    await expect(shortcutsBtn).toBeHidden();
    await expect(insertBtn).toBeVisible();
    await expect(appendBtn).toBeVisible();
  });
});
