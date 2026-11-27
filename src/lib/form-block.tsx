import { renderToString } from "./render";
import { TurnstileWidget } from "../components/turnstile";
import { ui } from "./ui-strings";

export interface FormBlockField {
  label?: string;
  name?: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
  options?: string;
}

export interface FormBlockProps {
  submitLabel?: string;
  fields?: FormBlockField[];
}

export interface FormBlockOptions {
  siteKey?: string;
  sent?: boolean;
  error?: string;
}

const markerPattern = /<div class="form-block" data-form="([^"]*)"(?:\s*\/>|>\s*<\/div>)/g;

function decode(encoded: string): FormBlockProps {
  try {
    return JSON.parse(decodeURIComponent(encoded)) as FormBlockProps;
  } catch {
    return {};
  }
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function renderField(field: FormBlockField, index: number): string {
  const label = String(field.label ?? `Field ${index + 1}`);
  const name = String(field.name ?? `field_${index + 1}`).trim() || `field_${index + 1}`;
  const type = String(field.type ?? "text");
  const required = !!field.required;
  const placeholder = String(field.placeholder ?? "");
  const id = `form-${name.replace(/[^a-zA-Z0-9_-]/g, "") || index}-${index}`;
  const req = required ? " required" : "";
  const ph = placeholder ? ` placeholder="${escapeHtml(placeholder)}"` : "";
  const labelHtml = `<label class="form__label" for="${escapeHtml(id)}">${escapeHtml(label)}</label>`;

  if (type === "textarea") {
    return `${labelHtml}<textarea class="form__textarea" id="${escapeHtml(id)}" name="${escapeHtml(name)}" rows="5"${ph}${req}></textarea>`;
  }
  if (type === "select") {
    const options = String(field.options ?? "")
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean)
      .map((o) => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`)
      .join("");
    return `${labelHtml}<select class="form__input" id="${escapeHtml(id)}" name="${escapeHtml(name)}"${req}><option value="">${escapeHtml(ui.form.select)}</option>${options}</select>`;
  }
  if (type === "checkbox") {
    return `<label class="form__label" for="${escapeHtml(id)}"><input id="${escapeHtml(id)}" name="${escapeHtml(name)}" type="checkbox" value="yes"${req} /> ${escapeHtml(label)}</label>`;
  }
  const safeType = ["text", "email", "number", "tel", "url", "date"].includes(type) ? type : "text";
  return `${labelHtml}<input class="form__input" id="${escapeHtml(id)}" name="${escapeHtml(name)}" type="${safeType}"${ph}${req} />`;
}

export function hasFormBlock(html: string): boolean {
  return /<div class="form-block"/.test(html);
}

export function renderFormBlocks(html: string, options: FormBlockOptions = {}): string {
  if (!hasFormBlock(html)) return html;
  const { siteKey, sent, error } = options;
  return html.replace(markerPattern, (_, encoded: string) => {
    const props = decode(encoded);
    const fields = Array.isArray(props.fields) && props.fields.length > 0 ? props.fields : [{ label: "Message", name: "message", type: "textarea", required: true }];
    const submitLabel = String(props.submitLabel ?? ui.form.submit).trim() || ui.form.submit;
    const fieldsHtml = fields.map((f, i) => renderField(f, i)).join("");
    return renderToString(
      <div class="form-block contact-form-block">
        <p class="form-message form-message--notice" data-contact-status="notice" role="status" aria-live="polite" hidden={!sent}>
          {sent ? ui.form.sent : ""}
        </p>
        <p class="form-message form-message--error" data-contact-status="error" role="alert" aria-live="assertive" hidden={!error}>
          {error ?? ""}
        </p>
        <form class="form form--narrow" method="post" action="/api/form" data-contact-form data-endpoint="/api/form">
          <div dangerouslySetInnerHTML={{ __html: fieldsHtml }} />
          <TurnstileWidget siteKey={siteKey} />
          <button class="form__button" type="submit">{submitLabel}</button>
        </form>
      </div>,
    );
  });
}
