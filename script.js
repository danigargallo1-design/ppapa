/**
 * Nafra Fisioterapia — scripts del sitio.
 *
 * Módulos: cabecera, navegación móvil, animaciones de entrada, FAQ,
 * formulario de contacto (WhatsApp), consentimiento de cookies y panel
 * de accesibilidad. Sin dependencias externas.
 */
(function () {
  "use strict";

  /* ------------------------------------------------------------------ *
   * Utilidades
   * ------------------------------------------------------------------ */

  const $ = (selector, scope) => (scope || document).querySelector(selector);
  const $$ = (selector, scope) => Array.from((scope || document).querySelectorAll(selector));

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

  /** Mantiene el foco dentro de un contenedor mientras está abierto. */
  function trapFocus(container, event) {
    const items = $$(FOCUSABLE, container).filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const lockScroll = (locked) => document.body.classList.toggle("has-scroll-lock", locked);

  /* ------------------------------------------------------------------ *
   * Cabecera y botón "volver arriba" (un único listener de scroll)
   * ------------------------------------------------------------------ */

  function initScrollUi() {
    const header = $("#site-header");
    const scrollTop = $("#scroll-top");
    if (!header && !scrollTop) return;

    let ticking = false;

    const update = () => {
      const y = window.scrollY;
      if (header) header.classList.toggle("is-scrolled", y > 20);
      if (scrollTop) scrollTop.classList.toggle("is-visible", y > 400);
      ticking = false;
    };

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    update();

    if (scrollTop) {
      scrollTop.addEventListener("click", () => {
        window.scrollTo({
          top: 0,
          behavior: prefersReducedMotion() || document.documentElement.classList.contains("a11y-no-anim") ? "auto" : "smooth",
        });
      });
    }
  }

  /* ------------------------------------------------------------------ *
   * Navegación móvil
   * ------------------------------------------------------------------ */

  function initMobileNav() {
    const toggle = $("#nav-toggle");
    const nav = $("#mobile-nav");
    if (!toggle || !nav) return;

    const setState = (open) => {
      nav.classList.toggle("is-open", open);
      toggle.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
      nav.setAttribute("aria-hidden", String(!open));
    };

    setState(false);
    toggle.addEventListener("click", () => setState(!nav.classList.contains("is-open")));
    nav.addEventListener("click", (event) => {
      if (event.target.closest("a")) setState(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && nav.classList.contains("is-open")) {
        setState(false);
        toggle.focus();
      }
    });
  }

  /* ------------------------------------------------------------------ *
   * Animaciones de entrada
   * ------------------------------------------------------------------ */

  function initReveal() {
    const items = $$(".reveal");
    if (!items.length) return;

    const showAll = () => items.forEach((el) => el.classList.add("is-in"));

    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      showAll();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -60px 0px" },
    );

    items.forEach((el) => observer.observe(el));
  }

  /* ------------------------------------------------------------------ *
   * FAQ: solo una respuesta abierta a la vez
   * ------------------------------------------------------------------ */

  function initFaq() {
    const list = $(".faq-list[data-faq]");
    if (!list) return;

    const rows = Array.from(list.querySelectorAll(".faq-row"));
    if (!rows.length) return;

    const entries = rows.map((row) => ({
      row,
      trigger: row.querySelector(".faq-row__trigger"),
      panel: row.querySelector(".faq-row__panel"),
      timer: 0,
    }));

    // Sin JS las respuestas quedan visibles; con JS pasamos a estado cerrado.
    entries.forEach((entry) => {
      entry.panel.hidden = true;
    });

    let openEntry = null;

    function close(entry) {
      entry.row.classList.remove("is-open");
      entry.trigger.setAttribute("aria-expanded", "false");
      window.clearTimeout(entry.timer);
      entry.timer = window.setTimeout(() => {
        if (!entry.row.classList.contains("is-open")) entry.panel.hidden = true;
      }, 360);
    }

    function open(entry) {
      window.clearTimeout(entry.timer);
      entry.panel.hidden = false;
      entry.trigger.setAttribute("aria-expanded", "true");
      // Un frame para que la transición de grid-template-rows arranque.
      window.requestAnimationFrame(() => {
        entry.row.classList.add("is-open");
      });
    }

    function setFocus(entry) {
      entries.forEach((other) => {
        other.row.classList.toggle("is-hidden", Boolean(entry) && other !== entry);
      });
    }

    entries.forEach((entry) => {
      entry.trigger.addEventListener("click", () => {
        if (openEntry === entry) {
          close(entry);
          openEntry = null;
          setFocus(null);
          return;
        }
        if (openEntry) close(openEntry);
        openEntry = entry;
        setFocus(entry);
        open(entry);
      });
    });
  }

  /* ------------------------------------------------------------------ *
   * Formulario de contacto → WhatsApp (validación y saneamiento)
   * ------------------------------------------------------------------ */

  const WHATSAPP_NUMBER = "34976974975";

  /** Elimina caracteres de control y recorta a una longitud máxima. */
  function sanitize(value, maxLength) {
    return String(value || "")
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u001f\u007f-\u009f]+/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim()
      .slice(0, maxLength);
  }

  function initContactForm() {
    const form = $("#contact-form");
    if (!form) return;

    const status = $("#form-status");
    const say = (message) => {
      if (status) status.textContent = message;
    };

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      const name = sanitize(form.elements.nombre.value, 80);
      const phone = sanitize(form.elements.telefono.value, 25).replace(/[^\d+\s().-]/g, "");
      const reason = sanitize(form.elements.motivo.value, 600);

      if (name.length < 2) {
        say("Indica tu nombre para poder atenderte.");
        form.elements.nombre.focus();
        return;
      }
      if (phone.replace(/\D/g, "").length < 9) {
        say("Revisa el teléfono: debe tener al menos 9 dígitos.");
        form.elements.telefono.focus();
        return;
      }
      if (reason.length < 5) {
        say("Cuéntanos brevemente el motivo de la consulta.");
        form.elements.motivo.focus();
        return;
      }

      const message =
        "Hola, me gustaría pedir una cita de fisioterapia.\n\n" +
        "Nombre: " + name + "\n" +
        "Teléfono: " + phone + "\n" +
        "Motivo: " + reason;

      say("Abriendo WhatsApp para enviar tu solicitud…");
      window.open(
        "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(message),
        "_blank",
        "noopener,noreferrer",
      );
    });
  }

  /* ------------------------------------------------------------------ *
   * Consentimiento de cookies
   * ------------------------------------------------------------------ */

  const CONSENT_KEY = "cfz_cookie_consent_v2";

  const cookies = (() => {
    const read = () => {
      try {
        const raw = localStorage.getItem(CONSENT_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (error) {
        return null;
      }
    };

    const clearNonEssentialCookies = () => {
      const keep = [CONSENT_KEY];
      const hosts = [location.hostname, "." + location.hostname];
      const paths = ["/", location.pathname];

      document.cookie.split(";").forEach((entry) => {
        const name = entry.split("=")[0].trim();
        if (!name || keep.indexOf(name) !== -1) return;
        hosts.forEach((host) => {
          paths.forEach((path) => {
            document.cookie =
              name + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=" + path + "; domain=" + host;
          });
        });
        document.cookie = name + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
      });
    };

    const apply = (consent) => {
      if (!consent || !consent.analitica || !consent.marketing) clearNonEssentialCookies();
    };

    const save = (consent) => {
      consent.timestamp = new Date().toISOString();
      try {
        localStorage.setItem(CONSENT_KEY, JSON.stringify(consent));
      } catch (error) {
        /* almacenamiento no disponible: la preferencia solo aplica a esta visita */
      }
      apply(consent);
    };

    const clear = () => {
      try {
        localStorage.removeItem(CONSENT_KEY);
      } catch (error) {
        /* nada que limpiar */
      }
    };

    return { read, save, clear, apply };
  })();

  function initCookies() {
    const banner = $("#cookie-banner");
    const modal = $("#cookie-modal");
    const analytics = modal ? $("#cookie-cat-analitica", modal) : null;
    const marketing = modal ? $("#cookie-cat-marketing", modal) : null;
    let lastFocused = null;

    const hideBanner = () => {
      if (banner) banner.classList.remove("is-visible");
      document.body.classList.remove("has-cookie-banner");
      document.documentElement.style.removeProperty("--cookie-offset");
    };
    const showBanner = () => {
      if (!banner) return;
      banner.classList.add("is-visible");
      document.body.classList.add("has-cookie-banner");
      requestAnimationFrame(() => {
        const height = Math.round(banner.getBoundingClientRect().height);
        document.documentElement.style.setProperty("--cookie-offset", height + 16 + "px");
      });
    };



    const openModal = () => {
      if (!modal) return;
      const consent = cookies.read() || { necesarias: true, analitica: false, marketing: false };
      if (analytics) analytics.checked = !!consent.analitica;
      if (marketing) marketing.checked = !!consent.marketing;
      lastFocused = document.activeElement;
      modal.classList.add("is-open");
      lockScroll(true);
      const first = $(FOCUSABLE, modal);
      if (first) first.focus();
    };

    const closeModal = () => {
      if (!modal) return;
      modal.classList.remove("is-open");
      lockScroll(false);
      if (lastFocused && lastFocused.focus) lastFocused.focus();
    };

    const decide = (analiticaAllowed, marketingAllowed) => {
      cookies.save({ necesarias: true, analitica: analiticaAllowed, marketing: marketingAllowed });
      closeModal();
      hideBanner();
    };

    window.CFZCookies = {
      open: openModal,
      openSettings: openModal,
      reset: () => {
        cookies.clear();
        showBanner();
      },
    };

    const stored = cookies.read();
    if (stored) {
      cookies.apply(stored);
    } else if (banner) {
      window.setTimeout(showBanner, 400);
    }

    const on = (selector, handler) => {
      const el = $(selector);
      if (el) el.addEventListener("click", handler);
    };

    on("#cookie-accept", () => decide(true, true));
    on("#cookie-reject", () => decide(false, false));
    on("#cookie-configure", openModal);
    on("#cookie-modal-accept", () => decide(true, true));
    on("#cookie-modal-reject", () => decide(false, false));
    on("#cookie-modal-close", closeModal);
    on("#cookie-save", () =>
      decide(!!(analytics && analytics.checked), !!(marketing && marketing.checked)),
    );

    if (modal) {
      modal.addEventListener("click", (event) => {
        if (event.target === modal) closeModal();
      });
      modal.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeModal();
        else if (event.key === "Tab") trapFocus(modal, event);
      });
    }

    $$("[data-cookie-manage]").forEach((el) =>
      el.addEventListener("click", (event) => {
        event.preventDefault();
        openModal();
      }),
    );
  }

  /* ------------------------------------------------------------------ *
   * Panel de accesibilidad
   * ------------------------------------------------------------------ */

  const A11Y_KEY = "cra_a11y_prefs_v1";
  const FONT_STEPS = 5; // clases a11y-fs-0 … a11y-fs-4 (índice 1 = tamaño por defecto)
  const DEFAULT_PREFS = { fontStep: 1, contrast: false, reduceMotion: false, highlightLinks: false };

  function readPrefs() {
    try {
      const raw = localStorage.getItem(A11Y_KEY);
      if (!raw) return Object.assign({}, DEFAULT_PREFS);
      const parsed = JSON.parse(raw);
      return {
        fontStep: Math.min(FONT_STEPS - 1, Math.max(0, parseInt(parsed.fontStep, 10) || 1)),
        contrast: !!parsed.contrast,
        reduceMotion: !!parsed.reduceMotion,
        highlightLinks: !!parsed.highlightLinks,
      };
    } catch (error) {
      return Object.assign({}, DEFAULT_PREFS);
    }
  }

  function applyPrefs(prefs) {
    const root = document.documentElement;
    for (let i = 0; i < FONT_STEPS; i += 1) root.classList.remove("a11y-fs-" + i);
    root.classList.add("a11y-fs-" + prefs.fontStep);
    root.classList.toggle("a11y-contrast", prefs.contrast);
    root.classList.toggle("a11y-no-anim", prefs.reduceMotion);
    root.classList.toggle("a11y-links", prefs.highlightLinks);
  }

  function initAccessibility() {
    const fab = $("#a11y-fab");
    const panel = $("#a11y-panel");
    if (!fab || !panel) return;

    const live = $("#a11y-live");
    const announce = (message) => {
      if (live) live.textContent = message;
    };

    let prefs = readPrefs();

    const persist = () => {
      try {
        localStorage.setItem(A11Y_KEY, JSON.stringify(prefs));
      } catch (error) {
        /* almacenamiento no disponible */
      }
    };

    const syncButtons = () => {
      $$("[data-a11y-toggle]", panel).forEach((button) => {
        button.setAttribute("aria-pressed", String(!!prefs[button.dataset.a11yToggle]));
      });
      const label = $("#a11y-font-value");
      if (label) label.textContent = Math.round(90 + prefs.fontStep * 10) + "%";
    };

    const commit = (message) => {
      applyPrefs(prefs);
      persist();
      syncButtons();
      if (message) announce(message);
    };

    const setOpen = (open) => {
      panel.hidden = !open;
      fab.setAttribute("aria-expanded", String(open));
      if (open) {
        const first = $(FOCUSABLE, panel);
        if (first) first.focus();
      }
    };

    applyPrefs(prefs);
    syncButtons();
    setOpen(false);

    fab.addEventListener("click", () => setOpen(panel.hidden));

    panel.addEventListener("click", (event) => {
      const target = event.target.closest("[data-a11y-toggle], [data-a11y-action]");
      if (!target) return;

      if (target.dataset.a11yToggle) {
        const key = target.dataset.a11yToggle;
        prefs[key] = !prefs[key];
        const names = {
          contrast: "Alto contraste",
          reduceMotion: "Animaciones reducidas",
          highlightLinks: "Enlaces resaltados",
        };
        commit(names[key] + (prefs[key] ? " activado" : " desactivado"));
        return;
      }

      const action = target.dataset.a11yAction;
      if (action === "font-up" && prefs.fontStep < FONT_STEPS - 1) {
        prefs.fontStep += 1;
        commit("Texto más grande");
      } else if (action === "font-down" && prefs.fontStep > 0) {
        prefs.fontStep -= 1;
        commit("Texto más pequeño");
      } else if (action === "reset") {
        prefs = Object.assign({}, DEFAULT_PREFS);
        commit("Ajustes de accesibilidad restablecidos");
      } else if (action === "close") {
        setOpen(false);
        fab.focus();
      }
    });

    panel.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        fab.focus();
      } else if (event.key === "Tab") {
        trapFocus(panel, event);
      }
    });

    document.addEventListener("click", (event) => {
      if (panel.hidden) return;
      if (!panel.contains(event.target) && !fab.contains(event.target)) setOpen(false);
    });
  }


  /* ------------------------------------------------------------------ *
   * Quiénes somos · carrusel y anclaje exacto bajo la cabecera
   * ------------------------------------------------------------------ */

  function initQuienesSomos() {
    const section = document.getElementById("quienes-somos");
    if (!section) return;

    /* -- Anclaje: encuadrar la sección justo bajo la cabecera fija -- */
    const headerHeight = () => {
      const header = document.getElementById("site-header");
      if (!header) return 0;
      /* Tras desplazarse, la cabecera adopta su altura compacta: usamos esa
         medida para que la sección quede encuadrada sin saltos. */
      const compact = parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue("--h-height-min"),
      );
      const current = header.getBoundingClientRect().height;
      return Math.round(Number.isFinite(compact) && compact > 0 ? Math.min(compact, current) : current);
    };

    document.querySelectorAll('a[href="#quienes-somos"]').forEach((link) => {
      link.addEventListener("click", (event) => {
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        const top = Math.max(0, section.getBoundingClientRect().top + window.pageYOffset - headerHeight());
        window.scrollTo({
          top,
          behavior: prefersReducedMotion() ? "auto" : "smooth",
        });
        if (history.replaceState) history.replaceState(null, "", "#quienes-somos");
      });
    });

    /* -- Carrusel -- */
    const root = section.querySelector("[data-qs-carousel]");
    const track = section.querySelector("[data-qs-track]");
    if (!root || !track) return;

    const slides = Array.from(track.children);
    const dots = Array.from(section.querySelectorAll("[data-qs-dot]"));
    const status = section.querySelector("[data-qs-status]");
    const prev = section.querySelector("[data-qs-prev]");
    const next = section.querySelector("[data-qs-next]");
    if (slides.length < 2) return;

    let index = 0;

    const render = () => {
      slides.forEach((slide, i) => {
        const active = i === index;
        slide.classList.toggle("is-active", active);
        if (active) slide.removeAttribute("aria-hidden");
        else slide.setAttribute("aria-hidden", "true");
      });
      dots.forEach((dot, i) => {
        const active = i === index;
        dot.classList.toggle("is-active", active);
        if (active) dot.setAttribute("aria-current", "true");
        else dot.removeAttribute("aria-current");
      });
      if (status) status.textContent = "Fotografía " + (index + 1) + " de " + slides.length;
    };

    const go = (i) => {
      index = (i + slides.length) % slides.length;
      render();
    };

    if (prev) prev.addEventListener("click", () => go(index - 1));
    if (next) next.addEventListener("click", () => go(index + 1));
    dots.forEach((dot, i) => dot.addEventListener("click", () => go(i)));

    root.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        go(index - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        go(index + 1);
      }
    });

    render();
  }

  /* ------------------------------------------------------------------ *
   * Arranque
   * ------------------------------------------------------------------ */

  function init() {
    const year = $("#year");
    if (year) year.textContent = String(new Date().getFullYear());

    initScrollUi();
    initMobileNav();
    initReveal();
    initQuienesSomos();
    initFaq();
    initContactForm();
    initCookies();
    initAccessibility();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
