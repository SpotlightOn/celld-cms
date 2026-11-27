import { env, SELF } from "cloudflare:test";
import { beforeAll, describe, expect, it } from "vitest";
import { createD1Auth } from "../src/lib/auth/d1";

const password = "correct horse battery staple";

/** The session of the admin; the tests share it. */
let cookie = "";

async function get(path: string, withSession = true) {
  return SELF.fetch(`http://example.com${path}`, {
    headers: withSession && cookie ? { cookie } : {},
    redirect: "manual",
  });
}

async function postJson(path: string, body: unknown, withSession = true) {
  return SELF.fetch(`http://example.com${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(withSession && cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
    redirect: "manual",
  });
}

async function putJson(path: string, body: unknown, withSession = true) {
  return SELF.fetch(`http://example.com${path}`, {
    method: "PUT",
    headers: {
      "content-type": "application/json",
      ...(withSession && cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
    redirect: "manual",
  });
}

function cookiesOf(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((entry) => entry.split(";")[0] ?? "")
    .join("; ");
}

async function codeOf(email: string): Promise<string> {
  const auth = await createD1Auth(env, "http://example.com");
  const { otp } = await auth.api.getVerificationOTP({
    query: { email, type: "email-verification" },
  });
  return otp ?? "";
}

function puckContent(children: any[]) {
  return JSON.stringify({ content: children, zones: {}, root: { props: {} } });
}

beforeAll(async () => {
  const email = "root@example.com";
  await SELF.fetch("http://example.com/register", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ name: "Root", email, password, "cf-turnstile-response": "XXXX.DUMMY.TOKEN.XXXX" }).toString(),
    redirect: "manual",
  });
  const code = await codeOf(email);
  const response = await SELF.fetch("http://example.com/verify", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ email, otp: code }).toString(),
    redirect: "manual",
  });
  cookie = cookiesOf(response);
});

