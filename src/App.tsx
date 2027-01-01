import { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";
import { Button, Shortcut } from "./components/Atoms";
import { EditorPane } from "./components/EditorPane";
import { isMacPlatform } from "./lib/platform";
import { isBlankHtml } from "./lib/sanitize";
import {
  backupToIndexedDb,
  COL_ONE_KEY,
  COL_TWO_KEY,
  type ColumnsState,
  combineForAppend,
  combineForInsert,
  readIndexedDbBackup,
  readInitialColumns,
  requestPersistentStorage,
  subscribeToExternalStorage,
  writeColumn,
  writeColumns,
} from "./lib/storage";

function buildShortcutsHtml(isMac: boolean): string {
  const mod = isMac ? "cmd" : "control";
  return [
    "Shortcuts",
    `- Insert (add on top)........<b>${mod} enter</b>`,
    `- Append (add on bottom).....<b>${mod} '</b>`,
    `- Expand/collapse............<b>${mod} \\</b>`,
    "- Switch columns.............<b>tab, shift tab</b>",
  ].join("<br/>");
}

export default function App() {
  const [initial] = useState(() => readInitialColumns());
  const [isMac] = useState(() => isMacPlatform());
  const modifierLabel = isMac ? "⌘" : "ctrl";

  const [columns, setColumns] = useState<ColumnsState>(() => ({
    colOne: initial.colOne,
    colTwo: initial.colTwo,
  }));
  const [fullScreen, setFullScreen] = useState(false);
  const [storageWarning, setStorageWarning] = useState(false);

  const columnsRef = useRef<ColumnsState>(columns);
  const storageWarningRef = useRef(false);
  const hasUserEditedRef = useRef(false);
  const colOneRef = useRef<HTMLDivElement | null>(null);
  const colTwoRef = useRef<HTMLDivElement | null>(null);

  const updateStorageWarning = useCallback((hasError: boolean) => {
    storageWarningRef.current = hasError;
    setStorageWarning(hasError);
  }, []);

  const focusColOne = useCallback(() => {
    colOneRef.current?.focus();
  }, []);

  // Focus first pane on mount and request persistent storage.
  useEffect(() => {
    focusColOne();
    void requestPersistentStorage();

    if (initial.localStorageMissing) {
      let cancelled = false;
      void readIndexedDbBackup().then((backup) => {
        if (cancelled || hasUserEditedRef.current || !backup) return;
        columnsRef.current = backup;
        setColumns(backup);
        const result = writeColumns(backup);
        updateStorageWarning(!result.ok);
      });
      return () => {
        cancelled = true;
      };
    }

    if (initial.colOne !== "" || initial.colTwo !== "") {
      void backupToIndexedDb(
        { colOne: initial.colOne, colTwo: initial.colTwo },
        { reason: "hydration" },
      );
    }
    return undefined;
  }, [focusColOne, initial, updateStorageWarning]);

  // Keep open tabs in sync so stale tabs cannot overwrite newer edits.
  useEffect(() => {
    return subscribeToExternalStorage((synced) => {
      if (storageWarningRef.current) return;
      if (
        synced.colOne === columnsRef.current.colOne &&
        synced.colTwo === columnsRef.current.colTwo
      ) {
        return;
      }
      columnsRef.current = synced;
      setColumns(synced);
    });
  }, []);

  const handleColOneChange = useCallback(
    (nextHtml: string) => {
      hasUserEditedRef.current = true;
      const next: ColumnsState = { ...columnsRef.current, colOne: nextHtml };
      columnsRef.current = next;
      setColumns(next);
      const result = writeColumn(COL_ONE_KEY, nextHtml);
      updateStorageWarning(!result.ok);
      void backupToIndexedDb(next);
    },
    [updateStorageWarning],
  );

  const handleColTwoChange = useCallback(
    (nextHtml: string) => {
      hasUserEditedRef.current = true;
      const next: ColumnsState = { ...columnsRef.current, colTwo: nextHtml };
      columnsRef.current = next;
      setColumns(next);
      const result = writeColumn(COL_TWO_KEY, nextHtml);
      updateStorageWarning(!result.ok);
      void backupToIndexedDb(next);
    },
    [updateStorageWarning],
  );

  const displayShortcuts = useCallback(() => {
    const current = columnsRef.current;
    const prefix = isBlankHtml(current.colOne)
      ? ""
      : `${current.colOne}<br/><br/>`;
    const next: ColumnsState = {
      ...current,
      colOne: `${prefix}${buildShortcutsHtml(isMac)}`,
    };
    columnsRef.current = next;
    setColumns(next);
    focusColOne();
  }, [focusColOne, isMac]);

  const insertCol = useCallback(() => {
    hasUserEditedRef.current = true;
    const current = columnsRef.current;
    const colOneInput = isBlankHtml(current.colOne) ? "" : current.colOne;
    const colTwoInput = isBlankHtml(current.colTwo) ? "" : current.colTwo;
    const combined = combineForInsert(colOneInput, colTwoInput);
    const next: ColumnsState = { colOne: "", colTwo: combined };

    columnsRef.current = next;
    setColumns(next);
    const result = writeColumns(next);
    updateStorageWarning(!result.ok);
    void backupToIndexedDb(next, { snapshot: true, reason: "insert" });

    colTwoRef.current?.scrollTo?.(0, 0);
    focusColOne();
  }, [focusColOne, updateStorageWarning]);

  const appendCol = useCallback(() => {
    hasUserEditedRef.current = true;
    const current = columnsRef.current;
    const colOneInput = isBlankHtml(current.colOne) ? "" : current.colOne;
    const colTwoInput = isBlankHtml(current.colTwo) ? "" : current.colTwo;
    const combined = combineForAppend(colOneInput, colTwoInput);
    const next: ColumnsState = { colOne: "", colTwo: combined };

    columnsRef.current = next;
    setColumns(next);
    const result = writeColumns(next);
    updateStorageWarning(!result.ok);
    void backupToIndexedDb(next, { snapshot: true, reason: "append" });

    if (colTwoRef.current) {
      colTwoRef.current.scrollTo?.(0, colTwoRef.current.scrollHeight + 1000);
    }
    focusColOne();
  }, [focusColOne, updateStorageWarning]);

  const toggleFullScreen = useCallback(() => {
    setFullScreen((prev) => !prev);
    focusColOne();
  }, [focusColOne]);

  // Reliable keyboard shortcuts accepting both Cmd (metaKey) and Ctrl (ctrlKey).
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) {
        return;
      }

      switch (event.key) {
        case "Enter":
          event.preventDefault();
          insertCol();
          break;
        case "\\":
          event.preventDefault();
          toggleFullScreen();
          break;
        case "/":
          event.preventDefault();
          displayShortcuts();
          break;
        case "'":
          event.preventDefault();
          appendCol();
          break;
        default:
          break;
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [appendCol, displayShortcuts, insertCol, toggleFullScreen]);

  const colOneEmpty = isBlankHtml(columns.colOne);

  return (
    <div className="flex flex-col h-dvh print:h-auto print:overflow-visible">
      <div className="order-2 sm:order-1 shrink-0 w-full flex bg-gray-900 shadow-inner h-8 print:hidden">
        <div className="flex flex-1 justify-start h-full">
          <Button hidden={!colOneEmpty} onClick={displayShortcuts}>
            Shortcuts <Shortcut modifier={modifierLabel}>/</Shortcut>
          </Button>
          <Button hidden={colOneEmpty} onClick={insertCol}>
            Insert <Shortcut modifier={modifierLabel}>&#x21b2;</Shortcut>
          </Button>
          <Button hidden={colOneEmpty} onClick={appendCol}>
            Append <Shortcut modifier={modifierLabel}>&apos;</Shortcut>
          </Button>
        </div>

        {storageWarning && (
          <div
            role="status"
            className="flex items-center text-xs font-mono text-amber-300 px-2 truncate"
          >
            Storage unavailable — notes may not save
          </div>
        )}

        <div className="flex justify-end h-full">
          <Button onClick={toggleFullScreen}>
            {fullScreen ? "Expand" : "Collapse"}{" "}
            <Shortcut modifier={modifierLabel}>\</Shortcut>
          </Button>
        </div>
      </div>

      <div
        className={`order-1 sm:order-2 flex-1 min-h-0 grid ${
          fullScreen ? "grid-cols-1" : "grid-cols-2"
        } bg-[rgba(226,232,240,0.25)] print:h-auto print:overflow-visible`}
      >
        <div className="min-h-0 h-full text-black print:h-auto print:overflow-visible">
          <EditorPane
            id="colOne"
            ariaLabel="Scratchpad"
            paneRef={colOneRef}
            html={columns.colOne}
            onChange={handleColOneChange}
            className="h-full overflow-y-auto bg-transparent focus:bg-white text-sm leading-normal font-mono outline-none px-4 pt-4 pb-12 print:h-auto print:overflow-visible"
          />
        </div>
        <div
          className={`min-h-0 h-full text-black border-l border-gray-400 print:h-auto print:overflow-visible ${
            fullScreen ? "hidden" : ""
          }`}
        >
          <EditorPane
            id="colTwo"
            ariaLabel="Notes"
            paneRef={colTwoRef}
            html={columns.colTwo}
            onChange={handleColTwoChange}
            className="h-full overflow-y-auto bg-transparent focus:bg-white text-sm leading-normal font-mono outline-none px-4 pt-4 pb-12 print:h-auto print:overflow-visible"
          />
        </div>
      </div>
    </div>
  );
}
