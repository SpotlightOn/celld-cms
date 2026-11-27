function initCarousel(carousel) {
  const slidesContainer = carousel.querySelector(":scope .pb-carousel__slides");
  if (!(slidesContainer instanceof HTMLElement)) return;
  const slides = Array.from(slidesContainer.children);
  if (slides.length < 2) return;
  if (carousel.dataset.ready === "true") return;
  carousel.dataset.ready = "true";

  let current = 0;
  const dots = [];

  const update = () => {
    slidesContainer.style.transform = `translateX(-${current * 100}%)`;
    dots.forEach((dot, i) => {
      dot.classList.toggle("pb-carousel__dot--active", i === current);
      dot.setAttribute("aria-current", i === current ? "true" : "false");
    });
  };

  const goTo = (i) => {
    current = ((i % slides.length) + slides.length) % slides.length;
    update();
  };

  const controls = document.createElement("div");
  controls.className = "pb-carousel__controls";

  const prev = document.createElement("button");
  prev.type = "button";
  prev.className = "pb-carousel__nav pb-carousel__nav--prev";
  prev.setAttribute("aria-label", "Previous slide");
  prev.textContent = "‹";
  prev.addEventListener("click", () => goTo(current - 1));

  const dotsWrap = document.createElement("div");
  dotsWrap.className = "pb-carousel__dots";
  slides.forEach((_, i) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "pb-carousel__dot";
    dot.setAttribute("aria-label", `Go to slide ${i + 1}`);
    dot.addEventListener("click", () => goTo(i));
    dotsWrap.append(dot);
    dots.push(dot);
  });

  const next = document.createElement("button");
  next.type = "button";
  next.className = "pb-carousel__nav pb-carousel__nav--next";
  next.setAttribute("aria-label", "Next slide");
  next.textContent = "›";
  next.addEventListener("click", () => goTo(current + 1));

  controls.append(prev, dotsWrap, next);
  carousel.append(controls);
  update();
}

document.querySelectorAll(".pb-carousel").forEach((el) => {
  if (el instanceof HTMLElement) initCarousel(el);
});