describe("the pages of the CMS", () => {
  it("keeps the admin and API pages away from anonymous callers", async () => {
    for (const path of ["/admin", "/admin/anything", "/api/pages", "/api/media", "/api/taxonomies", "/api/menus"]) {
      const response = await get(path, false);
      expect(response.status).toBe(401);
    }
  });

  it("writes a page over the API and serves the admin SPA", async () => {
    const created = await postJson("/api/pages", {
      title: "My Site",
      slug: "my-site",
      content: puckContent([{ type: "Heading", props: { id: "h1", text: "Hello", level: 2 } }]),
      published: true,
    });
    expect(created.status).toBe(200);
    const body = (await created.json()) as { id: number; slug: string };
    expect(body.slug).toBe("my-site");

    const admin = await get("/admin");
    const html = await admin.text();
    expect(admin.status).toBe(200);
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain('/assets/admin.js');

    const listRes = await get("/api/pages");
    expect(listRes.headers.get("content-range")).toMatch(/^pages /);
    const list = (await listRes.json()) as { title: string }[];
    expect(list.some((p) => p.title === "My Site")).toBe(true);
  });

  it("shows a published page below /page/ and hides a draft", async () => {
    const published = await postJson("/api/pages", {
      title: "Published Page",
      slug: "published-page",
      content: puckContent([
        { type: "Heading", props: { id: "h1", text: "A heading", level: 2 } },
        { type: "Text", props: { id: "t1", text: "<p>And a paragraph.</p>" } },
      ]),
      published: true,
    });
    expect(published.status).toBe(200);

    const draft = await postJson("/api/pages", {
      title: "Draft Page",
      slug: "draft-page",
      content: puckContent([{ type: "Text", props: { id: "t2", text: "Hidden." } }]),
      published: false,
    });
    expect(draft.status).toBe(200);

    const page = await get("/page/published-page", false);
    const html = await page.text();
    expect(page.status).toBe(200);
    expect(html).toContain("<h1>Published Page</h1>");
    expect(html).toContain('<h2 class="pb-heading pb-block">A heading</h2>');
    expect(html).toContain("And a paragraph.");

    const hidden = await get("/page/draft-page", false);
    expect(hidden.status).toBe(404);
  });

  it("changes a page and deletes it again", async () => {
    const created = await postJson("/api/pages", {
      title: "Work In Progress",
      slug: "work-in-progress",
      content: puckContent([{ type: "Text", props: { id: "t1", text: "First." } }]),
      published: false,
    });
    expect(created.status).toBe(200);
    const createdBody = (await created.json()) as { id: number };

    const list = (await (await get("/api/pages")).json()) as { id: number; slug: string }[];
    const entry = list.find((page) => page.slug === "work-in-progress");
    expect(entry).toBeDefined();

    const got = await get(`/api/pages/${createdBody.id}`);
    expect(got.status).toBe(200);
    const gotBody = (await got.json()) as { title: string; content: string };
    expect(gotBody.title).toBe("Work In Progress");
    expect(gotBody.content).toContain("First.");

    const saved = await putJson(`/api/pages/${createdBody.id}`, {
      title: "Done",
      slug: "work-in-progress",
      content: puckContent([{ type: "Text", props: { id: "t1", text: "Second." } }]),
      published: false,
    });
    expect(saved.status).toBe(200);

    const page = (await (await get(`/api/pages/${createdBody.id}`)).json()) as { title: string };
    expect(page.title).toBe("Done");

    const deleted = await SELF.fetch(`http://example.com/api/pages/${createdBody.id}`, {
      method: "DELETE",
      headers: { cookie },
      redirect: "manual",
    });
    expect(deleted.status).toBe(200);

    const gone = await get(`/api/pages/${createdBody.id}`);
    expect(gone.status).toBe(404);
  });

  it("renders the ChildPages block with thumbnails of published subpages", async () => {
    const form = new FormData();
    form.append("file", new File(["img"], "cover.png", { type: "image/png" }));
    const uploaded = await SELF.fetch("http://example.com/api/media", {
      method: "POST",
      headers: { cookie },
      body: form,
      redirect: "manual",
    });
    const media = (await uploaded.json()) as { id: string; url: string };

    const parent = await postJson("/api/pages", {
      title: "Products",
      slug: "products-parent",
      content: puckContent([{ type: "ChildPages", props: { id: "children-1", title: "Our products" } }]),
      published: true,
    });
    const parentBody = (await parent.json()) as { id: number };

    await postJson("/api/pages", {
      title: "First product",
      slug: "first-product",
      parentId: parentBody.id,
      thumbnailId: media.id,
      content: puckContent([]),
      published: true,
    });
    await postJson("/api/pages", {
      title: "Hidden draft",
      slug: "hidden-product",
      parentId: parentBody.id,
      content: puckContent([]),
      published: false,
    });

    const page = await get("/page/products-parent", false);
    const html = await page.text();
    expect(page.status).toBe(200);
    expect(html).toContain("Our products");
    expect(html).toContain("First product");
    expect(html).not.toContain("Hidden draft");
    expect(html).toContain(`src="${media.url}"`);
    expect(html).toContain('class="pb-teaser__card-image"');
  });

  it("renders a paginated blog archive of published posts", async () => {
    for (let i = 1; i <= 3; i++) {
      const created = await postJson("/api/posts", {
        title: `Post ${i}`,
        slug: `archive-post-${i}`,
        content: puckContent([{ type: "Text", props: { id: `t${i}`, text: `Body ${i}` } }]),
        published: true,
      });
      expect(created.status).toBe(200);
    }

    const page = await postJson("/api/pages", {
      title: "Blog",
      slug: "blog-archive",
      content: puckContent([{ type: "BlogArchive", props: { id: "blog-1", title: "News", perPage: 2 } }]),
      published: true,
    });
    expect(page.status).toBe(200);

    const html = await (await get("/page/blog-archive", false)).text();
    expect(html).toContain("News");
    expect(html).toContain('class="pb-posts__card"');
    expect(html).toContain('class="pagination"');
    expect(html).toContain('href="/page/blog-archive?page=2"');
    expect(html).toContain('aria-current="page"');

    const second = await get("/page/blog-archive?page=2", false);
    expect(second.status).toBe(200);
    const secondHtml = await second.text();
    expect(secondHtml).toContain('href="/page/blog-archive?page=1"');
  });
});
