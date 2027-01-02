import type { CommitPlacement } from "../lib/settings";
import { Dialog } from "./Dialog";
import { KeyGlyph, type KeyToken } from "./KeyGlyph";

interface ShortcutsDialogProps {
  open: boolean;
  modifierToken: KeyToken;
  commitPlacement: CommitPlacement;
  onClose: () => void;
}

function KeyCap({ token }: { token: KeyToken }) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded border border-gray-200 bg-white text-gray-700 shadow-2xs leading-none">
      <KeyGlyph token={token} />
    </kbd>
  );
}

export function ShortcutsDialog({
  open,
  modifierToken,
  commitPlacement,
  onClose,
}: ShortcutsDialogProps) {
  const isInsert = commitPlacement === "insert";
  const rows: ReadonlyArray<{
    label: string;
    description: string;
    keys: ReadonlyArray<KeyToken>;
  }> = [
    {
      label: "Insert note",
      description: isInsert
        ? "Insert scratchpad at the top of the right column"
        : "Insert scratchpad at the bottom of the right column",
      keys: [modifierToken, "enter"],
    },
    {
      label: "Expand / collapse",
      description: "Toggle single-column focus view",
      keys: [modifierToken, "backslash"],
    },
    {
      label: "Pop out left column",
      description: "Open scratchpad in a separate floating window",
      keys: [modifierToken, "shift", "backslash"],
    },
    {
      label: "Focus right column",
      description: "Move cursor to the right column",
      keys: ["tab"],
    },
    {
      label: "Focus left column",
      description: "Move cursor to the left column",
      keys: ["shift", "tab"],
    },
    {
      label: "Settings",
      description: "Open or close settings",
      keys: [modifierToken, "shift", "comma"],
    },
    {
      label: "Keyboard shortcuts",
      description: "Open or close this dialog",
      keys: [modifierToken, "slash"],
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
              {row.keys.map((token) => (
                <KeyCap key={token} token={token} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </Dialog>
  );
}
