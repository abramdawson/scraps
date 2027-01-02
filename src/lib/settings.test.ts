import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SETTINGS,
  getFontFamily,
  getFontSize,
  readSettings,
  SETTINGS_KEY,
  subscribeToExternalSettings,
  writeSettings,
} from "./settings";

describe("settings storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("defaults to insert, horizontal break on, monospace 14px, and pop-out always on top without writing", () => {
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");
    expect(readSettings()).toEqual(DEFAULT_SETTINGS);
    expect(setItemSpy).not.toHaveBeenCalled();
    setItemSpy.mockRestore();
  });

  it("persists and reads back valid settings", () => {
    const next = {
      commitPlacement: "append" as const,
      includeHorizontalBreak: false,
      font: "serif" as const,
      fontSize: "lg" as const,
      popoutAlwaysOnTop: false,
    };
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
      JSON.stringify({
        commitPlacement: "bogus",
        includeHorizontalBreak: "yes",
        font: "papyrus",
        fontSize: "huge",
        popoutAlwaysOnTop: 123,
      }),
    );
    expect(readSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("maps font families and sizes cleanly", () => {
    expect(getFontFamily("monospace")).toContain("Menlo");
    expect(getFontFamily("sans")).toContain("sans-serif");
    expect(getFontFamily("serif")).toContain("Georgia");
    expect(getFontFamily("cursive")).toContain("cursive");
    expect(getFontFamily("comic")).toContain("Comic Sans");

    expect(getFontSize("xs")).toBe("12px");
    expect(getFontSize("sm")).toBe("14px");
    expect(getFontSize("base")).toBe("16px");
    expect(getFontSize("lg")).toBe("18px");
    expect(getFontSize("xl")).toBe("20px");
  });

  it("notifies subscribers on external storage updates", () => {
    const onSync = vi.fn();
    const unsubscribe = subscribeToExternalSettings(onSync);
    const updated = {
      commitPlacement: "append" as const,
      includeHorizontalBreak: false,
      font: "comic" as const,
      fontSize: "xl" as const,
      popoutAlwaysOnTop: false,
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
