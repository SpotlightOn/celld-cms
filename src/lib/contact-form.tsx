import { renderToString } from "./render";
import { TurnstileWidget } from "../components/turnstile";
import { ui } from "./ui-strings";

export interface ContactFormBlockOptions {
  siteKey?: string;
  sent?: boolean;
  error?: string;
}

const markerPattern = /<div class="contact-form-block"([^>]*)>\s*<\/div>|<div class="contact-form-block"([^>]*)\s*\/>/g;

export function hasContactFormBlock(html: string): boolean {
  return /<div class="contact-form-block"/.test(html);
}

function decodeAttr(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function readAttr(attrs: string, name: string): string {
  const m = attrs.match(new RegExp(`${name}="([^"]*)"`, "i"));
  return m ? decodeAttr(m[1] ?? "") : "";
}

export function renderContactFormBlocks(html: string, options: ContactFormBlockOptions = {}): string {
  if (!hasContactFormBlock(html)) return html;
  const { siteKey, sent, error } = options;
  return html.replace(markerPattern, (_match, attrsA = "", attrsB = "") => {
    const attrs = String(attrsA || attrsB || "");
    const title = readAttr(attrs, "data-title").trim();
    const textRaw = readAttr(attrs, "data-text");
    const text = textRaw.trim() || ui.contact.defaultIntro;
    return renderToString(
      <div class="contact-form-block">
        <p class="form-message form-message--notice" data-contact-status="notice" role="status" aria-live="polite" hidden={!sent}>
          {sent ? ui.contact.sent : ""}
        </p>
        <p class="form-message form-message--error" data-contact-status="error" role="alert" aria-live="assertive" hidden={!error}>
          {error ?? ""}
        </p>
        {title ? <h2>{title}</h2> : null}
        <p>{text}</p>
        <form class="form form--narrow" method="post" action="/contact" data-contact-form data-endpoint="/api/contact">
          <label class="form__label" for="name">{ui.contact.name}</label>
          <input class="form__input" id="name" name="name" type="text" autocomplete="name" required />
          <label class="form__label" for="email">{ui.contact.email}</label>
          <input class="form__input" id="email" name="email" type="email" autocomplete="email" required />
          <label class="form__label" for="message">{ui.contact.message}</label>
          <textarea class="form__textarea" id="message" name="message" rows={6} required />
          <TurnstileWidget siteKey={siteKey} />
          <button class="form__button" type="submit">{ui.contact.send}</button>
        </form>
      </div>,
    );
  });
}
