import { SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { fallbackNavItems } from "../src/components/navigation";
import { emojiGroups } from "../src/web/emojis/data";

/** JSX escapes text nodes, and some group names contain an ampersand. */
const escapeText = (value: string): string => value.replaceAll("&", "&amp;");

async function getPage(path: string) {
  const response = await SELF.fetch(`http://example.com${path}`);
  return { response, body: await response.text() };
}

describe("routes", () => {
  it("serves the home page", async () => {
    const { response, body } = await getPage("/");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(body).toContain("<h1>Hello, world</h1>");
  });

  it("sends the policy of the content and revalidation cache control", async () => {
    const { response } = await getPage("/");
    expect(response.headers.get("cache-control")).toBe("public, max-age=0, must-revalidate");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    const policy = response.headers.get("content-security-policy") ?? "";
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("script-src 'self' https://challenges.cloudflare.com");
    expect(policy).toContain("frame-src https://challenges.cloudflare.com");
    expect(policy).toContain("object-src 'none'");
  });

  it("serves the emoji list with every group", async () => {
    const { response, body } = await getPage("/hi");
    expect(response.status).toBe(200);
    expect(body).toContain("<h1>Emoji list</h1>");
    for (const group of emojiGroups) {
      expect(body).toContain(`<h2 class="emoji-group__title">${escapeText(group.name)}</h2>`);
    }
    for (const { char } of emojiGroups[0]?.emojis ?? []) {
      expect(body).toContain(char);
    }
  });

  it("returns 404 for contact when no contact page is published", async () => {
    const { response } = await getPage("/contact");
    expect(response.status).toBe(404);
  });

  it("marks exactly one fallback navigation item as current", async () => {
    for (const current of fallbackNavItems) {
      const { body } = await getPage(current.href);
      for (const item of fallbackNavItems) {
        const marker = `href="${item.href}" aria-current="page"`;
        expect(body.includes(marker)).toBe(item.href === current.href);
      }
    }
  });

  it("answers unknown routes with a 404 page", async () => {
    const { response, body } = await getPage("/does-not-exist");
    expect(response.status).toBe(404);
    expect(body).toContain("<h1>Page not found</h1>");
  });

  it("links only the stylesheets a page needs", async () => {
    const home = await getPage("/");
    expect(home.body).not.toContain("/hi/style.css");

    const emojis = await getPage("/hi");
    expect(emojis.body).toContain("/hi/style.css");
    expect(emojis.body).toContain("/hi/script.js");
  });

  it("serves the assets of a page", async () => {
    const style = await SELF.fetch("http://example.com/hi/style.css");
    expect(style.status).toBe(200);
    expect(style.headers.get("content-type")).toContain("text/css");
    expect(await style.text()).toContain(".emoji-grid");

    const script = await SELF.fetch("http://example.com/hi/script.js");
    expect(script.status).toBe(200);
    expect(script.headers.get("content-type")).toContain("text/javascript");
    expect(await script.text()).toContain("data-copy");
  });
});
