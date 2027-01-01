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

  it("defaults to insert (reverse chronological) without stuck Control modifier bug", () => {
    render(<App />);
    const colOne = screen.getByLabelText("Scratchpad");
    const colTwo = screen.getByLabelText("Notes");

    typeInPane(colOne, "first note");

    // Pressing Control without keyup then plain Enter must not trigger commit.
    fireEvent.keyDown(document, { key: "Control", ctrlKey: true });
    fireEvent.keyDown(document, { key: "Enter", ctrlKey: false });
    expect(colOne.innerHTML).toBe("first note");
    expect(colTwo.innerHTML).toBe("");

    // Ctrl+Enter inserts first note cleanly (no 'null' artifact).
    fireEvent.keyDown(document, { key: "Enter", ctrlKey: true });
    expect(colOne.innerHTML).toBe("");
    expect(colTwo.innerHTML).toBe("first note");

    // Second Ctrl+Enter prepends on top (reverse chronological).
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

  it("lets users change insert order and font in Settings via Cmd+Shift+, and persists to localStorage", () => {
    render(<App />);
    const colOne = screen.getByLabelText("Scratchpad");
    const colTwo = screen.getByLabelText("Notes");

    typeInPane(colOne, "first note");
    fireEvent.keyDown(document, { key: "Enter", metaKey: true });
    expect(colTwo.innerHTML).toBe("first note");

    // Open Settings dialog with Cmd+Shift+, (browsers report key "<" + code "Comma").
    fireEvent.keyDown(document, {
      key: "<",
      code: "Comma",
      metaKey: true,
      shiftKey: true,
    });
    const dialog = screen.getByRole("dialog", { name: /settings/i });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent(/local storage only/i);
    expect(dialog).toHaveTextContent(/inserted notes/i);

    const orderSelect = screen.getByLabelText(/insert order/i);
    const fontSelect = screen.getByLabelText(/^font$/i);
    expect(orderSelect).toHaveValue("insert");
    expect(fontSelect).toHaveValue("monospace");

    fireEvent.change(orderSelect, { target: { value: "append" } });
    fireEvent.change(fontSelect, { target: { value: "comic" } });

    expect(window.localStorage.getItem(SETTINGS_KEY)).toBe(
      JSON.stringify({ commitPlacement: "append", font: "comic" }),
    );
    expect(colOne.style.fontFamily).toContain("Comic Sans");
    expect(colTwo.style.fontFamily).toContain("Comic Sans");

    // Toggle closed via Cmd+Shift+,.
    fireEvent.keyDown(document, {
      key: "<",
      code: "Comma",
      metaKey: true,
      shiftKey: true,
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Now Cmd+Enter appends to the bottom while button stays consistent ("Insert").
    typeInPane(colOne, "second note");
    expect(screen.getByRole("button", { name: /insert/i })).toBeVisible();
    fireEvent.keyDown(document, { key: "Enter", metaKey: true });
    expect(colTwo.innerHTML).toBe("first note<br>second note");
  });

  it("opens Shortcuts in a dialog modal with separate column focus rows and ⌘ on macOS", () => {
    const platformSpy = vi
      .spyOn(navigator, "platform", "get")
      .mockReturnValue("MacIntel");

    render(<App />);
    const colOne = screen.getByLabelText("Scratchpad");

    expect(
      screen.getByRole("button", { name: /shortcuts/i }),
    ).toHaveTextContent("⌘/");
    expect(screen.getByRole("button", { name: /settings/i })).toHaveTextContent(
      "⌘⇧,",
    );

    fireEvent.keyDown(document, { key: "/", metaKey: true });

    const dialog = screen.getByRole("dialog", { name: /keyboard shortcuts/i });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent(/insert note/i);
    expect(dialog).toHaveTextContent(/focus right column/i);
    expect(dialog).toHaveTextContent(/focus left column/i);
    expect(dialog).toHaveTextContent(/settings/i);
    expect(colOne.innerHTML).toBe("");
    expect(window.localStorage.getItem(COL_ONE_KEY)).toBeNull();

    // Editor shortcuts are paused while a dialog is open.
    fireEvent.keyDown(document, { key: "Enter", metaKey: true });
    expect(screen.getByLabelText("Notes").innerHTML).toBe("");

    // Pressing Cmd+/ again closes the Shortcuts dialog.
    fireEvent.keyDown(document, { key: "/", metaKey: true });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    platformSpy.mockRestore();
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
