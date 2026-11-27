import { env, SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { sendCode } from "../src/lib/auth/code";
import { createD1Auth } from "../src/lib/auth/d1";
import { register as registerAccount } from "../src/web/auth/register/backend";

const password = "correct horse battery staple";

async function get(path: string, cookie?: string) {
  return SELF.fetch(`http://example.com${path}`, {
    headers: cookie ? { cookie } : {},
    redirect: "manual",
  });
}

async function post(path: string, fields: Record<string, string>, cookie?: string) {
  return SELF.fetch(`http://example.com${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      ...(cookie ? { cookie } : {}),
    },
    body: new URLSearchParams(fields).toString(),
    redirect: "manual",
  });
}

/** The cookies of a response, without the attributes, ready to send back. */
function cookiesOf(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0] ?? "")
    .join("; ");
}

/** The code of the confirmation mail; the mail itself goes to the log. */
async function codeOf(email: string): Promise<string> {
  const auth = await createD1Auth(env, "http://example.com");
  const { otp } = await auth.api.getVerificationOTP({
    query: { email, type: "email-verification" },
  });
  return otp ?? "";
}

/** Registers a user; the account stays inactive until the code is entered. */
async function register(name: string, email: string): Promise<void> {
  const response = await post("/register", {
    name,
    email,
    password,
    "cf-turnstile-response": "XXXX.DUMMY.TOKEN.XXXX",
  });
  expect(response.status).toBe(303);
  expect(response.headers.get("location")).toBe(`/verify?email=${encodeURIComponent(email)}`);
  expect(response.headers.getSetCookie()).toHaveLength(0);
}

/** Confirms the address and returns the session of the user. */
async function confirm(email: string): Promise<string> {
  const code = await codeOf(email);
  expect(code).not.toBe("");
  const response = await post("/verify", { email, otp: code });
  expect(response.status).toBe(303);
  expect(response.headers.get("location")).toBe("/account");
  return cookiesOf(response);
}

/** Registers a user and confirms the address. */
async function signUp(name: string, email: string): Promise<string> {
  await register(name, email);
  return confirm(email);
}

describe("auth", () => {
  it("shows the widget of Turnstile on the sign-up form", async () => {
    const response = await get("/register");
    const body = await response.text();
    expect(response.status).toBe(200);
    expect(body).toContain('data-sitekey="1x00000000000000000000AA"');
    expect(body).toContain("https://challenges.cloudflare.com/turnstile/v0/api.js");
  });

  it("refuses a sign-up without a solved challenge", async () => {
    const response = await post("/register", {
      name: "Ada Min",
      email: "no-challenge@example.com",
      password,
      "cf-turnstile-response": "",
    });
    expect(response.status).toBe(400);
    expect(await response.text()).toContain("did not pass");

    // The account was not created: the sign-in of the address fails.
    const signIn = await post("/login", {
      email: "no-challenge@example.com",
      password,
    });
    expect(signIn.status).toBe(401);
  });

  it("tells the visitor when the code did not go out", async () => {
    const auth = await createD1Auth(env, "http://example.com");
    // A mail server that refuses the connection: the code cannot go out.
    const broken = {
      ...env,
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: "1",
      SMTP_USER: "user",
      SMTP_PASSWORD: "secret",
    };
    const result = await registerAccount(
      auth,
      broken,
      {
        name: "Ada Min",
        email: "no-mail@example.com",
        password,
        token: "XXXX.DUMMY.TOKEN.XXXX",
      },
      new Headers(),
    );
    expect(result).toBe("no-mail");
  });

  it("sends no code to an address without an account", async () => {
    const auth = await createD1Auth(env, "http://example.com");
    expect(await sendCode(auth, env, "nobody@example.com")).toBe("no-account");
  });

  it("keeps the account inactive until the address is confirmed", async () => {
    await register("Ada Min", "ada@example.com");

    const anonymous = await get("/account");
    expect(anonymous.status).toBe(401);

    const cookie = await confirm("ada@example.com");
    const account = await get("/account", cookie);
    const body = await account.text();
    expect(account.status).toBe(200);
    expect(body).toContain("<h1>Profile</h1>");
    expect(body).toContain("Ada Min");
    expect(body).toContain("ada@example.com");
  });

  it("refuses the sign-in of an unconfirmed address", async () => {
    await register("Grace Hopper", "grace@example.com");

    const response = await post("/login", { email: "grace@example.com", password });
    expect(response.status).toBe(403);
    const body = await response.text();
    expect(body).toContain("is not confirmed yet");
    expect(body).toContain("/verify?email=grace%40example.com");
  });

  it("keeps anonymous callers out of the protected pages", async () => {
    for (const path of ["/account", "/admin", "/api/pages"]) {
      const response = await get(path);
      const body = await response.text();
      expect(response.status).toBe(401);
      expect(body).toContain("<h1>Sign in required</h1>");
    }
  });

  it("keeps a user without the admin role out of admin-only pages", async () => {
    const cookie = await signUp("Alan Turing", "alan@example.com");

    const settings = await get("/api/settings", cookie);
    expect(settings.status).toBe(403);
  });

  it("lets an admin open the protected admin pages and APIs", async () => {
    const cookie = await signUp("Katherine Johnson", "katherine@example.com");
    await env.DB.prepare("UPDATE user SET role = 'admin' WHERE email = ?").bind("katherine@example.com").run();

    const admin = await get("/admin", cookie);
    expect(admin.status).toBe(200);
    expect(await admin.text()).toContain('<div id="root"></div>');

    const settings = await get("/api/settings", cookie);
    expect(settings.status).toBe(200);
  });

  it("gives the admin role to the addresses of the deployment", async () => {
    const cookie = await signUp("Root", "root@example.com");

    const admin = await get("/admin", cookie);
    expect(admin.status).toBe(200);

    const account = await get("/account", cookie);
    expect(await account.text()).toContain("<code>admin</code>");
  });

  it("refuses a wrong password", async () => {
    await signUp("Ada Min", "wrong-password@example.com");

    const response = await post("/login", { email: "wrong-password@example.com", password: "wrong" });
    expect(response.status).toBe(401);
    expect(await response.text()).toContain("Wrong email or password.");
  });

  it("signs a user in and out again", async () => {
    await signUp("Ada Min", "sign-in-out@example.com");

    const signIn = await post("/login", { email: "sign-in-out@example.com", password });
    expect(signIn.status).toBe(303);
    const cookie = cookiesOf(signIn);

    const account = await get("/account", cookie);
    expect(account.status).toBe(200);

    const signOut = await post("/logout", {}, cookie);
    expect(signOut.status).toBe(303);

    const afterSignOut = await get("/account", cookie);
    expect(afterSignOut.status).toBe(401);
  });

  it("shows the user menu in the header", async () => {
    const anonymous = await get("/");
    const anonymousBody = await anonymous.text();
    expect(anonymousBody).toContain('href="/login"');
    expect(anonymousBody).not.toContain("Ada Min");

    const cookie = await signUp("Ada Min", "user-menu@example.com");
    const signedIn = await get("/", cookie);
    const body = await signedIn.text();
    expect(body).toContain("Ada Min");
    expect(body).toContain('action="/logout"');
    expect(body).toContain('href="/account"');
    expect(body).not.toContain('href="/editor"');
  });

  it("shows the admin page in the menu for admins", async () => {
    const cookie = await signUp("Alan Turing", "admin-menu@example.com");
    await env.DB.prepare("UPDATE user SET role = 'admin' WHERE email = ?").bind("admin-menu@example.com").run();

    const body = await (await get("/", cookie)).text();
    expect(body).toContain('href="/admin"');
  });

  it("answers the auth API of Better Auth", async () => {
    const response = await SELF.fetch("http://example.com/api/auth/get-session");
    expect(response.status).toBe(200);
    expect(await response.json()).toBeNull();
  });
});
