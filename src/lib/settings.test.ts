import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SETTINGS,
  getFontFamily,
  readSettings,
  SETTINGS_KEY,
  subscribeToExternalSettings,
  writeSettings,
} from "./settings";

describe("settings storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("defaults to insert and monospace without writing to localStorage", () => {
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");
    expect(readSettings()).toEqual(DEFAULT_SETTINGS);
    expect(setItemSpy).not.toHaveBeenCalled();
    setItemSpy.mockRestore();
  });

  it("persists and reads back valid settings", () => {
    const next = { commitPlacement: "append" as const, font: "serif" as const };
    expect(writeSettings(next)).toBe(true);
    expect(window.localStorage.getItem(SETTINGS_KEY)).toBe(
      JSON.stringify(next),
    );
    expect(readSettings()).toEqual(next);
  });

  it("falls back to defaults on invalid JSON or unknown values", () => {
    window.localStorage.setItem(SETTINGS_KEY, "{broken");
    expect(readSettings()).toEqual(DEFAULT_SETTINGS);

    window.localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ commitPlacement: "bogus", font: "papyrus" }),
    );
    expect(readSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("maps each font option to a CSS font-family stack", () => {
    expect(getFontFamily("monospace")).toContain("Menlo");
    expect(getFontFamily("sans")).toContain("sans-serif");
    expect(getFontFamily("serif")).toContain("Georgia");
    expect(getFontFamily("cursive")).toContain("cursive");
    expect(getFontFamily("comic")).toContain("Comic Sans");
  });

  it("notifies subscribers on external storage updates", () => {
    const onSync = vi.fn();
    const unsubscribe = subscribeToExternalSettings(onSync);
    const updated = {
      commitPlacement: "append" as const,
      font: "comic" as const,
    };

    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(updated));
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: SETTINGS_KEY,
        newValue: JSON.stringify(updated),
      }),
    );

    expect(onSync).toHaveBeenCalledWith(updated);
    unsubscribe();
  });
});
