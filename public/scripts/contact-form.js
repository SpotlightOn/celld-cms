/**
 * Progressive AJAX enhancement for contact forms.
 * Falls back to native form submission when JavaScript is unavailable.
 */
(function () {
  /**
   * @param {HTMLElement} root
   * @param {"notice" | "error"} kind
   * @param {string} text
   */
  function setStatus(root, kind, text) {
    const notice = root.querySelector('[data-contact-status="notice"]');
    const error = root.querySelector('[data-contact-status="error"]');
    if (notice instanceof HTMLElement) {
      notice.hidden = kind !== "notice" || !text;
      notice.textContent = kind === "notice" ? text : "";
    }
    if (error instanceof HTMLElement) {
      error.hidden = kind !== "error" || !text;
      error.textContent = kind === "error" ? text : "";
    }
  }

  /**
   * @param {HTMLFormElement} form
   */
  function resetTurnstile(form) {
    const turnstileApi = /** @type {any} */ (window).turnstile;
    if (!turnstileApi || typeof turnstileApi.reset !== "function") return;
    const widget = form.querySelector(".cf-turnstile");
    try {
      if (widget) turnstileApi.reset(widget);
      else turnstileApi.reset();
    } catch {
      // Ignore reset errors.
    }
  }

  /**
   * @param {HTMLFormElement} form
   */
  async function handleSubmit(form) {
    const root = form.closest(".contact-form-block");
    if (!(root instanceof HTMLElement)) return;
    const endpoint = form.dataset.endpoint || "/api/contact";
    const button = form.querySelector('button[type="submit"]');
    if (!(button instanceof HTMLButtonElement)) return;

    if (!form.reportValidity()) return;

    const formData = new FormData(form);
    const payload = {
      name: String(formData.get("name") || "").trim(),
      email: String(formData.get("email") || "").trim(),
      message: String(formData.get("message") || "").trim(),
      "cf-turnstile-response": String(formData.get("cf-turnstile-response") || ""),
    };

    button.disabled = true;
    setStatus(root, "notice", "");
    setStatus(root, "error", "");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const result = /** @type {{ ok?: boolean, message?: string, error?: string }} */ (await response.json().catch(() => ({})));
      if (!response.ok || !result.ok) {
        setStatus(root, "error", result.error || "The message could not be sent. Please try again.");
        resetTurnstile(form);
        return;
      }
      form.reset();
      setStatus(root, "notice", result.message || "Thanks — your message is on its way.");
      resetTurnstile(form);
    } catch {
      setStatus(root, "error", "The message could not be sent. Please try again.");
      resetTurnstile(form);
    } finally {
      button.disabled = false;
    }
  }

  document.querySelectorAll("form[data-contact-form]").forEach((form) => {
    if (!(form instanceof HTMLFormElement)) return;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      void handleSubmit(form);
    });
  });
})();
