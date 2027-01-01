import { useId } from "react";
import {
  type CommitPlacement,
  FONT_OPTIONS,
  type FontPreference,
  type ScrapsSettings,
} from "../lib/settings";
import { Dialog } from "./Dialog";

interface SettingsDialogProps {
  open: boolean;
  settings: ScrapsSettings;
  onChange: (next: ScrapsSettings) => void;
  onClose: () => void;
}

function SelectChevron() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-500"
    >
      <path
        d="M4.5 6.5L8 10l3.5-3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const SELECT_CLASS =
  "w-full sm:w-auto appearance-none rounded-md border border-gray-200 bg-white hover:bg-gray-50 pl-2.5 pr-7 py-1.5 text-xs font-medium text-gray-900 shadow-2xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400";

export function SettingsDialog({
  open,
  settings,
  onChange,
  onClose,
}: SettingsDialogProps) {
  const placementId = useId();
  const placementDescId = useId();
  const fontId = useId();
  const fontDescId = useId();

  return (
    <Dialog
      open={open}
      title="Settings"
      onClose={onClose}
      maxWidthClass="max-w-lg"
      footer="All settings are saved to this browser's local storage only."
    >
      <div className="divide-y divide-gray-100">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between py-3.5">
          <div className="min-w-0 sm:pr-4">
            <label
              htmlFor={placementId}
              className="block text-[13px] font-medium leading-5 text-gray-900"
            >
              Insert order
            </label>
            <p
              id={placementDescId}
              className="text-xs leading-4 text-gray-500 mt-0.5"
            >
              Where inserted notes are added in the right column
            </p>
          </div>

          <div className="relative shrink-0">
            <select
              id={placementId}
              aria-describedby={placementDescId}
              value={settings.commitPlacement}
              onChange={(event) => {
                onChange({
                  ...settings,
                  commitPlacement: event.target.value as CommitPlacement,
                });
              }}
              className={SELECT_CLASS}
            >
              <option value="insert">Insert (reverse chronological)</option>
              <option value="append">Append (chronological)</option>
            </select>
            <SelectChevron />
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between py-3.5">
          <div className="min-w-0 sm:pr-4">
            <label
              htmlFor={fontId}
              className="block text-[13px] font-medium leading-5 text-gray-900"
            >
              Font
            </label>
            <p
              id={fontDescId}
              className="text-xs leading-4 text-gray-500 mt-0.5"
            >
              Typeface used for notes
            </p>
          </div>

          <div className="relative shrink-0">
            <select
              id={fontId}
              aria-describedby={fontDescId}
              value={settings.font}
              onChange={(event) => {
                onChange({
                  ...settings,
                  font: event.target.value as FontPreference,
                });
              }}
              className={SELECT_CLASS}
            >
              {FONT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <SelectChevron />
          </div>
        </div>
      </div>
    </Dialog>
  );
}
