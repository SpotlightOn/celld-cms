/**
 * Responsive image presets for Cloudflare Image Transformations.
 *
 * Presets define the widths emitted in `srcset` and the `sizes` hint. URLs are
 * rewritten to `/cdn-cgi/image/<options>/<source>` so Cloudflare can resize and
 * optimize on-the-fly (Free plan: 5,000 unique transformations/month).
 */

import type { AppEnv } from "../types";

export interface ImagePreset {
  /** Candidate widths for `srcset`. */
  widths: readonly number[];
  /** The `sizes` attribute for the rendered image. */
  sizes: string;
  /** Output quality (1-100). */
  quality: number;
}

/** Default preset for content images. */
export const contentImagePreset: ImagePreset = {
  widths: [320, 640, 960, 1280, 1600],
  sizes: "(max-width: 56rem) 100vw, 56rem",
  quality: 80,
};

/** Returns true when Cloudflare image transformations are enabled. */
export function useResponsiveImages(env: AppEnv["Bindings"]): boolean {
  const flag = env.IMAGE_TRANSFORMATIONS as string | undefined;
  return flag === "1" || flag === "true";
}

/** Returns true when the URL points to a media library file served by this app. */
function isMediaFileUrl(src: string): boolean {
  if (!src.startsWith("/media/file/")) return false;
  return true;
}

/**
 * Builds a Cloudflare image transformation URL for a same-origin source path.
 * `onerror=redirect` falls back to the original image when transformation fails.
 */
export function transformImageUrl(src: string, width: number, quality = contentImagePreset.quality): string {
  const options = `width=${width},quality=${quality},format=auto,fit=scale-down,onerror=redirect`;
  return `/cdn-cgi/image/${options}${src.startsWith("/") ? src : `/${src}`}`;
}

/** Builds the `srcset` value for a media image. */
export function imageSrcSet(src: string, preset: ImagePreset = contentImagePreset): string {
  return preset.widths.map((width) => `${transformImageUrl(src, width, preset.quality)} ${width}w`).join(", ");
}

function escapeAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function getAttr(attrs: string, name: string): string | undefined {
  const match = attrs.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return match?.[1] ?? match?.[2] ?? match?.[3];
}

function setOrReplaceAttr(attrs: string, name: string, value: string): string {
  const escaped = escapeAttr(value);
  const pattern = new RegExp(`\\b${name}\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+)`, "i");
  if (pattern.test(attrs)) return attrs.replace(pattern, `${name}="${escaped}"`);
  return `${attrs} ${name}="${escaped}"`;
}

/**
 * Adds responsive Cloudflare transformation attributes to `<img>` tags whose
 * `src` is a media library file (`/media/file/...`). Existing `srcset` is
 * preserved. Non-media images are left unchanged.
 */
export function applyResponsiveImages(html: string, preset: ImagePreset = contentImagePreset): string {
  return html.replace(/<img\b([^>]*)>/gi, (tag, attrs: string) => {
    const src = getAttr(attrs, "src");
    if (!src || !isMediaFileUrl(src)) return tag;

    let next = attrs;
    if (!getAttr(next, "loading")) next = setOrReplaceAttr(next, "loading", "lazy");
    if (!getAttr(next, "decoding")) next = setOrReplaceAttr(next, "decoding", "async");
    if (!getAttr(next, "srcset")) next = setOrReplaceAttr(next, "srcset", imageSrcSet(src, preset));
    if (!getAttr(next, "sizes")) next = setOrReplaceAttr(next, "sizes", preset.sizes);
    return `<img${next}>`;
  });
}
