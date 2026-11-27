/**
 * Centralized UI strings (English). Single-locale baseline for future i18n.
 */

export const uiLocale = "en" as const;

export const ui = {
  common: {
    skipToContent: "Skip to content",
    home: "Home",
    search: "Search",
  },
  layout: {
    footerNote: "Served by Hono on a Cloudflare-compatible Worker.",
  },
  search: {
    title: "Search",
    label: "Search",
    placeholder: "Search pages and posts",
    submit: "Search",
    minChars: "Enter at least 2 characters.",
    prompt: "Enter a term to search published content.",
    noResults: (q: string) => `No results for "${q}".`,
    resultsFor: (count: number, q: string) => `${count} result${count === 1 ? "" : "s"} for "${q}"`,
  },
  contact: {
    defaultIntro: "Write to the operator of this site; the message goes out by mail.",
    sent: "Thanks — your message is on its way.",
    send: "Send",
    name: "Name",
    email: "Email",
    message: "Message",
  },
  form: {
    sent: "Thanks — your submission was sent.",
    submit: "Submit",
    select: "Select",
  },
} as const;
