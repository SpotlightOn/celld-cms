/**
 * Minimal HTML sanitization for rendered page content.
 *
 * Content is admin-authored but still sanitized to reduce XSS risk: strips
 * dangerous tags/attributes and unsafe URL protocols while preserving editor
 * markup and custom block markers.
 */

const blockedTags = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "link",
  "meta",
  "base",
  "form",
  "input",
  "button",
  "textarea",
  "select",
  "option",
]);

const allowedDataImage = /^data:image\/(png|jpe?g|gif|webp|avif|bmp|svg\+xml);/i;
const safeUrl = /^(https?:|mailto:|tel:|\/|#|\.{0,2}\/)/i;

function isSafeUrl(value: string, attr: string): boolean {
  const v = value.trim();
  if (!v) return attr !== "href" && attr !== "src";
  if (/^javascript:/i.test(v) || /^vbscript:/i.test(v)) return false;
  if (/^data:/i.test(v)) return attr === "src" && allowedDataImage.test(v);
  return safeUrl.test(v) || !/^[a-z][a-z0-9+.-]*:/i.test(v);
}

function sanitizeAttributes(attrs: string): string {
  let out = "";
  const attrRe = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(attrs)) !== null) {
    const name = (m[1] || "").toLowerCase();
    const value = m[2] ?? m[3] ?? m[4] ?? "";
    if (!name) continue;
    if (name.startsWith("on")) continue;
    if (name === "srcdoc" || name === "style") continue;
    if ((name === "href" || name === "src" || name === "xlink:href") && !isSafeUrl(value, name)) continue;
    if (name === "srcset") {
      const parts = value
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean)
        .map((entry) => {
          const [url, ...rest] = entry.split(/\s+/);
          return url && isSafeUrl(url, "src") ? [url, ...rest].join(" ") : "";
        })
        .filter(Boolean);
      if (parts.length === 0) continue;
      out += ` ${name}="${parts.join(", ").replace(/"/g, "&quot;")}"`;
      continue;
    }
    if (m[2] !== undefined || m[3] !== undefined || m[4] !== undefined) {
      out += ` ${name}="${value.replace(/"/g, "&quot;")}"`;
    } else {
      out += ` ${name}`;
    }
  }
  return out;
}

/** Sanitizes an HTML string for safe rendering. */
export function sanitizeHtml(html: string): string {
  let out = "";
  let i = 0;
  const lower = html.toLowerCase();
  while (i < html.length) {
    const lt = lower.indexOf("<", i);
    if (lt === -1) {
      out += html.slice(i);
      break;
    }
    out += html.slice(i, lt);
    if (lower.startsWith("<!--", lt)) {
      const end = lower.indexOf("-->", lt + 4);
      out += end === -1 ? "" : html.slice(lt, end + 3);
      i = end === -1 ? html.length : end + 3;
      continue;
    }
    const gt = lower.indexOf(">", lt + 1);
    if (gt === -1) {
      out += html.slice(lt).replace(/</g, "&lt;");
      break;
    }
    const inside = html.slice(lt + 1, gt);
    if (inside.startsWith("?") || inside.startsWith("!")) {
      i = gt + 1;
      continue;
    }
    const isClose = inside.trimStart().startsWith("/");
    const nameMatch = inside.match(/^\s*\/?\s*([a-zA-Z0-9:-]+)/);
    const tag = nameMatch?.[1]?.toLowerCase() ?? "";
    if (!tag) {
      i = gt + 1;
      continue;
    }
    if (blockedTags.has(tag)) {
      if (!isClose) {
        const closeRe = new RegExp(`</\\s*${tag}\\s*>`, "i");
        const rest = lower.slice(gt + 1);
        const cm = closeRe.exec(rest);
        i = cm ? gt + 1 + cm.index + cm[0].length : gt + 1;
      } else {
        i = gt + 1;
      }
      continue;
    }
    if (isClose) {
      out += `</${tag}>`;
    } else {
      const selfClose = /\/\s*$/.test(inside);
      const attrsStart = inside.search(/\s/);
      const attrs = attrsStart === -1 ? "" : inside.slice(attrsStart).replace(/\/\s*$/, "");
      out += `<${tag}${sanitizeAttributes(attrs)}${selfClose ? " />" : ">"}`;
    }
    i = gt + 1;
  }
  return out;
}
