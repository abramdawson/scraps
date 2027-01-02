import type { ButtonHTMLAttributes, ReactNode } from "react";
import { KeyGlyph, type KeyToken } from "./KeyGlyph";

interface ShortcutProps {
  keys: ReadonlyArray<KeyToken>;
  variant?: "dark" | "light";
}

export function Shortcut({ keys, variant = "dark" }: ShortcutProps) {
  const tone =
    variant === "dark"
      ? "border-gray-700 bg-gray-800 text-white"
      : "border-gray-200 bg-gray-50 text-gray-600";

  return (
    <span
      className={`hidden sm:inline-flex items-center gap-1 ml-1.5 h-[18px] px-1.5 border rounded-sm leading-none ${tone}`}
    >
      {keys.map((token) => (
        <KeyGlyph key={token} token={token} />
      ))}
    </span>
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  hidden?: boolean;
  children: ReactNode;
}

export function Button({
  hidden,
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      hidden={hidden}
      {...props}
      className={`${
        hidden ? "hidden" : "inline-flex items-center"
      } h-full whitespace-nowrap text-xs leading-normal px-2 py-1 text-white cursor-pointer focus:outline-none hover:bg-gray-700 hover:text-gray-100 ${className}`.trim()}
    >
      {children}
    </button>
  );
}
