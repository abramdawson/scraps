export const SETTINGS_KEY = "scraps:settings";

export type CommitPlacement = "insert" | "append";
export type FontPreference =
  "monospace" | "sans" | "serif" | "cursive" | "comic";

export interface ScrapsSettings {
  commitPlacement: CommitPlacement;
  font: FontPreference;
}

export const DEFAULT_SETTINGS: ScrapsSettings = {
  commitPlacement: "insert",
  font: "monospace",
};

const FONT_FAMILIES: Record<FontPreference, string> = {
  monospace:
    'Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
  sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  serif: 'Georgia, "Iowan Old Style", "Times New Roman", Times, serif',
  cursive:
    '"Apple Chancery", "Snell Roundhand", "Segoe Script", "Brush Script MT", cursive',
  comic: '"Comic Sans MS", "Comic Sans", "Chalkboard SE", cursive',
};

export const FONT_OPTIONS: ReadonlyArray<{
  value: FontPreference;
  label: string;
}> = [
  { value: "monospace", label: "Monospace" },
  { value: "sans", label: "Sans-serif" },
  { value: "serif", label: "Serif" },
  { value: "cursive", label: "Cursive" },
  { value: "comic", label: "Comic Sans" },
];

const VALID_FONTS = new Set<string>(FONT_OPTIONS.map((opt) => opt.value));

function isCommitPlacement(value: unknown): value is CommitPlacement {
  return value === "insert" || value === "append";
}

function isFontPreference(value: unknown): value is FontPreference {
  return typeof value === "string" && VALID_FONTS.has(value);
}

export function getFontFamily(font: FontPreference): string {
  return FONT_FAMILIES[font];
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
      font: isFontPreference(parsed.font) ? parsed.font : DEFAULT_SETTINGS.font,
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
