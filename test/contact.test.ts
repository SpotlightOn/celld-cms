import { env, SELF } from "cloudflare:test";
import { beforeAll, describe, expect, it } from "vitest";
import { entry } from "../src/db/app-schema";
import { database } from "../src/db/client";

async function get(path: string) {
  return SELF.fetch(`http://example.com${path}`, { redirect: "manual" });
}

async function post(path: string, fields: Record<string, string>) {
  return SELF.fetch(`http://example.com${path}`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields).toString(),
    redirect: "manual",
  });
}

const message = {
  name: "Ada Min",
  email: "ada@example.com",
  message: "Hello there.",
};

const contactContent = JSON.stringify({
  content: [{ type: "ContactForm", props: { id: "contact-1" } }],
  zones: {},
  root: { props: {} },
});

beforeAll(async () => {
  await database(env)
    .insert(entry)
    .values({
      type: "page",
      title: "Contact",
      slug: "contact",
      data: JSON.stringify({ body: contactContent }),
      published: true,
      createdAt: new Date(),
      modifiedAt: new Date(),
    })
    .onConflictDoNothing();
});

describe("the contact form", () => {
  it("shows the form with the widget of Turnstile", async () => {
    const response = await get("/contact");
    const body = await response.text();
    expect(response.status).toBe(200);
    expect(body).toContain("<h1>Contact</h1>");
    expect(body).toContain("data-contact-form");
  });

  it("sends the message when the check passed", async () => {
    const response = await post("/contact", {
      ...message,
      "cf-turnstile-response": "XXXX.DUMMY.TOKEN.XXXX",
    });
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/contact?sent=1");
  });

  it("refuses a message without a solved challenge", async () => {
    const response = await post("/contact", { ...message, "cf-turnstile-response": "" });
    expect(response.status).toBe(400);
    expect(await response.text()).toContain("did not pass");
  });

  it("shows the note after the message went out", async () => {
    const response = await get("/contact?sent=1");
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("your message is on its way");
  });
});
