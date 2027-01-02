import { describe, expect, it } from "vitest";
import { isBlankHtml, sanitizeHtml } from "./sanitize";

describe("sanitizeHtml", () => {
  it("preserves ordinary contentEditable note formatting", () => {
    const input =
      'Hello <b>world</b><div>line 2<br><i>italic</i> <a href="https://example.com">link</a></div>';
    expect(sanitizeHtml(input)).toBe(input);
  });

  it("strips scripts, iframes, event handlers, and javascript URLs", () => {
    const dirty =
      '<div onclick="alert(1)">Note<script>alert(2)</script><iframe src="https://evil.test"></iframe><img src="x" onerror="alert(3)"><a href="javascript:alert(4)">bad</a></div>';
    const clean = sanitizeHtml(dirty);
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("<iframe");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("onerror");
    expect(clean).not.toContain("javascript:");
    expect(clean).toContain("Note");
    expect(clean).toContain("<a>bad</a>");
  });
});

describe("isBlankHtml", () => {
  it("treats empty strings, lone breaks, and empty divs as blank", () => {
    expect(isBlankHtml("")).toBe(true);
    expect(isBlankHtml("<br>")).toBe(true);
    expect(isBlankHtml("<br/>")).toBe(true);
    expect(isBlankHtml("<div><br></div>")).toBe(true);
    expect(isBlankHtml(" &nbsp; ")).toBe(true);
  });

  it("returns false when text is present", () => {
    expect(isBlankHtml("hello")).toBe(false);
    expect(isBlankHtml("<div>note</div>")).toBe(false);
  });
});
