const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector("#primary-nav");
const contactForm = document.querySelector("#contact-form");
const contactFormStatus = document.querySelector("#contact-form-status");
const topLinks = document.querySelectorAll('.brand[href="#inicio"], .footer-bottom a[href="#inicio"]');
let topScrollFrame;
let previousScrollBehavior;

function cancelTopScroll() {
  cancelAnimationFrame(topScrollFrame);
  if (previousScrollBehavior !== undefined) {
    document.documentElement.style.scrollBehavior = previousScrollBehavior;
    previousScrollBehavior = undefined;
  }
}

function scrollToTopCalmly() {
  cancelTopScroll();
  previousScrollBehavior = document.documentElement.style.scrollBehavior;
  document.documentElement.style.scrollBehavior = "auto";
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.scrollTo(0, 0);
    cancelTopScroll();
    return;
  }

  const startPosition = window.scrollY;
  const duration = Math.min(1800, Math.max(900, startPosition * 0.25));
  const startTime = performance.now();

  function animateScroll(currentTime) {
    const progress = Math.min((currentTime - startTime) / duration, 1);
    const easedProgress = progress < 0.5
      ? 4 * progress ** 3
      : 1 - Math.pow(-2 * progress + 2, 3) / 2;
    if (progress < 1) {
      window.scrollTo(0, Math.round(startPosition * (1 - easedProgress)));
      topScrollFrame = requestAnimationFrame(animateScroll);
    } else {
      window.scrollTo(0, 0);
      cancelTopScroll();
    }
  }

  topScrollFrame = requestAnimationFrame(animateScroll);
}

topLinks.forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    if (window.location.hash !== "#inicio") {
      window.history.pushState(null, "", "#inicio");
    }
    scrollToTopCalmly();
  });
});

window.addEventListener("wheel", cancelTopScroll, { passive: true });
window.addEventListener("touchstart", cancelTopScroll, { passive: true });

function closeMenu() {
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "Abrir menu");
  navigation.classList.remove("is-open");
  document.body.classList.remove("menu-open");
}

menuButton.addEventListener("click", () => {
  const isExpanded = menuButton.getAttribute("aria-expanded") === "true";
  menuButton.setAttribute("aria-expanded", String(!isExpanded));
  menuButton.setAttribute("aria-label", isExpanded ? "Abrir menu" : "Fechar menu");
  navigation.classList.toggle("is-open", !isExpanded);
  document.body.classList.toggle("menu-open", !isExpanded);
});

navigation.addEventListener("click", (event) => {
  if (event.target.closest("a")) closeMenu();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
    closeMenu();
    menuButton.focus();
  }
});

window.addEventListener("resize", () => {
  if (window.innerWidth > 700) closeMenu();
});

document.querySelector("#current-year").textContent = new Date().getFullYear();

contactForm.addEventListener("submit", (event) => {
  event.preventDefault();
  contactFormStatus.hidden = false;
  contactFormStatus.focus();
});
