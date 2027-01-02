export type PopoutResult =
  { kind: "pip"; window: Window } | { kind: "popup"; window: Window | null };

export function isPopoutUrl(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("popout") === "1";
}

export function isDocumentPipSupported(): boolean {
  if (typeof window === "undefined") return false;
  const pip = window.documentPictureInPicture;
  return Boolean(pip && typeof pip.requestWindow === "function");
}

function copyStylesToDocument(targetDoc: Document): void {
  targetDoc.head.innerHTML = "";

  const metaCharset = targetDoc.createElement("meta");
  metaCharset.setAttribute("charset", "utf-8");
  targetDoc.head.appendChild(metaCharset);

  for (const node of Array.from(
    document.querySelectorAll('link[rel="stylesheet"], style'),
  )) {
    if (node.tagName === "LINK") {
      const link = node as HTMLLinkElement;
      const clone = targetDoc.createElement("link");
      clone.rel = "stylesheet";
      clone.href = link.href;
      targetDoc.head.appendChild(clone);
    } else {
      const clone = targetDoc.createElement("style");
      clone.textContent = node.textContent;
      targetDoc.head.appendChild(clone);
    }
  }
}

function openStandardPopup(): PopoutResult {
  const url = new URL(window.location.href);
  url.searchParams.set("popout", "1");
  const popup = window.open(
    url.toString(),
    "scraps-popout",
    "popup=yes,width=460,height=600",
  );
  popup?.focus();
  return { kind: "popup", window: popup };
}

/**
 * Opens Column 1 in an always-on-top Document Picture-in-Picture window when
 * enabled and supported (Chrome/Arc/Edge), falling back to a chrome-less popup
 * window on Safari/Firefox or when always-on-top is disabled.
 */
export async function openScratchpadPopout(options: {
  alwaysOnTop: boolean;
}): Promise<PopoutResult> {
  if (options.alwaysOnTop && isDocumentPipSupported()) {
    const pip = window.documentPictureInPicture;
    if (pip) {
      if (pip.window && !pip.window.closed) {
        pip.window.focus();
        return { kind: "pip", window: pip.window };
      }

      try {
        const pipWindow = await pip.requestWindow({
          width: 460,
          height: 600,
        });
        pipWindow.document.title = "Scraps";
        copyStylesToDocument(pipWindow.document);
        return { kind: "pip", window: pipWindow };
      } catch {
        // Fall through to standard popup window if Document PiP is unavailable or blocked.
      }
    }
  }

  return openStandardPopup();
}
