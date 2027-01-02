export const SETTINGS_KEY = "scraps:settings";

export type CommitPlacement = "insert" | "append";
export type FontPreference =
  "monospace" | "sans" | "serif" | "cursive" | "comic";
export type FontSizePreference = "xs" | "sm" | "base" | "lg" | "xl";

export interface ScrapsSettings {
  commitPlacement: CommitPlacement;
  includeHorizontalBreak: boolean;
  font: FontPreference;
  fontSize: FontSizePreference;
  popoutAlwaysOnTop: boolean;
}

export const DEFAULT_SETTINGS: ScrapsSettings = {
  commitPlacement: "insert",
  includeHorizontalBreak: true,
  font: "monospace",
  fontSize: "sm",
  popoutAlwaysOnTop: true,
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

const FONT_SIZES: Record<FontSizePreference, string> = {
  xs: "12px",
  sm: "14px",
  base: "16px",
  lg: "18px",
  xl: "20px",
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

export const FONT_SIZE_OPTIONS: ReadonlyArray<{
  value: FontSizePreference;
  label: string;
}> = [
  { value: "xs", label: "Small (12px)" },
  { value: "sm", label: "Default (14px)" },
  { value: "base", label: "Medium (16px)" },
  { value: "lg", label: "Large (18px)" },
  { value: "xl", label: "Extra large (20px)" },
];

const VALID_FONTS = new Set<string>(FONT_OPTIONS.map((opt) => opt.value));
const VALID_FONT_SIZES = new Set<string>(
  FONT_SIZE_OPTIONS.map((opt) => opt.value),
);

function isCommitPlacement(value: unknown): value is CommitPlacement {
  return value === "insert" || value === "append";
}

function isFontPreference(value: unknown): value is FontPreference {
  return typeof value === "string" && VALID_FONTS.has(value);
}

function isFontSizePreference(value: unknown): value is FontSizePreference {
  return typeof value === "string" && VALID_FONT_SIZES.has(value);
}

export function getFontFamily(font: FontPreference): string {
  return FONT_FAMILIES[font];
}

export function getFontSize(size: FontSizePreference): string {
  return FONT_SIZES[size];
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
      includeHorizontalBreak:
        typeof parsed.includeHorizontalBreak === "boolean"
          ? parsed.includeHorizontalBreak
          : DEFAULT_SETTINGS.includeHorizontalBreak,
      font: isFontPreference(parsed.font) ? parsed.font : DEFAULT_SETTINGS.font,
      fontSize: isFontSizePreference(parsed.fontSize)
        ? parsed.fontSize
        : DEFAULT_SETTINGS.fontSize,
      popoutAlwaysOnTop:
        typeof parsed.popoutAlwaysOnTop === "boolean"
          ? parsed.popoutAlwaysOnTop
          : DEFAULT_SETTINGS.popoutAlwaysOnTop,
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
