import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  _resetStorageStateForTests,
  backupToIndexedDb,
  COL_ONE_KEY,
  COL_TWO_KEY,
  combineForAppend,
  combineForInsert,
  listBackupSnapshots,
  readIndexedDbBackup,
  readInitialColumns,
  writeColumn,
} from "./storage";

async function clearIndexedDb(): Promise<void> {
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase("scraps-backup");
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
}

describe("storage helpers", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    _resetStorageStateForTests();
    await clearIndexedDb();
  });

  it("reads existing colOne/colTwo without writing to localStorage", () => {
    window.localStorage.setItem(COL_ONE_KEY, "<div>draft</div>");
    window.localStorage.setItem(COL_TWO_KEY, "archive<br/>item");
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");

    const initial = readInitialColumns();
    expect(initial).toEqual({
      colOne: "<div>draft</div>",
      colTwo: "archive<br/>item",
      localStorageMissing: false,
    });
    expect(setItemSpy).not.toHaveBeenCalled();
    setItemSpy.mockRestore();
  });

  it("distinguishes wiped localStorage (null) from intentionally cleared ('')", () => {
    expect(readInitialColumns().localStorageMissing).toBe(true);

    window.localStorage.setItem(COL_ONE_KEY, "");
    window.localStorage.setItem(COL_TWO_KEY, "");
    expect(readInitialColumns().localStorageMissing).toBe(false);
  });

  it("combines columns cleanly with or without horizontal breaks and never produces 'null'", () => {
    expect(combineForInsert("new", "", true)).toBe("new");
    expect(combineForInsert("new", "old", true)).toBe(
      "new<br/><br/>---<br/><br/>old",
    );
    expect(combineForInsert("", "old", true)).toBe("---<br/><br/>old");
    expect(combineForInsert("", "", true)).toBe("---");

    expect(combineForInsert("new", "old", false)).toBe("new<br/>old");
    expect(combineForInsert("", "old", false)).toBe("old");

    expect(combineForAppend("new", "", true)).toBe("new");
    expect(combineForAppend("new", "old", true)).toBe(
      "old<br/><br/>---<br/><br/>new",
    );
    expect(combineForAppend("", "old", true)).toBe("old<br/><br/>---");
    expect(combineForAppend("", "", true)).toBe("---");

    expect(combineForAppend("new", "old", false)).toBe("old<br/>new");
    expect(combineForAppend("", "old", false)).toBe("old");
  });

  it("handles localStorage quota errors safely without throwing", () => {
    const spy = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      });

    const result = writeColumn(COL_ONE_KEY, "large note");
    expect(result.ok).toBe(false);
    spy.mockRestore();
  });

  it("backs up to IndexedDB, restores latest, and caps rolling snapshots", async () => {
    await backupToIndexedDb(
      { colOne: "draft", colTwo: "saved" },
      { snapshot: true, reason: "insert" },
    );

    const restored = await readIndexedDbBackup();
    expect(restored).toEqual({ colOne: "draft", colTwo: "saved" });

    for (let i = 0; i < 30; i += 1) {
      await backupToIndexedDb(
        { colOne: `draft-${i}`, colTwo: "saved" },
        { snapshot: true, reason: "insert" },
      );
    }

    const snapshots = await listBackupSnapshots();
    expect(snapshots.length).toBeLessThanOrEqual(25);
    expect(snapshots.at(-1)?.colOne).toBe("draft-29");
  });
});
