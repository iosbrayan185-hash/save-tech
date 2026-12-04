(() => {
  "use strict";

  const storageKey = "save-tech-accessibility-v1";
  const themeNames = ["original", "standard", "contrast", "dark", "kuro", "pinkvoid", "redvoid", "yellowvoid", "greenvoid", "bluevoid"];
  const colorFilters = ["none", "protanopia", "deuteranopia", "tritanopia", "monochrome"];
  const voiceSpeeds = [0.75, 1, 1.25, 1.5];
  const defaultSettings = {
    theme: "original",
    textScale: 100,
    dyslexiaFont: false,
    lineHeight: false,
    letterSpacing: false,
    alignLeft: false,
    readableWidth: false,
    textMagnifier: false,
    highlightLinks: false,
    highlightHeadings: false,
    imageDescriptions: false,
    pauseAnimations: false,
    pauseVideos: false,
    largeCursor: false,
    focusHighlight: false,
    readingGuide: false,
    largerTargets: false,
    muteSounds: false,
    captions: false,
    saturation: false,
    hideImages: false,
    invertColors: false,
    smartInvert: false,
    colorFilter: "none",
    voiceSpeed: 1,
    profile: null
  };
  const toggleClasses = {
    dyslexiaFont: "dyslexia-font",
    lineHeight: "line-height",
    letterSpacing: "letter-spacing",
    alignLeft: "align-left",
    readableWidth: "readable-width",
    textMagnifier: "text-magnifier",
    highlightLinks: "highlight-links",
    highlightHeadings: "highlight-headings",
    imageDescriptions: "image-descriptions",
    pauseAnimations: "pause-animations",
    pauseVideos: "pause-videos",
    largeCursor: "large-cursor",
    focusHighlight: "focus-highlight",
    readingGuide: "reading-guide-enabled",
    largerTargets: "larger-targets",
    muteSounds: "mute-sounds",
    captions: "captions",
    saturation: "saturation",
    hideImages: "hide-images",
    invertColors: "invert-colors",
    smartInvert: "smart-invert"
  };
  const profiles = {
    lowVision: {
      label: "Baixa visão",
      settings: { theme: "contrast", textScale: 150, highlightLinks: true, focusHighlight: true }
    },
    dyslexia: {
      label: "Dislexia",
      settings: { dyslexiaFont: true, lineHeight: true, letterSpacing: true, alignLeft: true, readableWidth: true }
    },
    focus: {
      label: "TDAH / foco",
      settings: { pauseAnimations: true, focusHighlight: true, readingGuide: true, highlightLinks: true }
    },
    motor: {
      label: "Deficiência motora",
      settings: { largerTargets: true, largeCursor: true, focusHighlight: true }
    },
    sensory: {
      label: "Sensibilidade a estímulos",
      settings: { theme: "standard", pauseAnimations: true, pauseVideos: true, muteSounds: true }
    }
  };
  const page = document.querySelector("main");
  const launcher = document.querySelector("#a11y-launcher");
  const panel = document.querySelector("#a11y-panel");
  const panelBody = document.querySelector("#a11y-panel-body");
  const closeButton = document.querySelector("#a11y-close");
  const backdrop = document.querySelector("#a11y-backdrop");
  const status = document.querySelector("#a11y-status");
  const textScaleOutput = document.querySelector("#a11y-text-scale");
  const colorFilterSelect = document.querySelector("#a11y-color-filter");
  const voiceSpeedSelect = document.querySelector("#a11y-voice-speed");
  const mapToggle = document.querySelector("#a11y-map-toggle");
  const pageMap = document.querySelector("#a11y-page-map");
  const pageMapList = document.querySelector("#a11y-page-map-list");
  const tooltip = document.querySelector("#a11y-tooltip");
  const readingGuide = document.querySelector("#a11y-reading-guide");
  const speechSupport = document.querySelector("#a11y-speech-support");
  const speechButtons = Array.from(panel.querySelectorAll("[data-speech]"));
  const mediaMuteStates = new WeakMap();
  const trackModeStates = new WeakMap();
  const imageTabStates = new WeakMap();
  const videoPauseHandlers = new WeakSet();
  const inlineFontSizes = new Map();
  let storageUnavailable = false;
  let settings = loadSettings();
  let previousFocus = null;
  let inertStates = [];
  let statusTimer;
  const speechAvailable = "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function";

  function loadSettings() {
    const loaded = { ...defaultSettings };
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (!saved) return loaded;
      const parsed = JSON.parse(saved);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new TypeError("As preferências salvas não têm um formato válido.");
      }

      if (themeNames.includes(parsed.theme)) loaded.theme = parsed.theme;
      if (Number.isFinite(parsed.textScale)) loaded.textScale = Math.min(200, Math.max(80, Math.round(parsed.textScale / 10) * 10));
      Object.keys(toggleClasses).forEach((key) => {
        if (typeof parsed[key] === "boolean") loaded[key] = parsed[key];
      });
      if (colorFilters.includes(parsed.colorFilter)) loaded.colorFilter = parsed.colorFilter;
      if (voiceSpeeds.includes(Number(parsed.voiceSpeed))) loaded.voiceSpeed = Number(parsed.voiceSpeed);
      if (Object.prototype.hasOwnProperty.call(profiles, parsed.profile)) loaded.profile = parsed.profile;
      if (loaded.invertColors) loaded.smartInvert = false;
      return loaded;
    } catch (error) {
      storageUnavailable = true;
      console.error("Não foi possível carregar as preferências de acessibilidade.", error);
      return loaded;
    }
  }

  function announce(message) {
    window.clearTimeout(statusTimer);
    status.textContent = message;
    if (message) {
      statusTimer = window.setTimeout(() => {
        status.textContent = "";
      }, 7000);
    }
  }

  function saveSettings() {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(settings));
      return true;
    } catch (error) {
      storageUnavailable = true;
      console.error("Não foi possível salvar as preferências de acessibilidade.", error);
      announce("O navegador não permitiu salvar as preferências. Elas permanecem ativas até esta página ser fechada.");
      return false;
    }
  }

  function applyTextScale() {
    inlineFontSizes.forEach((fontSize, element) => {
      if (element.isConnected) element.style.fontSize = fontSize;
    });
    if (settings.textScale === 100) return;

    inlineFontSizes.forEach((fontSize, element) => {
      if (!element.isConnected) return;
      const baseSize = Number.parseFloat(window.getComputedStyle(element).fontSize);
      if (Number.isFinite(baseSize)) {
        element.style.fontSize = `${(baseSize * settings.textScale / 100).toFixed(2)}px`;
      }
    });
  }

  function applyImageDescriptions() {
    const images = document.querySelectorAll("img[alt]:not([alt=''])");
    images.forEach((image) => {
      if (settings.imageDescriptions) {
        if (!imageTabStates.has(image)) {
          imageTabStates.set(image, {
            hadTabIndex: image.hasAttribute("tabindex"),
            tabIndex: image.getAttribute("tabindex")
          });
        }
        image.setAttribute("tabindex", "0");
      } else if (imageTabStates.has(image)) {
        const oldState = imageTabStates.get(image);
        if (oldState.hadTabIndex) image.setAttribute("tabindex", oldState.tabIndex);
        else image.removeAttribute("tabindex");
        imageTabStates.delete(image);
      }
    });
  }

  function applyMediaSettings() {
    document.querySelectorAll("audio, video").forEach((media) => {
      if (!mediaMuteStates.has(media)) mediaMuteStates.set(media, media.muted);
      media.muted = settings.muteSounds ? true : mediaMuteStates.get(media);

      if (media instanceof HTMLVideoElement) {
        if (!videoPauseHandlers.has(media)) {
          media.addEventListener("play", () => {
            if (settings.pauseVideos) media.pause();
          });
          videoPauseHandlers.add(media);
        }
        if (settings.pauseVideos) media.pause();
        Array.from(media.textTracks).forEach((track) => {
          if (!trackModeStates.has(track)) trackModeStates.set(track, track.mode);
          const canShowCaptions = track.kind === "captions" || track.kind === "subtitles";
          track.mode = settings.captions && canShowCaptions ? "showing" : trackModeStates.get(track);
        });
      }
    });
  }

  function renderSettings() {
    const root = document.documentElement;
    if (settings.theme === "original") root.removeAttribute("data-a11y-theme");
    else root.setAttribute("data-a11y-theme", settings.theme);

    Object.keys(toggleClasses).forEach((key) => {
      document.body.classList.toggle(`a11y-${toggleClasses[key]}`, settings[key]);
    });
    colorFilters.slice(1).forEach((filterName) => {
      document.body.classList.toggle(`a11y-filter-${filterName}`, settings.colorFilter === filterName);
    });
    document.body.classList.toggle("a11y-panel-open", !panel.hidden);
    launcher.setAttribute("aria-expanded", String(!panel.hidden));

    panel.querySelectorAll("[data-setting]").forEach((button) => {
      button.setAttribute("aria-checked", String(settings[button.dataset.setting]));
    });
    panel.querySelectorAll("[data-profile]").forEach((button) => {
      button.setAttribute("aria-pressed", String(settings.profile === button.dataset.profile));
    });
    panel.querySelectorAll("[data-theme]").forEach((button) => {
      button.setAttribute("aria-pressed", String(settings.theme === button.dataset.theme));
    });
    panel.querySelectorAll("[data-quick-theme]").forEach((button) => {
      button.setAttribute("aria-pressed", String(settings.theme === button.dataset.quickTheme));
    });

    colorFilterSelect.value = settings.colorFilter;
    voiceSpeedSelect.value = String(settings.voiceSpeed);
    textScaleOutput.value = `${settings.textScale}%`;
    textScaleOutput.textContent = `${settings.textScale}%`;
    readingGuide.hidden = !settings.readingGuide;
    applyTextScale();
    applyImageDescriptions();
    applyMediaSettings();
  }

  function commitSettings(message) {
    renderSettings();
    const saved = saveSettings();
    if (message && saved) announce(message);
  }

  function setSetting(key, value) {
    settings[key] = value;
    if (key === "invertColors" && value) settings.smartInvert = false;
    if (key === "smartInvert" && value) settings.invertColors = false;
    settings.profile = null;
    commitSettings("Preferências atualizadas e salvas neste dispositivo.");
  }

  function setTheme(theme) {
    if (!themeNames.includes(theme)) return;
    settings.theme = theme;
    settings.profile = null;
    commitSettings(`Tema ${theme === "original" ? "original" : theme} aplicado.`);
  }

  function setProfile(profileName) {
    if (!Object.prototype.hasOwnProperty.call(profiles, profileName)) return;
    if (settings.profile === profileName) {
      settings = { ...defaultSettings };
      commitSettings("Perfil desativado; configurações padrão restauradas.");
      return;
    }

    settings = { ...defaultSettings, ...profiles[profileName].settings, profile: profileName };
    commitSettings(`Perfil ${profiles[profileName].label} ativado. Você pode personalizar as opções agora.`);
  }

  function updateTextSize(change) {
    settings.textScale = Math.min(200, Math.max(80, settings.textScale + change));
    settings.profile = null;
    commitSettings(`Ampliação do texto: ${settings.textScale}%.`);
  }

  function buildPageMap() {
    pageMapList.replaceChildren();
    const headings = Array.from(page.querySelectorAll("h1, h2, h3"));
    headings.forEach((heading, index) => {
      if (!heading.id) {
        const slug = heading.textContent
          .trim()
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "secao";
        let id = `a11y-${slug}`;
        let suffix = 2;
        while (document.getElementById(id)) {
          id = `a11y-${slug}-${suffix}`;
          suffix += 1;
        }
        heading.id = id;
      }

      const item = document.createElement("li");
      item.classList.toggle("a11y-map-level-3", heading.tagName === "H3");
      const link = document.createElement("a");
      link.href = `#${heading.id}`;
      link.dataset.mapTarget = heading.id;
      link.textContent = heading.textContent.trim() || `Título ${index + 1}`;
      item.append(link);
      pageMapList.append(item);
    });
    pageMap.hidden = false;
    mapToggle.setAttribute("aria-expanded", "true");
    mapToggle.textContent = "Ocultar mapa da página";
  }

  function setPageInert(isInert) {
    if (isInert) {
      inertStates = Array.from(document.body.children)
        .filter((element) => !element.matches(".a11y-backdrop, .a11y-panel, .a11y-tooltip, .a11y-reading-guide, script"))
        .map((element) => {
          const oldState = {
            element,
            inert: element.inert,
            hadAriaHidden: element.hasAttribute("aria-hidden"),
            ariaHidden: element.getAttribute("aria-hidden")
          };
          element.inert = true;
          element.setAttribute("aria-hidden", "true");
          return oldState;
        });
      return;
    }

    inertStates.forEach((oldState) => {
      oldState.element.inert = oldState.inert;
      if (oldState.hadAriaHidden) oldState.element.setAttribute("aria-hidden", oldState.ariaHidden);
      else oldState.element.removeAttribute("aria-hidden");
    });
    inertStates = [];
  }

  function openPanel() {
    if (!panel.hidden) return;
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : launcher;
    panel.hidden = false;
    backdrop.hidden = false;
    document.body.classList.add("a11y-panel-open");
    launcher.setAttribute("aria-expanded", "true");
    setPageInert(true);
    closeButton.focus();
  }

  function closePanel(returnFocus) {
    if (panel.hidden) return;
    panel.hidden = true;
    backdrop.hidden = true;
    document.body.classList.remove("a11y-panel-open");
    launcher.setAttribute("aria-expanded", "false");
    setPageInert(false);
    hideTooltip();
    if (returnFocus !== false && previousFocus && previousFocus.isConnected) previousFocus.focus();
  }

  function hideTooltip() {
    tooltip.hidden = true;
    tooltip.classList.remove("a11y-tooltip--magnifier");
  }

  function showTooltip(text, isMagnifier) {
    if (!text) {
      hideTooltip();
      return;
    }
    tooltip.textContent = text.trim().slice(0, isMagnifier ? 240 : 500);
    tooltip.classList.toggle("a11y-tooltip--magnifier", isMagnifier);
    tooltip.hidden = false;
  }

  function showDescriptionFor(target) {
    if (panel.contains(target)) return;
    if (settings.imageDescriptions && target instanceof HTMLImageElement && target.alt.trim()) {
      showTooltip(target.alt, false);
      return;
    }
    if (!settings.textMagnifier) {
      hideTooltip();
      return;
    }
    const textTarget = target.closest("h1, h2, h3, p, li, a, button, label, figcaption, summary");
    if (textTarget && !panel.contains(textTarget)) showTooltip(textTarget.innerText || textTarget.textContent, true);
  }

  function moveReadingGuide(y) {
    if (!settings.readingGuide || panel.contains(document.activeElement)) return;
    const top = Math.max(0, Math.min(window.innerHeight - 46, y - 22));
    readingGuide.style.top = `${top}px`;
  }

  function headingFocusTarget(heading) {
    const previousTabIndex = heading.getAttribute("tabindex");
    if (previousTabIndex === null) heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
    if (previousTabIndex === null) {
      heading.addEventListener("blur", () => heading.removeAttribute("tabindex"), { once: true });
    }
  }

  function speak(text) {
    const content = text.replace(/\s+/g, " ").trim();
    if (!content) {
      announce("Não há texto para ler.");
      return;
    }
    if (!speechAvailable) {
      announce("A leitura em voz alta não é compatível com este navegador. Use o leitor de tela do sistema.");
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new window.SpeechSynthesisUtterance(content);
      utterance.lang = document.documentElement.lang || "pt-BR";
      utterance.rate = settings.voiceSpeed;
      utterance.onerror = (event) => {
        if (event.error !== "canceled" && event.error !== "interrupted") {
          console.error("Falha na leitura em voz alta.", event.error);
          announce("O navegador não conseguiu iniciar a leitura em voz alta.");
        }
      };
      utterance.onend = () => announce("Leitura concluída.");
      window.speechSynthesis.speak(utterance);
      announce("Leitura em voz alta iniciada.");
    } catch (error) {
      console.error("Falha ao iniciar a leitura em voz alta.", error);
      announce("O navegador não conseguiu iniciar a leitura em voz alta.");
    }
  }

  document.querySelectorAll("body *").forEach((element) => {
    if (!element.closest(".a11y-panel, .a11y-launcher, .a11y-backdrop, .a11y-tooltip, .a11y-reading-guide")) {
      inlineFontSizes.set(element, element.style.fontSize);
    }
  });

  launcher.addEventListener("click", openPanel);
  closeButton.addEventListener("click", () => closePanel(true));
  backdrop.addEventListener("click", () => closePanel(true));

  panel.addEventListener("click", (event) => {
    const settingButton = event.target.closest("[data-setting]");
    if (settingButton) {
      const key = settingButton.dataset.setting;
      setSetting(key, !settings[key]);
      return;
    }

    const profileButton = event.target.closest("[data-profile]");
    if (profileButton) {
      setProfile(profileButton.dataset.profile);
      return;
    }

    const themeButton = event.target.closest("[data-theme], [data-quick-theme]");
    if (themeButton) {
      setTheme(themeButton.dataset.theme || themeButton.dataset.quickTheme);
      return;
    }

    const actionButton = event.target.closest("[data-action]");
    if (actionButton) {
      updateTextSize(actionButton.dataset.action === "increase-text" ? 10 : -10);
      return;
    }

    const speechButton = event.target.closest("[data-speech]");
    if (speechButton) {
      if (speechButton.dataset.speech === "stop") {
        if (speechAvailable) window.speechSynthesis.cancel();
        announce("Leitura interrompida.");
      } else if (speechButton.dataset.speech === "selection") {
        speak(window.getSelection().toString());
      } else if (page) {
        speak(page.innerText);
      }
    }
  });

  colorFilterSelect.addEventListener("change", () => {
    settings.colorFilter = colorFilters.includes(colorFilterSelect.value) ? colorFilterSelect.value : "none";
    settings.profile = null;
    commitSettings("Filtro de cores atualizado.");
  });

  voiceSpeedSelect.addEventListener("change", () => {
    const speed = Number(voiceSpeedSelect.value);
    settings.voiceSpeed = voiceSpeeds.includes(speed) ? speed : 1;
    settings.profile = null;
    commitSettings(`Velocidade da voz ajustada para ${String(settings.voiceSpeed).replace(".", ",")}×.`);
  });

  mapToggle.addEventListener("click", () => {
    if (pageMap.hidden) buildPageMap();
    else {
      pageMap.hidden = true;
      mapToggle.setAttribute("aria-expanded", "false");
      mapToggle.textContent = "Gerar mapa da página";
    }
  });

  pageMap.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-map-target]");
    if (!link) return;
    event.preventDefault();
    const heading = document.getElementById(link.dataset.mapTarget);
    closePanel(false);
    if (!heading) return;
    heading.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start"
    });
    headingFocusTarget(heading);
  });

  panel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closePanel(true);
      return;
    }
    if (event.key !== "Tab") return;

    const focusable = Array.from(panel.querySelectorAll("button:not(:disabled), a[href], select:not(:disabled), [tabindex]:not([tabindex='-1'])"))
      .filter((element) => !element.closest("[hidden]") && element.getAttribute("aria-hidden") !== "true");
    if (!focusable.length) {
      event.preventDefault();
      panel.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !panel.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  });

  panel.querySelector("#a11y-reset").addEventListener("click", () => {
    settings = { ...defaultSettings };
    if (speechAvailable) window.speechSynthesis.cancel();
    pageMap.hidden = true;
    mapToggle.setAttribute("aria-expanded", "false");
    mapToggle.textContent = "Gerar mapa da página";
    commitSettings("Configurações padrão restauradas.");
  });

  document.addEventListener("pointerover", (event) => {
    if (!panel.contains(event.target)) showDescriptionFor(event.target);
  });
  document.addEventListener("pointerout", (event) => {
    const nextTarget = event.relatedTarget instanceof Element ? event.relatedTarget : null;
    if (!nextTarget || (!panel.contains(nextTarget) && !nextTarget.closest("img, h1, h2, h3, p, li, a, button, label, figcaption, summary"))) hideTooltip();
  });
  document.addEventListener("focusin", (event) => {
    if (!panel.contains(event.target)) {
      showDescriptionFor(event.target);
      if (settings.readingGuide) moveReadingGuide(event.target.getBoundingClientRect().top + event.target.getBoundingClientRect().height / 2);
    }
  });
  document.addEventListener("focusout", (event) => {
    if (!panel.contains(event.relatedTarget)) hideTooltip();
  });
  document.addEventListener("pointermove", (event) => {
    if (settings.readingGuide && !panel.contains(event.target)) moveReadingGuide(event.clientY);
  }, { passive: true });

  const mediaObserver = new MutationObserver(() => {
    if (settings.muteSounds || settings.pauseVideos || settings.captions) applyMediaSettings();
    if (settings.imageDescriptions) applyImageDescriptions();
  });
  mediaObserver.observe(document.body, { childList: true, subtree: true });
  window.addEventListener("resize", () => {
    if (settings.textScale !== 100) applyTextScale();
  }, { passive: true });

  speechButtons.forEach((button) => {
    button.disabled = !speechAvailable;
    if (!speechAvailable) button.setAttribute("aria-disabled", "true");
  });
  speechSupport.textContent = speechAvailable
    ? "A leitura usa a voz disponível no navegador e pode variar conforme o dispositivo."
    : "Este navegador não oferece SpeechSynthesis. Use o leitor de tela do sistema.";

  renderSettings();
  if (storageUnavailable) announce("As preferências salvas não puderam ser lidas; as configurações padrão foram carregadas.");
})();
