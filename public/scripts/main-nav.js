/**
 * Keyboard and toggle support for the main navigation.
 */
(function () {
  /** @type {HTMLElement | null} */
  const nav = document.querySelector(".main-nav");
  if (!nav) return;

  /**
   * @param {Element} item
   * @param {boolean} open
   */
  function setOpen(item, open) {
    item.classList.toggle("is-open", open);
    const button = item.querySelector(":scope > .main-nav__toggle");
    if (button instanceof HTMLButtonElement) {
      button.setAttribute("aria-expanded", open ? "true" : "false");
      const label = (button.getAttribute("aria-label") || "").trim();
      if (open && label.toLowerCase().startsWith("open submenu")) {
        button.setAttribute("aria-label", label.replace(/^open submenu/i, "Close submenu"));
      } else if (!open && label.toLowerCase().startsWith("close submenu")) {
        button.setAttribute("aria-label", label.replace(/^close submenu/i, "Open submenu"));
      }
    }
  }

  /**
   * @param {Element | null} exceptBranch
   */
  function closeAll(exceptBranch) {
    nav.querySelectorAll(".main-nav__item--has-children.is-open").forEach((item) => {
      if (exceptBranch && (item === exceptBranch || item.contains(exceptBranch) || exceptBranch.contains(item))) return;
      setOpen(item, false);
    });
  }

  nav.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest(".main-nav__toggle");
    if (!(button instanceof HTMLButtonElement) || !nav.contains(button)) return;

    const item = button.closest(".main-nav__item--has-children");
    if (!item) return;
    const willOpen = !item.classList.contains("is-open");

    const list = item.parentElement;
    if (list) {
      list.querySelectorAll(":scope > .main-nav__item--has-children.is-open").forEach((sibling) => {
        if (sibling !== item) setOpen(sibling, false);
      });
    }
    setOpen(item, willOpen);
    event.preventDefault();
  });

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Node) || nav.contains(target)) return;
    closeAll(null);
  });

  nav.addEventListener("keydown", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    if (event.key === "Escape") {
      const openItem = target.closest(".main-nav__item--has-children.is-open");
      if (!openItem) return;
      setOpen(openItem, false);
      const button = openItem.querySelector(":scope > .main-nav__toggle");
      if (button instanceof HTMLElement) button.focus();
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    if (event.key === "ArrowDown") {
      const button = target.closest(".main-nav__toggle");
      if (!(button instanceof HTMLElement)) return;
      const item = button.closest(".main-nav__item--has-children");
      if (!item) return;
      setOpen(item, true);
      const firstLink = item.querySelector(":scope > .main-nav__sublist a, :scope > .main-nav__sublist button");
      if (firstLink instanceof HTMLElement) {
        firstLink.focus();
        event.preventDefault();
      }
    }
  });

  nav.addEventListener("focusout", () => {
    setTimeout(() => {
      const active = document.activeElement;
      if (!(active instanceof Node) || !nav.contains(active)) {
        closeAll(null);
      }
    }, 0);
  });
})();
