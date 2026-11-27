/**
 * The Better Auth instance.
 *
 * One place describes the auth setup: the Worker builds its instance from it
 * with D1, and the Better Auth CLI builds one from it with the memory adapter
 * to write the schema. Keep it free of bindings — a secret or a database
 * handle does not belong here.
 */

import { betterAuth } from "better-auth";
import type { BetterAuthOptions } from "better-auth";
import { admin } from "better-auth/plugins/admin";
import { emailOTP } from "better-auth/plugins/email-otp";
import { ac, roles } from "./access";
import { hashPassword, verifyPassword } from "./password";

/** What an auth instance needs to run. */
export interface AuthConfig {
  /** Where the sessions and the users live. */
  database: BetterAuthOptions["database"];
  /** The signing secret of the deployment. */
  secret: string;
  /** The public origin of the deployment, for links and cookies. */
  baseURL?: string;
  /** Addresses that get the admin role when they sign up. */
  adminEmails?: readonly string[];
}

/** The auth instance of this project. */
export type Auth = ReturnType<typeof createAuth>;

/** The session of a signed-in user. */
export type Session = Auth["$Infer"]["Session"];

/**
 * Builds the auth instance.
 *
 * The plugin list stands in the call on purpose: Better Auth derives the
 * session fields from the plugin tuple, and a list from a variable loses that
 * type.
 */
export function createAuth({
  database,
  secret,
  baseURL,
  adminEmails = [],
}: AuthConfig) {
  const admins = adminEmails.map((email) => email.trim().toLowerCase());
  return betterAuth({
    database,
    secret,
    ...(baseURL ? { baseURL } : {}),
    /** Name shown in emails and in the admin plugin. */
    appName: "celld-hono",
    /** Path the auth handler answers on. */
    basePath: "/api/auth",
    emailAndPassword: {
      enabled: true,
      /**
       * An account is not usable before the address is confirmed: the sign-up
       * creates the user without a session, and the sign-in of an unconfirmed
       * address fails.
       */
      requireEmailVerification: true,
      /** Portable hashing, see `password.ts` for why the app brings its own. */
      password: {
        hash: hashPassword,
        verify: ({ hash, password }) => verifyPassword(hash, password),
      },
    },
    emailVerification: {
      /** A fresh code goes out on every sign-in attempt of an unconfirmed address. */
      sendOnSignIn: true,
      /** The confirmed address signs the user in. */
      autoSignInAfterVerification: true,
    },
    session: {
      /** One week. */
      expiresIn: 60 * 60 * 24 * 7,
      /** Renew the session once a day. */
      updateAge: 60 * 60 * 24,
    },
    databaseHooks: {
      user: {
        create: {
          /** The addresses of the deployment get the admin role right away. */
          before: async (user) => ({
            data: {
              ...user,
              ...(admins.includes(user.email.toLowerCase()) ? { role: "admin" } : {}),
            },
          }),
        },
      },
    },
    plugins: [
      emailOTP({
        /** The sign-up sends a code by mail instead of a link. */
        overrideDefaultEmailVerification: true,
        otpLength: 6,
        /** Five minutes. */
        expiresIn: 300,
        /**
         * The plugin only stores the code: the app sends the mail itself, see
         * `src/lib/auth/code.ts`. The hook of the plugin would send it in a
         * background task, where a refusal of the mail server only stands in
         * the log.
         */
        sendVerificationOTP: async () => {},
      }),
      admin({
        ac,
        roles,
        defaultRole: "user",
        adminRoles: ["admin"],
      }),
    ],
    advanced: {
      /** Workers do not set `X-Forwarded-For`; the edge IP arrives here. */
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
  });
}
