import sanitizeHtml from "sanitize-html";
import { knownFont } from "./fonts";

// The editor's HTML comes from the browser, so it is rebuilt from an allowlist before it is
// stored or printed: only simple formatting tags, and only these CSS properties and values.
export const MAX_MESSAGE_HTML = 20_000;

const ALLOWED_VALUES: Record<string, RegExp> = {
  "font-size": /^(x-small|small|smaller|medium|larger|large|x-large)$/,
  "text-align": /^(left|center|right|justify)$/,
  "font-weight": /^(bold|normal|[1-9]00)$/,
  "font-style": /^(italic|normal)$/,
  "text-decoration": /^(underline|none)$/,
  "text-decoration-line": /^(underline|none)$/,
};

// Keeps only the allowed declarations of a style attribute, normalising font-family.
function cleanStyle(style: string | undefined, fonts: Set<string>, extraFont?: string): string {
  const out: string[] = [];
  const add = (font: string | null) => {
    if (!font) return;
    fonts.add(font);
    out.push(`font-family: '${font}'`);
  };
  add(knownFont(extraFont));
  for (const declaration of (style || "").split(";")) {
    const colon = declaration.indexOf(":");
    if (colon < 0) continue;
    const prop = declaration.slice(0, colon).trim().toLowerCase();
    const value = declaration.slice(colon + 1).trim().toLowerCase();
    if (prop === "font-family") {
      if (!extraFont) add(knownFont(declaration.slice(colon + 1)));
    } else if (ALLOWED_VALUES[prop]?.test(value)) {
      out.push(`${prop}: ${value}`);
    }
  }
  return out.join("; ");
}

export type CleanMessage = { html: string; fonts: string[] };

export function sanitizeMessageHtml(html: string): CleanMessage {
  const fonts = new Set<string>();
  const styled = (tagName: string) => (_: string, attribs: sanitizeHtml.Attributes): sanitizeHtml.Tag => {
    const style = cleanStyle(attribs.style, fonts, tagName === "font" ? attribs.face : undefined);
    const align = /^(left|center|right|justify)$/i.test(attribs.align || "")
      ? `text-align: ${attribs.align.toLowerCase()}`
      : "";
    const merged = [style, align].filter(Boolean).join("; ");
    const cleanAttribs: sanitizeHtml.Attributes = {};
    if (merged) cleanAttribs.style = merged;
    return { tagName: tagName === "font" ? "span" : tagName, attribs: cleanAttribs };
  };

  const clean = sanitizeHtml(html.slice(0, MAX_MESSAGE_HTML), {
    allowedTags: ["b", "strong", "i", "em", "u", "br", "div", "p", "span", "ul", "ol", "li"],
    // Only tags rebuilt by `styled` keep a style attribute, and only the cleaned one.
    allowedAttributes: Object.fromEntries(
      ["span", "div", "p", "li", "ul", "ol"].map((tag) => [tag, ["style"]])
    ),
    transformTags: {
      font: styled("font"),
      span: styled("span"),
      div: styled("div"),
      p: styled("p"),
      li: styled("li"),
      ul: styled("ul"),
      ol: styled("ol"),
    },
    // Everything else (scripts, links, images, iframes) is removed together with its content.
    disallowedTagsMode: "discard",
    nonTextTags: ["style", "script", "textarea", "option", "noscript", "title", "head"],
  });
  return { html: clean, fonts: [...fonts] };
}
