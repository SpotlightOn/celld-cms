(function () {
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

  function resetTurnstile(form) {
    const turnstileApi = window.turnstile;
    if (!turnstileApi || typeof turnstileApi.reset !== "function") return;
    const widget = form.querySelector(".cf-turnstile");
    try {
      if (widget) turnstileApi.reset(widget);
      else turnstileApi.reset();
    } catch {}
  }

  async function handleSubmit(form) {
    const root = form.closest(".contact-form-block") || form.closest(".form-block");
    if (!(root instanceof HTMLElement)) return;
    const endpoint = form.dataset.endpoint || form.action || "/api/form";
    const button = form.querySelector('button[type="submit"]');
    if (!(button instanceof HTMLButtonElement)) return;
    if (!form.reportValidity()) return;

    const formData = new FormData(form);
    const payload = {};
    for (const [key, value] of formData.entries()) {
      if (typeof value === "string") payload[key] = value.trim();
    }

    button.disabled = true;
    setStatus(root, "notice", "");
    setStatus(root, "error", "");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) {
        setStatus(root, "error", result.error || "The form could not be submitted. Please try again.");
        resetTurnstile(form);
        return;
      }
      form.reset();
      setStatus(root, "notice", result.message || "Thanks — your submission was sent.");
      resetTurnstile(form);
    } catch {
      setStatus(root, "error", "The form could not be submitted. Please try again.");
      resetTurnstile(form);
    } finally {
      button.disabled = false;
    }
  }

  document.querySelectorAll('form[data-contact-form][action="/api/form"], form[data-endpoint="/api/form"]').forEach((form) => {
    if (!(form instanceof HTMLFormElement)) return;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      void handleSubmit(form);
    });
  });
})();
