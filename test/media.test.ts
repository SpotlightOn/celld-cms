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

async function upload(content: string, filename: string, type: string, withSession = true) {
  const form = new FormData();
  form.append("file", new File([content], filename, { type }));
  return SELF.fetch("http://example.com/api/media", {
    method: "POST",
    headers: withSession && cookie ? { cookie } : {},
    body: form,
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

describe("the media library", () => {
  it("keeps anonymous callers out of the library", async () => {
    expect((await get("/admin", false)).status).toBe(401);
    expect((await get("/api/media", false)).status).toBe(401);
    expect((await upload("x", "x.txt", "text/plain", false)).status).toBe(401);
    expect(
      (await SELF.fetch("http://example.com/api/media/nope", { method: "DELETE" })).status,
    ).toBe(401);
  });

  it("uploads a file, serves it and deletes it again", async () => {
    const created = await upload("Hello media", "hello.txt", "text/plain");
    expect(created.status).toBe(200);
    const stored = (await created.json()) as { id: string; url: string; filename: string };
    expect(stored.id).toBeTruthy();
    expect(stored.url).toContain("/media/file/");

    const listRes = await get("/api/media");
    expect(listRes.headers.get("content-range")).toMatch(/\/1$/);
    const list = (await listRes.json()) as { id: string; filename: string; url: string }[];
    expect(list).toHaveLength(1);
    expect(list[0]?.filename).toBe("hello.txt");
    expect(list[0]?.url).toBe(stored.url);

    const file = await get(stored.url, false);
    expect(file.status).toBe(200);
    expect(file.headers.get("content-type")).toContain("text/plain");
    expect(await file.text()).toBe("Hello media");

    const page = await get("/admin");
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('<div id="root"></div>');

    const deleted = await SELF.fetch(`http://example.com/api/media/${stored.id}`, {
      method: "DELETE",
      headers: { cookie },
      redirect: "manual",
    });
    expect(deleted.status).toBe(200);

    const goneRes = await get("/api/media");
    expect(goneRes.headers.get("content-range")).toMatch(/\/0$/);
    const gone = (await goneRes.json()) as unknown[];
    expect(gone).toHaveLength(0);
    expect((await get(stored.url, false)).status).toBe(404);
  });

  it("pages through the library and searches it", async () => {
    for (const name of ["alpha.txt", "beta.txt", "gamma.txt"]) {
      const created = await upload(`content of ${name}`, name, "text/plain");
      expect(created.status).toBe(200);
    }

    const firstRes = await get("/api/media?range=[0,1]");
    expect(firstRes.headers.get("content-range")).toMatch(/\/3$/);
    const first = (await firstRes.json()) as { filename: string }[];
    expect(first).toHaveLength(2);

    const secondRes = await get("/api/media?range=[2,2]");
    expect(secondRes.headers.get("content-range")).toMatch(/\/3$/);
    const second = (await secondRes.json()) as { filename: string }[];
    expect(second).toHaveLength(1);

    const foundRes = await get(`/api/media?filter=${encodeURIComponent(JSON.stringify({ q: "beta" }))}`);
    expect(foundRes.headers.get("content-range")).toMatch(/\/1$/);
    const found = (await foundRes.json()) as { filename: string }[];
    expect(found).toHaveLength(1);
    expect(found[0]?.filename).toBe("beta.txt");

    const missingRes = await get(`/api/media?filter=${encodeURIComponent(JSON.stringify({ q: "nothing-here" }))}`);
    expect(missingRes.headers.get("content-range")).toMatch(/\/0$/);
    const missing = (await missingRes.json()) as unknown[];
    expect(missing).toHaveLength(0);

    for (const name of ["alpha.txt", "beta.txt", "gamma.txt"]) {
      const list = (await (await get(`/api/media?filter=${encodeURIComponent(JSON.stringify({ q: name }))}`)).json()) as { id: string }[];
      const deleted = await SELF.fetch(`http://example.com/api/media/${list[0]?.id}`, {
        method: "DELETE",
        headers: { cookie },
        redirect: "manual",
      });
      expect(deleted.status).toBe(200);
    }
  });

  it("filters by ids for getMany so thumbnails resolve", async () => {
    const first = await upload("one", "one.txt", "text/plain");
    const second = await upload("two", "two.txt", "text/plain");
    const a = (await first.json()) as { id: string };
    const b = (await second.json()) as { id: string };

    const res = await get(`/api/media?filter=${encodeURIComponent(JSON.stringify({ id: [a.id] }))}`);
    expect(res.headers.get("content-range")).toMatch(/\/1$/);
    const rows = (await res.json()) as { id: string }[];
    expect(rows).toHaveLength(1);
    expect(rows[0]?.id).toBe(a.id);
    expect(rows[0]?.id).not.toBe(b.id);

    for (const id of [a.id, b.id]) {
      const deleted = await SELF.fetch(`http://example.com/api/media/${id}`, {
        method: "DELETE",
        headers: { cookie },
        redirect: "manual",
      });
      expect(deleted.status).toBe(200);
    }
  });

  it("rejects an upload without a file and a delete without a row", async () => {
    const form = new FormData();
    form.append("file", "");
    const empty = await SELF.fetch("http://example.com/api/media", {
      method: "POST",
      headers: { cookie },
      body: form,
      redirect: "manual",
    });
    expect(empty.status).toBe(400);

    const missing = await SELF.fetch("http://example.com/api/media/nope", {
      method: "DELETE",
      headers: { cookie },
      redirect: "manual",
    });
    expect(missing.status).toBe(404);
  });
});
