import type { AuthProvider } from "react-admin";

let cached: any = null;

async function fetchMe() {
  const res = await fetch("/api/me", { credentials: "include" });
  if (!res.ok) {
    cached = null;
    return null;
  }
  cached = await res.json();
  return cached;
}

export const authProvider: AuthProvider = {
  login: async ({ username, password }: { username?: string; password?: string } = {}) => {
    const email = String(username ?? "").trim();
    const res = await fetch("/api/auth/sign-in/email", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: String(password ?? "") }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const code = data?.code || data?.error?.code;
      if (code === "EMAIL_NOT_VERIFIED") {
        throw new Error("Email not verified. Please verify your email, then sign in.");
      }
      throw new Error(data?.message || data?.error?.message || "Invalid email or password");
    }
    cached = null;
    await fetchMe();
    return;
  },
  logout: async () => {
    try {
      await fetch("/api/auth/sign-out", { method: "POST", credentials: "include" });
    } finally {
      cached = null;
      window.location.href = "/login";
    }
  },
  checkAuth: async () => {
    const me = cached ?? (await fetchMe());
    if (!me?.authenticated) throw new Error("Not authenticated");
  },
  checkError: async (error) => {
    const status = error?.status;
    if (status === 401 || status === 403) {
      cached = null;
      throw error;
    }
  },
  getPermissions: async () => {
    const me = cached ?? (await fetchMe());
    return me?.user ?? null;
  },
  getIdentity: async () => {
    const me = cached ?? (await fetchMe());
    if (!me?.authenticated) throw new Error("Not authenticated");
    return { id: me.user.id, fullName: me.user.name || me.user.email };
  },
};
