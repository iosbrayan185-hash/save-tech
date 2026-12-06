const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector("#primary-nav");
const contactForm = document.querySelector("#contact-form");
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

const galleryItems = Array.from(document.querySelectorAll("[data-gallery-item]"));
const galleryDialog = document.querySelector(".gallery-lightbox");
const galleryImage = galleryDialog.querySelector(".gallery-lightbox-image");
const galleryTitle = galleryDialog.querySelector(".gallery-dialog-title");
const galleryCaption = galleryDialog.querySelector("figcaption");
const galleryCounter = galleryDialog.querySelector(".gallery-counter");
const galleryCloseButton = galleryDialog.querySelector(".gallery-lightbox-close");
let currentGalleryIndex = 0;
let galleryReturnFocus;

function showGalleryItem(index) {
  currentGalleryIndex = (index + galleryItems.length) % galleryItems.length;
  const item = galleryItems[currentGalleryIndex];
  const thumbnail = item.querySelector("img");
  const caption = item.querySelector(".gallery-caption > span:first-child").textContent;

  galleryImage.src = thumbnail.src;
  galleryImage.alt = thumbnail.alt;
  galleryTitle.textContent = caption;
  galleryCaption.textContent = caption;
  galleryCounter.textContent = `${currentGalleryIndex + 1} de ${galleryItems.length}`;
}

galleryItems.forEach((item, index) => {
  item.addEventListener("click", () => {
    galleryReturnFocus = item;
    showGalleryItem(index);
    galleryDialog.showModal();
    galleryCloseButton.focus();
  });
});

galleryCloseButton.addEventListener("click", () => galleryDialog.close());
galleryDialog.querySelector(".gallery-previous").addEventListener("click", () => {
  showGalleryItem(currentGalleryIndex - 1);
});
galleryDialog.querySelector(".gallery-next").addEventListener("click", () => {
  showGalleryItem(currentGalleryIndex + 1);
});
galleryDialog.addEventListener("click", (event) => {
  if (event.target === galleryDialog) galleryDialog.close();
});
galleryDialog.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    galleryDialog.close();
    return;
  }
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    showGalleryItem(currentGalleryIndex + (event.key === "ArrowRight" ? 1 : -1));
  }
});
galleryDialog.addEventListener("close", () => {
  if (galleryReturnFocus && galleryReturnFocus.isConnected) galleryReturnFocus.focus();
  galleryReturnFocus = undefined;
});

window.addEventListener("resize", () => {
  if (window.innerWidth > 700) closeMenu();
});

document.querySelector("#current-year").textContent = new Date().getFullYear();

contactForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(contactForm);
  const contact = {
    name: String(formData.get("name") || "").trim(),
    email: String(formData.get("email") || "").trim(),
    subject: String(formData.get("subject") || "").trim(),
    message: String(formData.get("message") || "").trim()
  };

  const message = [
    "Olá! Você recebeu um novo contato pelo site oficial da Save Tech.",
    "",
    `Nome: ${contact.name}`,
    `E-mail: ${contact.email}`,
    `Assunto: ${contact.subject}`,
    "",
    "Mensagem:",
    contact.message,
    "",
    "Origem: Site oficial da Save Tech."
  ].join("\n");
  const whatsappUrl = new URL("https://wa.me/5551980259929");
  whatsappUrl.searchParams.set("text", message);
  window.location.assign(whatsappUrl.href);
});
