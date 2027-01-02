export type KeyToken =
  "cmd" | "ctrl" | "shift" | "enter" | "tab" | "slash" | "backslash" | "comma";

interface KeyGlyphProps {
  token: KeyToken;
  className?: string;
}

/**
 * Hand-crafted inline SVG icons for keyboard modifier and action keys so they
 * stay razor-sharp at small sizes without external icon packages or blurry
 * system unicode fallbacks.
 */
export function KeyGlyph({
  token,
  className = "h-[11px] w-[11px]",
}: KeyGlyphProps) {
  switch (token) {
    case "cmd":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          className={`inline-block shrink-0 ${className}`}
        >
          <path
            d="M5.5 5.5V4a1.5 1.5 0 1 0-1.5 1.5h1.5Zm0 0h5m-5 0v5m5-5V4a1.5 1.5 0 1 1 1.5 1.5h-1.5Zm0 0v5m0 0V12a1.5 1.5 0 1 0 1.5-1.5h-1.5Zm0 0h-5m0 0V12A1.5 1.5 0 1 1 4 10.5h1.5Z"
            stroke="currentColor"
            strokeWidth="1.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "shift":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          className={`inline-block shrink-0 ${className}`}
        >
          <path
            d="M8 2.5 2.75 8.25h3v4.75h4.5V8.25h3L8 2.5Z"
            stroke="currentColor"
            strokeWidth="1.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "enter":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          className={`inline-block shrink-0 ${className}`}
        >
          <path
            d="M12.5 3.5v4a2 2 0 0 1-2 2H3.75M6.5 6.75 3.5 9.5l3 2.75"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "tab":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          className={`inline-block shrink-0 ${className}`}
        >
          <path
            d="M2.5 8h8M7.75 5 10.75 8l-3 3M13 3.75v8.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "slash":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 12 16"
          fill="none"
          className={`inline-block shrink-0 h-[11px] w-[8px]`}
        >
          <path
            d="M8.5 2.5 3.5 13.5"
            stroke="currentColor"
            strokeWidth="1.55"
            strokeLinecap="round"
          />
        </svg>
      );
    case "backslash":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 12 16"
          fill="none"
          className={`inline-block shrink-0 h-[11px] w-[8px]`}
        >
          <path
            d="M3.5 2.5 8.5 13.5"
            stroke="currentColor"
            strokeWidth="1.55"
            strokeLinecap="round"
          />
        </svg>
      );
    case "comma":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 10 16"
          fill="none"
          className={`inline-block shrink-0 h-[11px] w-[7px]`}
        >
          <path
            d="M5.5 9.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm0 .25c0 1.4-.6 2.5-1.75 3.25"
            stroke="currentColor"
            strokeWidth="1.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "ctrl":
      return (
        <span className="font-mono text-[10px] leading-none tracking-tight">
          ctrl
        </span>
      );
  }
}

export function PopoutIcon({ className = "h-3 w-3" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className={`inline-block shrink-0 ${className}`}
    >
      <path
        d="M9.5 2.5h4v4M13.5 2.5 7.5 8.5M7 3.5H4a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 4 13.5h7a1.5 1.5 0 0 0 1.5-1.5V9"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
