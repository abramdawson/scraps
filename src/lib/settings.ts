export const SETTINGS_KEY = "scraps:settings";

export type CommitPlacement = "insert" | "append";

export interface ScrapsSettings {
  commitPlacement: CommitPlacement;
}

export const DEFAULT_SETTINGS: ScrapsSettings = {
  commitPlacement: "insert",
};

function isCommitPlacement(value: unknown): value is CommitPlacement {
  return value === "insert" || value === "append";
}

export function readSettings(): ScrapsSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<ScrapsSettings> | null;
    if (!parsed || typeof parsed !== "object") {
      return { ...DEFAULT_SETTINGS };
    }
    return {
      commitPlacement: isCommitPlacement(parsed.commitPlacement)
        ? parsed.commitPlacement
        : DEFAULT_SETTINGS.commitPlacement,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function writeSettings(settings: ScrapsSettings): boolean {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function subscribeToExternalSettings(
  onSync: (settings: ScrapsSettings) => void,
): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === SETTINGS_KEY || event.key === null) {
      onSync(readSettings());
    }
  };

  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener("storage", handleStorage);
  };
}
