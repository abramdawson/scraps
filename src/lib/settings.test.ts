import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SETTINGS,
  readSettings,
  SETTINGS_KEY,
  subscribeToExternalSettings,
  writeSettings,
} from "./settings";

describe("settings storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("defaults to insert (reverse chronological) without writing to localStorage", () => {
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");
    expect(readSettings()).toEqual(DEFAULT_SETTINGS);
    expect(setItemSpy).not.toHaveBeenCalled();
    setItemSpy.mockRestore();
  });

  it("persists and reads back valid settings", () => {
    expect(writeSettings({ commitPlacement: "append" })).toBe(true);
    expect(window.localStorage.getItem(SETTINGS_KEY)).toBe(
      JSON.stringify({ commitPlacement: "append" }),
    );
    expect(readSettings()).toEqual({ commitPlacement: "append" });
  });

  it("falls back to defaults on invalid JSON or unknown values", () => {
    window.localStorage.setItem(SETTINGS_KEY, "{broken");
    expect(readSettings()).toEqual(DEFAULT_SETTINGS);

    window.localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ commitPlacement: "bogus" }),
    );
    expect(readSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("notifies subscribers on external storage updates", () => {
    const onSync = vi.fn();
    const unsubscribe = subscribeToExternalSettings(onSync);

    window.localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ commitPlacement: "append" }),
    );
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: SETTINGS_KEY,
        newValue: JSON.stringify({ commitPlacement: "append" }),
      }),
    );

    expect(onSync).toHaveBeenCalledWith({ commitPlacement: "append" });
    unsubscribe();
  });
});
