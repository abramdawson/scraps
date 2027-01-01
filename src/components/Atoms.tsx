import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ShortcutProps {
  children: ReactNode;
}

export function Shortcut({ children }: ShortcutProps) {
  return (
    <span className="font-mono ml-1 px-1 border border-gray-700 bg-gray-800 text-white rounded-sm">
      ctrl<span className="pl-1">{children}</span>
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
      {...props}
      className={`text-xs px-2 py-1 text-white cursor-pointer focus:outline-none hover:bg-gray-700 hover:text-gray-100 ${
        hidden ? "hidden" : ""
      } ${className}`.trim()}
    >
      {children}
    </button>
  );
}
