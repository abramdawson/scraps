import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { SETTINGS_KEY } from "./lib/settings";
import {
  _resetStorageStateForTests,
  backupToIndexedDb,
  COL_ONE_KEY,
  COL_TWO_KEY,
} from "./lib/storage";

async function clearIndexedDb(): Promise<void> {
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase("scraps-backup");
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
}

function Boom(): never {
  throw new Error("boom");
}

function typeInPane(el: HTMLElement, html: string) {
  el.innerHTML = html;
  fireEvent.input(el);
}

describe("Scraps App", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.history.replaceState({}, "", "/");
    _resetStorageStateForTests();
    await clearIndexedDb();
  });

  it("loads existing localStorage HTML untouched without overwriting on mount", () => {
    window.localStorage.setItem(COL_ONE_KEY, "<div>existing draft</div>");
    window.localStorage.setItem(COL_TWO_KEY, "old note<br>line 2");
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");

    render(<App />);

    expect(screen.getByLabelText("Scratchpad").innerHTML).toBe(
      "<div>existing draft</div>",
    );
    expect(screen.getByLabelText("Notes").innerHTML).toBe("old note<br>line 2");
    expect(setItemSpy).not.toHaveBeenCalled();
    setItemSpy.mockRestore();
  });

  it("recovers notes from IndexedDB when localStorage was wiped", async () => {
    await backupToIndexedDb(
      { colOne: "recovered draft", colTwo: "recovered archive" },
      { snapshot: true, reason: "autosave" },
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByLabelText("Scratchpad").innerHTML).toBe(
        "recovered draft",
      );
      expect(screen.getByLabelText("Notes").innerHTML).toBe(
        "recovered archive",
      );
    });
    expect(window.localStorage.getItem(COL_ONE_KEY)).toBe("recovered draft");
    expect(window.localStorage.getItem(COL_TWO_KEY)).toBe("recovered archive");
  });

  it("does not overwrite intentionally cleared empty localStorage with IndexedDB backup", async () => {
    await backupToIndexedDb(
      { colOne: "old backup", colTwo: "old archive" },
      { snapshot: true, reason: "autosave" },
    );
    window.localStorage.setItem(COL_ONE_KEY, "");
    window.localStorage.setItem(COL_TWO_KEY, "");

    render(<App />);
    await new Promise((resolve) => setTimeout(resolve, 30));

    expect(screen.getByLabelText("Scratchpad").innerHTML).toBe("");
    expect(screen.getByLabelText("Notes").innerHTML).toBe("");
  });

  it("persists edits and syncs updates from another tab via storage event", () => {
    render(<App />);
    const colOne = screen.getByLabelText("Scratchpad");
    const colTwo = screen.getByLabelText("Notes");

    typeInPane(colOne, "from tab 1");
    expect(window.localStorage.getItem(COL_ONE_KEY)).toBe("from tab 1");

    window.localStorage.setItem(COL_ONE_KEY, "updated in tab 2");
    window.localStorage.setItem(COL_TWO_KEY, "archive from tab 2");
    fireEvent(
      window,
      new StorageEvent("storage", {
        key: COL_ONE_KEY,
        newValue: "updated in tab 2",
      }),
    );

    expect(colOne.innerHTML).toBe("updated in tab 2");
    expect(colTwo.innerHTML).toBe("archive from tab 2");
  });

  it("defaults to insert with horizontal break without stuck Control modifier bug", () => {
    render(<App />);
    const colOne = screen.getByLabelText("Scratchpad");
    const colTwo = screen.getByLabelText("Notes");

    typeInPane(colOne, "first note");

    // Pressing Control without keyup then plain Enter must not trigger insert.
    fireEvent.keyDown(document, { key: "Control", ctrlKey: true });
    fireEvent.keyDown(document, { key: "Enter", ctrlKey: false });
    expect(colOne.innerHTML).toBe("first note");
    expect(colTwo.innerHTML).toBe("");

    // Ctrl+Enter inserts first note cleanly (no 'null' artifact).
    fireEvent.keyDown(document, { key: "Enter", ctrlKey: true });
    expect(colOne.innerHTML).toBe("");
    expect(colTwo.innerHTML).toBe("first note");

    // Second Ctrl+Enter prepends on top with horizontal break.
    typeInPane(colOne, "second note");
    fireEvent.keyDown(document, { key: "Enter", ctrlKey: true });
    expect(colOne.innerHTML).toBe("");
    expect(colTwo.innerHTML).toBe("second note<br><br>---<br><br>first note");

    // Ctrl+\ toggles Collapse / Expand.
    expect(
      screen.getByRole("button", { name: /collapse/i }),
    ).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "\\", ctrlKey: true });
    expect(screen.getByRole("button", { name: /expand/i })).toBeInTheDocument();
  });

  it("updates insert order, horizontal break, font, font size, and pop-out setting via Settings", () => {
    render(<App />);
    const colOne = screen.getByLabelText("Scratchpad");
    const colTwo = screen.getByLabelText("Notes");

    typeInPane(colOne, "first note");
    fireEvent.keyDown(document, { key: "Enter", metaKey: true });
    expect(colTwo.innerHTML).toBe("first note");

    // Open Settings dialog with Cmd+Shift+,.
    fireEvent.keyDown(document, {
      key: "<",
      code: "Comma",
      metaKey: true,
      shiftKey: true,
    });
    const dialog = screen.getByRole("dialog", { name: /settings/i });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent(/local storage only/i);

    const orderSelect = screen.getByLabelText(/insert order/i);
    const breakToggle = screen.getByRole("switch", {
      name: /include horizontal break on insert/i,
    });
    const fontSelect = screen.getByLabelText(/^font$/i);
    const fontSizeSelect = screen.getByLabelText(/font size/i);
    const pipToggle = screen.getByRole("switch", {
      name: /keep pop-out window always on top/i,
    });

    expect(orderSelect).toHaveValue("insert");
    expect(breakToggle).toHaveAttribute("aria-checked", "true");
    expect(fontSelect).toHaveValue("monospace");
    expect(fontSizeSelect).toHaveValue("sm");
    expect(pipToggle).toHaveAttribute("aria-checked", "true");

    fireEvent.change(orderSelect, { target: { value: "append" } });
    fireEvent.click(breakToggle);
    fireEvent.change(fontSelect, { target: { value: "comic" } });
    fireEvent.change(fontSizeSelect, { target: { value: "lg" } });
    fireEvent.click(pipToggle);

    expect(window.localStorage.getItem(SETTINGS_KEY)).toBe(
      JSON.stringify({
        commitPlacement: "append",
        includeHorizontalBreak: false,
        font: "comic",
        fontSize: "lg",
        popoutAlwaysOnTop: false,
      }),
    );
    expect(colOne.style.fontFamily).toContain("Comic Sans");
    expect(colOne.style.fontSize).toBe("18px");
    expect(colTwo.style.fontSize).toBe("18px");

    // Close dialog via Cmd+Shift+,.
    fireEvent.keyDown(document, {
      key: "<",
      code: "Comma",
      metaKey: true,
      shiftKey: true,
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Appending with horizontal break disabled omits ---.
    typeInPane(colOne, "second note");
    fireEvent.keyDown(document, { key: "Enter", metaKey: true });
    expect(colTwo.innerHTML).toBe("first note<br>second note");
  });

  it("opens Shortcuts dialog with inline SVG icons and separate column focus rows", () => {
    const platformSpy = vi
      .spyOn(navigator, "platform", "get")
      .mockReturnValue("MacIntel");

    render(<App />);
    const colOne = screen.getByLabelText("Scratchpad");

    const shortcutsBtn = screen.getByRole("button", { name: /shortcuts/i });
    const settingsBtn = screen.getByRole("button", { name: /settings/i });
    const popoutBtn = screen.getByRole("button", { name: /pop out/i });
    expect(shortcutsBtn.querySelectorAll("svg").length).toBeGreaterThanOrEqual(
      2,
    );
    expect(settingsBtn.querySelectorAll("svg").length).toBeGreaterThanOrEqual(
      3,
    );
    expect(popoutBtn.querySelectorAll("svg").length).toBeGreaterThanOrEqual(4);

    fireEvent.keyDown(document, { key: "/", metaKey: true });

    const dialog = screen.getByRole("dialog", { name: /keyboard shortcuts/i });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent(/insert note/i);
    expect(dialog).toHaveTextContent(/pop out left column/i);
    expect(dialog).toHaveTextContent(/focus right column/i);
    expect(dialog).toHaveTextContent(/focus left column/i);
    expect(dialog).toHaveTextContent(/settings/i);
    expect(dialog.querySelectorAll("kbd svg").length).toBeGreaterThanOrEqual(
      10,
    );
    expect(colOne.innerHTML).toBe("");

    fireEvent.keyDown(document, { key: "/", metaKey: true });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    platformSpy.mockRestore();
  });

  it("opens pop-out window via button or Cmd+Shift+\\ and supports popout=1 single-column mode", () => {
    const openSpy = vi.spyOn(window, "open").mockReturnValue(null);

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /pop out/i }));
    expect(openSpy).toHaveBeenCalledWith(
      expect.stringContaining("popout=1"),
      "scraps-popout",
      expect.stringContaining("popup=yes"),
    );

    openSpy.mockClear();
    fireEvent.keyDown(document, {
      key: "|",
      code: "Backslash",
      metaKey: true,
      shiftKey: true,
    });
    expect(openSpy).toHaveBeenCalledTimes(1);
    openSpy.mockRestore();
  });

  it("renders portable single-column scratchpad when loaded with ?popout=1", () => {
    window.history.replaceState({}, "", "/?popout=1");
    render(<App />);

    expect(screen.getByLabelText("Scratchpad")).toBeInTheDocument();
    expect(screen.queryByLabelText("Notes")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /pop out/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /collapse/i }),
    ).not.toBeInTheDocument();
  });

  it("shows a storage warning instead of crashing when localStorage throws", () => {
    render(<App />);
    const colOne = screen.getByLabelText("Scratchpad");
    const spy = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      });

    typeInPane(colOne, "unsavable note");

    expect(screen.getByRole("status")).toHaveTextContent(
      /storage unavailable/i,
    );
    expect(colOne.innerHTML).toBe("unsavable note");
    spy.mockRestore();
  });

  it("renders recovery fallback in ErrorBoundary without deleting saved notes", () => {
    window.localStorage.setItem(COL_ONE_KEY, "precious note");
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );

    expect(screen.getByText(/something went wrong/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /copy saved notes/i }),
    ).toBeInTheDocument();
    expect(window.localStorage.getItem(COL_ONE_KEY)).toBe("precious note");
    consoleSpy.mockRestore();
  });
});
