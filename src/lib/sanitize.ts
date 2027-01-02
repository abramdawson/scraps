const BLOCKED_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "IFRAME",
  "OBJECT",
  "EMBED",
  "APPLET",
  "META",
  "LINK",
  "BASE",
  "FORM",
  "NOSCRIPT",
  "TEMPLATE",
]);

const URL_ATTRS = new Set([
  "href",
  "src",
  "xlink:href",
  "action",
  "formaction",
]);

function isSafeUrl(value: string): boolean {
  const normalized = Array.from(value)
    .filter((ch) => ch.charCodeAt(0) > 0x20)
    .join("")
    .toLowerCase();
  if (
    normalized.startsWith("http://") ||
    normalized.startsWith("https://") ||
    normalized.startsWith("mailto:") ||
    normalized.startsWith("#") ||
    normalized.startsWith("/")
  ) {
    return true;
  }
  if (normalized.startsWith("data:image/")) {
    return !normalized.startsWith("data:image/svg");
  }
  // Allow relative paths without a scheme.
  return !normalized.includes(":");
}

/**
 * Strips executable elements and inline event handlers from contentEditable HTML
 * while preserving ordinary rich-text formatting (div, br, b, i, a, ul, etc.).
 */
export function sanitizeHtml(html: string): string {
  if (!html) return "";
  if (typeof document === "undefined") return html;

  const template = document.createElement("template");
  template.innerHTML = html;

  const walk = (root: DocumentFragment | Element): void => {
    for (const child of Array.from(root.children)) {
      if (BLOCKED_TAGS.has(child.tagName.toUpperCase())) {
        child.remove();
        continue;
      }

      for (const attr of Array.from(child.attributes)) {
        const name = attr.name.toLowerCase();
        if (name.startsWith("on") || name === "srcdoc") {
          child.removeAttribute(attr.name);
        } else if (URL_ATTRS.has(name) && !isSafeUrl(attr.value)) {
          child.removeAttribute(attr.name);
        }
      }

      walk(child);
    }
  };

  walk(template.content);
  return template.innerHTML;
}

/**
 * Returns true when contentEditable HTML is visually empty (browsers often leave
 * a trailing <br> after deleting all text).
 */
export function isBlankHtml(html: string): boolean {
  if (!html) return true;
  const stripped = html
    .replace(/<br\s*\/?>/gi, "")
    .replace(/<div>\s*<\/div>/gi, "")
    .replace(/&nbsp;/gi, " ")
    .trim();
  return stripped === "";
}
