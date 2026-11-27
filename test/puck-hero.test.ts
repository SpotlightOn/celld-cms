import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { renderPuckContent } from "../src/lib/puck/render";

function hero(backgroundColor: string, backgroundImage = "") {
  return JSON.stringify({
    content: [{ type: "Hero", props: { id: "hero-1", title: "Welcome", description: "Hello", align: "center", backgroundColor, backgroundImage } }],
    zones: {},
    root: { props: {} },
  });
}

describe("Hero background color", () => {
  it("renders a palette color and readable text", async () => {
    const { html } = await renderPuckContent(hero("dark"), env, { responsiveImages: false });
    expect(html).toContain("--pb-hero-bg:#16181d");
    expect(html).toContain("--pb-hero-fg:#ffffff");
  });

  it("keeps the image and its white text when both are set", async () => {
    const { html } = await renderPuckContent(hero("light", "/media/file/cover.png"), env, { responsiveImages: false });
    expect(html).toContain("url(&#39;/media/file/cover.png&#39;)");
    expect(html).toContain("--pb-hero-fg:#ffffff");
  });

  it("ignores an unknown palette value", async () => {
    const { html } = await renderPuckContent(hero("not-a-color"), env, { responsiveImages: false });
    expect(html).not.toContain("background:");
  });
});
