import type { CommitPlacement } from "../lib/settings";
import { Dialog } from "./Dialog";

interface ShortcutsDialogProps {
  open: boolean;
  modifierLabel: string;
  commitPlacement: CommitPlacement;
  onClose: () => void;
}

function KeyCap({ children }: { children: string }) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded border border-gray-200 bg-white font-mono text-[11px] font-medium text-gray-700 shadow-2xs">
      {children}
    </kbd>
  );
}

export function ShortcutsDialog({
  open,
  modifierLabel,
  commitPlacement,
  onClose,
}: ShortcutsDialogProps) {
  const isInsert = commitPlacement === "insert";
  const rows = [
    {
      label: "Insert note",
      description: isInsert
        ? "Insert scratchpad at the top of the right column"
        : "Insert scratchpad at the bottom of the right column",
      keys: [modifierLabel, "↵"],
    },
    {
      label: "Expand / collapse",
      description: "Toggle single-column focus view",
      keys: [modifierLabel, "\\"],
    },
    {
      label: "Focus right column",
      description: "Move cursor to the right column",
      keys: ["Tab"],
    },
    {
      label: "Focus left column",
      description: "Move cursor to the left column",
      keys: ["⇧", "Tab"],
    },
    {
      label: "Settings",
      description: "Open or close settings",
      keys: [modifierLabel, "⇧", ","],
    },
    {
      label: "Keyboard shortcuts",
      description: "Open or close this dialog",
      keys: [modifierLabel, "/"],
    },
  ];

  return (
    <Dialog
      open={open}
      title="Keyboard shortcuts"
      onClose={onClose}
      maxWidthClass="max-w-md"
    >
      <div className="divide-y divide-gray-100">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-4 py-3"
          >
            <div className="min-w-0">
              <div className="text-[13px] font-medium leading-5 text-gray-900">
                {row.label}
              </div>
              <div className="text-xs leading-4 text-gray-500 mt-0.5">
                {row.description}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {row.keys.map((key) => (
                <KeyCap key={key}>{key}</KeyCap>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Dialog>
  );
}
