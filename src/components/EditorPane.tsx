import {
  type CSSProperties,
  type RefObject,
  useLayoutEffect,
  useRef,
} from "react";
import { sanitizeHtml } from "../lib/sanitize";

interface EditorPaneProps {
  id: string;
  ariaLabel: string;
  html: string;
  onChange: (nextHtml: string) => void;
  className?: string;
  style?: CSSProperties;
  paneRef?: RefObject<HTMLDivElement | null>;
}

/**
 * Controlled contentEditable surface compatible with React 19.
 * Only writes to el.innerHTML on external changes so typing never jumps the caret.
 */
export function EditorPane({
  id,
  ariaLabel,
  html,
  onChange,
  className,
  style,
  paneRef,
}: EditorPaneProps) {
  const internalRef = useRef<HTMLDivElement | null>(null);
  const elRef = paneRef ?? internalRef;
  const isComposingRef = useRef(false);
  const lastEmittedRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    const el = elRef.current;
    if (!el || isComposingRef.current) return;

    // Skip DOM mutation when React is simply echoing back the user's own input.
    if (lastEmittedRef.current === html && el.innerHTML === html) {
      return;
    }

    const safeHtml = sanitizeHtml(html);
    if (el.innerHTML !== safeHtml) {
      el.innerHTML = safeHtml;
    }
    lastEmittedRef.current = safeHtml;
  }, [html, elRef]);

  const emitChange = (el: HTMLDivElement) => {
    const raw = el.innerHTML;
    const safe = sanitizeHtml(raw);
    if (safe !== raw) {
      el.innerHTML = safe;
    }
    lastEmittedRef.current = safe;
    onChange(safe);
  };

  return (
    // biome-ignore lint/a11y/useSemanticElements: contentEditable preserves existing rich HTML notes
    <div
      ref={elRef}
      id={id}
      role="textbox"
      aria-multiline="true"
      aria-label={ariaLabel}
      contentEditable
      suppressContentEditableWarning
      spellCheck
      tabIndex={0}
      className={className}
      style={style}
      onInput={(event) => {
        if (isComposingRef.current) return;
        emitChange(event.currentTarget);
      }}
      onCompositionStart={() => {
        isComposingRef.current = true;
      }}
      onCompositionEnd={(event) => {
        isComposingRef.current = false;
        emitChange(event.currentTarget);
      }}
    />
  );
}
