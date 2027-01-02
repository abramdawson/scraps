export const COL_ONE_KEY = "colOne";
export const COL_TWO_KEY = "colTwo";

export type ColumnKey = typeof COL_ONE_KEY | typeof COL_TWO_KEY;

export interface ColumnsState {
  colOne: string;
  colTwo: string;
}

export interface InitialColumnsResult extends ColumnsState {
  /**
   * True only when neither key exists in localStorage (null), meaning storage
   * was never initialized or was wiped — not when the user cleared text to "".
   */
  localStorageMissing: boolean;
}

export interface WriteResult {
  ok: boolean;
  error?: unknown;
}

export interface BackupSnapshot extends ColumnsState {
  id?: number;
  reason: string;
  createdAt: number;
}

interface LatestBackupRecord extends ColumnsState {
  id: "columns";
  updatedAt: number;
}

const DB_NAME = "scraps-backup";
const DB_VERSION = 1;
const LATEST_STORE = "latest";
const SNAPSHOTS_STORE = "snapshots";
const MAX_SNAPSHOTS = 25;
const SNAPSHOT_INTERVAL_MS = 60_000;

let lastSnapshotAt = 0;
let lastSnapshotSignature = "";
let persistRequested = false;

export function readColumn(key: ColumnKey): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function readInitialColumns(): InitialColumnsResult {
  const rawOne = readColumn(COL_ONE_KEY);
  const rawTwo = readColumn(COL_TWO_KEY);

  return {
    colOne: rawOne ?? "",
    colTwo: rawTwo ?? "",
    localStorageMissing: rawOne === null && rawTwo === null,
  };
}

export function writeColumn(key: ColumnKey, value: string): WriteResult {
  try {
    window.localStorage.setItem(key, value);
    return { ok: true };
  } catch (error) {
    return { ok: false, error };
  }
}

export function writeColumns(columns: ColumnsState): WriteResult {
  const first = writeColumn(COL_ONE_KEY, columns.colOne);
  if (!first.ok) return first;
  return writeColumn(COL_TWO_KEY, columns.colTwo);
}

export function combineForInsert(
  colOne: string,
  colTwo: string,
  includeHorizontalBreak = true,
): string {
  if (colOne === "") {
    if (!includeHorizontalBreak) return colTwo;
    return colTwo === "" ? "---" : `---<br/><br/>${colTwo}`;
  }
  if (colTwo === "") {
    return colOne;
  }
  return includeHorizontalBreak
    ? `${colOne}<br/><br/>---<br/><br/>${colTwo}`
    : `${colOne}<br/>${colTwo}`;
}

export function combineForAppend(
  colOne: string,
  colTwo: string,
  includeHorizontalBreak = true,
): string {
  if (colOne === "") {
    if (!includeHorizontalBreak) return colTwo;
    return colTwo === "" ? "---" : `${colTwo}<br/><br/>---`;
  }
  if (colTwo === "") {
    return colOne;
  }
  return includeHorizontalBreak
    ? `${colTwo}<br/><br/>---<br/><br/>${colOne}`
    : `${colTwo}<br/>${colOne}`;
}

/**
 * Keeps open tabs in sync so a stale background tab cannot silently overwrite
 * newer edits when focused or typed into later.
 */
export function subscribeToExternalStorage(
  onSync: (columns: ColumnsState) => void,
): () => void {
  let lastSeenOne = readColumn(COL_ONE_KEY);
  let lastSeenTwo = readColumn(COL_TWO_KEY);

  const syncFromStorage = (force: boolean) => {
    const rawOne = readColumn(COL_ONE_KEY);
    const rawTwo = readColumn(COL_TWO_KEY);
    if (rawOne === null && rawTwo === null) return;
    if (!force && rawOne === lastSeenOne && rawTwo === lastSeenTwo) return;
    lastSeenOne = rawOne;
    lastSeenTwo = rawTwo;
    onSync({
      colOne: rawOne ?? "",
      colTwo: rawTwo ?? "",
    });
  };

  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === COL_ONE_KEY ||
      event.key === COL_TWO_KEY ||
      event.key === null
    ) {
      syncFromStorage(true);
    }
  };

  const handleVisibility = () => {
    if (document.visibilityState === "visible") {
      syncFromStorage(false);
    }
  };

  window.addEventListener("storage", handleStorage);
  document.addEventListener("visibilitychange", handleVisibility);

  return () => {
    window.removeEventListener("storage", handleStorage);
    document.removeEventListener("visibilitychange", handleVisibility);
  };
}

