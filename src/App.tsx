import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./App.css";
import { Button, Shortcut } from "./components/Atoms";
import { EditorPane } from "./components/EditorPane";
import { type KeyToken, PopoutIcon } from "./components/KeyGlyph";
import { SettingsDialog } from "./components/SettingsDialog";
import { ShortcutsDialog } from "./components/ShortcutsDialog";
import { isMacPlatform } from "./lib/platform";
import { isPopoutUrl, openScratchpadPopout } from "./lib/popout";
import { isBlankHtml } from "./lib/sanitize";
import {
  getFontFamily,
  getFontSize,
  readSettings,
  type ScrapsSettings,
  subscribeToExternalSettings,
  writeSettings,
} from "./lib/settings";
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

type ActiveDialog = "settings" | "shortcuts" | null;

export default function App() {
  const [initial] = useState(() => readInitialColumns());
  const [isMac] = useState(() => isMacPlatform());
  const [isPopout] = useState(() => isPopoutUrl());
  const modifierToken: KeyToken = isMac ? "cmd" : "ctrl";

  const [columns, setColumns] = useState<ColumnsState>(() => ({
    colOne: initial.colOne,
    colTwo: initial.colTwo,
  }));
  const [settings, setSettings] = useState<ScrapsSettings>(() =>
    readSettings(),
  );
  const [fullScreen, setFullScreen] = useState(false);
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null);
  const [storageWarning, setStorageWarning] = useState(false);
  const [pipWindow, setPipWindow] = useState<Window | null>(null);
  const [pipMount, setPipMount] = useState<HTMLDivElement | null>(null);

  const columnsRef = useRef<ColumnsState>(columns);
  const settingsRef = useRef<ScrapsSettings>(settings);
  const activeDialogRef = useRef<ActiveDialog>(activeDialog);
  const storageWarningRef = useRef(false);
  const hasUserEditedRef = useRef(false);
  const colOneRef = useRef<HTMLDivElement | null>(null);
  const colTwoRef = useRef<HTMLDivElement | null>(null);
  const pipColOneRef = useRef<HTMLDivElement | null>(null);

  activeDialogRef.current = activeDialog;

  const updateStorageWarning = useCallback((hasError: boolean) => {
    storageWarningRef.current = hasError;
    setStorageWarning(hasError);
  }, []);

  const focusColOne = useCallback(() => {
    colOneRef.current?.focus();
  }, []);

  const closeDialog = useCallback(() => {
    setActiveDialog(null);
    focusColOne();
  }, [focusColOne]);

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

  // Keep notes and settings in sync across open tabs.
  useEffect(() => {
    const unsubscribeColumns = subscribeToExternalStorage((synced) => {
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

    const unsubscribeSettings = subscribeToExternalSettings((synced) => {
      settingsRef.current = synced;
      setSettings(synced);
    });

    return () => {
      unsubscribeColumns();
      unsubscribeSettings();
    };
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

  const handleSettingsChange = useCallback(
    (next: ScrapsSettings) => {
      settingsRef.current = next;
      setSettings(next);
      const ok = writeSettings(next);
      if (!ok) {
        updateStorageWarning(true);
      }
    },
    [updateStorageWarning],
  );

  const commitCol = useCallback(
    (targetFocus: "main" | "pip" = "main") => {
      hasUserEditedRef.current = true;
      const current = columnsRef.current;
      const { commitPlacement, includeHorizontalBreak } = settingsRef.current;
      const colOneInput = isBlankHtml(current.colOne) ? "" : current.colOne;
      const colTwoInput = isBlankHtml(current.colTwo) ? "" : current.colTwo;
      const combined =
        commitPlacement === "insert"
          ? combineForInsert(colOneInput, colTwoInput, includeHorizontalBreak)
          : combineForAppend(colOneInput, colTwoInput, includeHorizontalBreak);
      const next: ColumnsState = { colOne: "", colTwo: combined };

      columnsRef.current = next;
      setColumns(next);
      const result = writeColumns(next);
      updateStorageWarning(!result.ok);
      void backupToIndexedDb(next, {
        snapshot: true,
        reason: commitPlacement,
      });

      if (colTwoRef.current) {
        if (commitPlacement === "insert") {
          colTwoRef.current.scrollTo?.(0, 0);
        } else {
          colTwoRef.current.scrollTo?.(
            0,
            colTwoRef.current.scrollHeight + 1000,
          );
        }
      }
      if (targetFocus === "pip") {
        pipColOneRef.current?.focus();
      } else {
        focusColOne();
      }
    },
    [focusColOne, updateStorageWarning],
  );

  const toggleFullScreen = useCallback(() => {
    setFullScreen((prev) => !prev);
    focusColOne();
  }, [focusColOne]);

  const toggleShortcutsDialog = useCallback(() => {
    setActiveDialog((prev) => {
      if (prev === "shortcuts") {
        focusColOne();
        return null;
      }
      return "shortcuts";
    });
  }, [focusColOne]);

  const toggleSettingsDialog = useCallback(() => {
    setActiveDialog((prev) => {
      if (prev === "settings") {
        focusColOne();
        return null;
      }
      return "settings";
    });
  }, [focusColOne]);

  const handlePopout = useCallback(() => {
    if (isPopout) return;

    void openScratchpadPopout({
      alwaysOnTop: settingsRef.current.popoutAlwaysOnTop,
    }).then((result) => {
      if (result.kind !== "pip") return;

      const win = result.window;
      let mount = win.document.getElementById(
        "scraps-pip-root",
      ) as HTMLDivElement | null;
      if (!mount) {
        win.document.body.className = "m-0 bg-white";
        mount = win.document.createElement("div");
        mount.id = "scraps-pip-root";
        win.document.body.appendChild(mount);
      }

      setPipWindow(win);
      setPipMount(mount);
    });
  }, [isPopout]);

  // Wire lifecycle and keyboard shortcuts inside an active Document PiP window.
  useEffect(() => {
    if (!pipWindow) return;

    pipColOneRef.current?.focus();

    const handlePageHide = () => {
      setPipWindow(null);
      setPipMount(null);
      focusColOne();
    };

    const handlePipKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) {
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        commitCol("pip");
      }
    };

    pipWindow.addEventListener("pagehide", handlePageHide);
    pipWindow.document.addEventListener("keydown", handlePipKeyDown);

    return () => {
      pipWindow.removeEventListener("pagehide", handlePageHide);
      pipWindow.document.removeEventListener("keydown", handlePipKeyDown);
    };
  }, [commitCol, focusColOne, pipWindow]);

  // Reliable keyboard shortcuts accepting both Cmd (metaKey) and Ctrl (ctrlKey).
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) {
        return;
      }

      if (
        event.shiftKey &&
        (event.code === "Comma" || event.key === "<" || event.key === ",")
      ) {
        event.preventDefault();
        toggleSettingsDialog();
        return;
      }

      if (
        event.shiftKey &&
        !isPopout &&
        activeDialogRef.current === null &&
        (event.code === "Backslash" || event.key === "|" || event.key === "\\")
      ) {
        event.preventDefault();
        handlePopout();
        return;
      }

      if (event.shiftKey) return;

      if (event.key === "/") {
        event.preventDefault();
        toggleShortcutsDialog();
        return;
      }

      if (activeDialogRef.current !== null) return;

      switch (event.key) {
        case "Enter":
          event.preventDefault();
          commitCol();
          break;
        case "\\":
          if (!isPopout) {
            event.preventDefault();
            toggleFullScreen();
          }
          break;
        default:
          break;
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    commitCol,
    handlePopout,
    isPopout,
    toggleFullScreen,
    toggleSettingsDialog,
    toggleShortcutsDialog,
  ]);

  const colOneEmpty = isBlankHtml(columns.colOne);
  const singlePane = isPopout || fullScreen;
  const editorStyle = {
    fontFamily: getFontFamily(settings.font),
    fontSize: getFontSize(settings.fontSize),
  };

  return (
    <div className="flex flex-col h-dvh print:h-auto print:overflow-visible">
      <div className="order-2 sm:order-1 shrink-0 w-full flex bg-gray-900 shadow-inner h-8 print:hidden">
        <div className="flex flex-1 justify-start h-full">
          <Button hidden={colOneEmpty} onClick={() => commitCol()}>
            Insert <Shortcut keys={[modifierToken, "enter"]} />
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
          <Button onClick={toggleShortcutsDialog}>
            Shortcuts <Shortcut keys={[modifierToken, "slash"]} />
          </Button>
          <Button onClick={toggleSettingsDialog}>
            Settings <Shortcut keys={[modifierToken, "shift", "comma"]} />
          </Button>
          {!isPopout && (
            <Button onClick={toggleFullScreen}>
              {fullScreen ? "Expand" : "Collapse"}{" "}
              <Shortcut keys={[modifierToken, "backslash"]} />
            </Button>
          )}
        </div>
      </div>

      <div
        className={`order-1 sm:order-2 flex-1 min-h-0 grid ${
          singlePane ? "grid-cols-1" : "grid-cols-2"
        } bg-[rgba(226,232,240,0.25)] print:h-auto print:overflow-visible`}
      >
        <div className="min-h-0 h-full relative text-black print:h-auto print:overflow-visible">
          <EditorPane
            id="colOne"
            ariaLabel="Scratchpad"
            paneRef={colOneRef}
            html={columns.colOne}
            onChange={handleColOneChange}
            style={editorStyle}
            className="h-full overflow-y-auto bg-transparent focus:bg-white leading-normal outline-none px-4 pt-4 pb-14 print:h-auto print:overflow-visible"
          />
          {!isPopout && (
            <button
              type="button"
              onClick={handlePopout}
              className="absolute bottom-3 right-3 z-10 inline-flex items-center rounded-md border border-gray-200 bg-white/90 px-2.5 py-1 text-xs font-medium text-gray-600 shadow-2xs hover:bg-gray-100 hover:text-gray-900 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 print:hidden"
            >
              <PopoutIcon className="h-3 w-3 mr-1.5" />
              <span>Pop out</span>
              <Shortcut
                variant="light"
                keys={[modifierToken, "shift", "backslash"]}
              />
            </button>
          )}
        </div>
        {!isPopout && (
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
              style={editorStyle}
              className="h-full overflow-y-auto bg-transparent focus:bg-white leading-normal outline-none px-4 pt-4 pb-12 print:h-auto print:overflow-visible"
            />
          </div>
        )}
      </div>

      <SettingsDialog
        open={activeDialog === "settings"}
        settings={settings}
        onChange={handleSettingsChange}
        onClose={closeDialog}
      />

      <ShortcutsDialog
        open={activeDialog === "shortcuts"}
        modifierToken={modifierToken}
        commitPlacement={settings.commitPlacement}
        onClose={closeDialog}
      />

      {pipMount &&
        createPortal(
          <div className="flex flex-col h-dvh bg-white text-black">
            <div className="shrink-0 w-full flex items-center justify-between bg-gray-900 shadow-inner h-8">
              <div className="flex items-center h-full">
                <Button hidden={colOneEmpty} onClick={() => commitCol("pip")}>
                  Insert <Shortcut keys={[modifierToken, "enter"]} />
                </Button>
              </div>
              <div className="flex items-center h-full">
                <Button onClick={() => pipWindow?.close()}>
                  Return to tab
                </Button>
              </div>
            </div>
            <div className="flex-1 min-h-0">
              <EditorPane
                id="pipColOne"
                ariaLabel="Popped out scratchpad"
                paneRef={pipColOneRef}
                html={columns.colOne}
                onChange={handleColOneChange}
                style={editorStyle}
                className="h-full overflow-y-auto bg-white leading-normal outline-none px-4 pt-4 pb-12"
              />
            </div>
          </div>,
          pipMount,
        )}
    </div>
  );
}
