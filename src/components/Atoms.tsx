import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ShortcutProps {
  modifier: string;
  children: ReactNode;
}

export function Shortcut({ modifier, children }: ShortcutProps) {
  return (
    <span className="hidden sm:inline font-mono ml-1 px-1 border border-gray-700 bg-gray-800 text-white rounded-sm leading-[14px]">
      {modifier}
      <span className="pl-1">{children}</span>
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