/**
 * Requests persistent browser storage so Chrome/Firefox avoid evicting notes
 * under storage pressure. Safe no-op where unsupported.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (persistRequested) return false;
  persistRequested = true;

  try {
    if (navigator.storage && typeof navigator.storage.persist === "function") {
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore permission or unsupported environment errors.
  }
  return false;
}

function openBackupDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") {
      resolve(null);
      return;
    }

    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(LATEST_STORE)) {
          db.createObjectStore(LATEST_STORE, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(SNAPSHOTS_STORE)) {
          db.createObjectStore(SNAPSHOTS_STORE, {
            keyPath: "id",
            autoIncrement: true,
          });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function closeDb(db: IDBDatabase): void {
  try {
    db.close();
  } catch {
    // Ignore close errors.
  }
}

export async function readIndexedDbBackup(): Promise<ColumnsState | null> {
  const db = await openBackupDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(LATEST_STORE, "readonly");
      const store = tx.objectStore(LATEST_STORE);
      const req = store.get("columns");
      req.onsuccess = () => {
        const record = req.result as LatestBackupRecord | undefined;
        closeDb(db);
        if (!record || (record.colOne === "" && record.colTwo === "")) {
          resolve(null);
          return;
        }
        resolve({ colOne: record.colOne, colTwo: record.colTwo });
      };
      req.onerror = () => {
        closeDb(db);
        resolve(null);
      };
    } catch {
      closeDb(db);
      resolve(null);
    }
  });
}

export async function backupToIndexedDb(
  columns: ColumnsState,
  options: { snapshot?: boolean; reason?: string } = {},
): Promise<void> {
  const db = await openBackupDb();
  if (!db) return;

  const now = Date.now();
  const signature = `${columns.colOne}\u0000${columns.colTwo}`;
  const hasContent = columns.colOne !== "" || columns.colTwo !== "";
  const shouldSnapshot =
    hasContent &&
    signature !== lastSnapshotSignature &&
    (options.snapshot === true || now - lastSnapshotAt >= SNAPSHOT_INTERVAL_MS);

  return new Promise((resolve) => {
    try {
      const storeNames = shouldSnapshot
        ? [LATEST_STORE, SNAPSHOTS_STORE]
        : [LATEST_STORE];
      const tx = db.transaction(storeNames, "readwrite");

      const latestStore = tx.objectStore(LATEST_STORE);
      const latestRecord: LatestBackupRecord = {
        id: "columns",
        colOne: columns.colOne,
        colTwo: columns.colTwo,
        updatedAt: now,
      };
      latestStore.put(latestRecord);

      if (shouldSnapshot) {
        const snapStore = tx.objectStore(SNAPSHOTS_STORE);
        const snapshot: BackupSnapshot = {
          colOne: columns.colOne,
          colTwo: columns.colTwo,
          reason: options.reason ?? "autosave",
          createdAt: now,
        };
        snapStore.add(snapshot);
        lastSnapshotAt = now;
        lastSnapshotSignature = signature;

        const keysReq = snapStore.getAllKeys();
        keysReq.onsuccess = () => {
          const keys = keysReq.result;
          if (keys.length > MAX_SNAPSHOTS) {
            const excess = keys.slice(0, keys.length - MAX_SNAPSHOTS);
            for (const key of excess) {
              snapStore.delete(key);
            }
          }
        };
      }

      tx.oncomplete = () => {
        closeDb(db);
        resolve();
      };
      tx.onerror = () => {
        closeDb(db);
        resolve();
      };
      tx.onabort = () => {
        closeDb(db);
        resolve();
      };
    } catch {
      closeDb(db);
      resolve();
    }
  });
}

export async function listBackupSnapshots(): Promise<BackupSnapshot[]> {
  const db = await openBackupDb();
  if (!db) return [];

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SNAPSHOTS_STORE, "readonly");
      const req = tx.objectStore(SNAPSHOTS_STORE).getAll();
      req.onsuccess = () => {
        closeDb(db);
        resolve((req.result as BackupSnapshot[]) ?? []);
      };
      req.onerror = () => {
        closeDb(db);
        resolve([]);
      };
    } catch {
      closeDb(db);
      resolve([]);
    }
  });
}

/** @internal Test helper to reset module-level throttle state. */
export function _resetStorageStateForTests(): void {
  lastSnapshotAt = 0;
  lastSnapshotSignature = "";
  persistRequested = false;
}
