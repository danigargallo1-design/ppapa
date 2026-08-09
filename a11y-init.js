/**
 * Aplica las preferencias de accesibilidad guardadas antes del primer
 * pintado para evitar parpadeos. Se carga de forma síncrona y pesa < 1 KB.
 */
(function () {
  "use strict";
  try {
    var raw = localStorage.getItem("cra_a11y_prefs_v1");
    if (!raw) return;
    var prefs = JSON.parse(raw);
    var root = document.documentElement;
    var step = Math.min(4, Math.max(0, parseInt(prefs.fontStep, 10) || 1));
    root.classList.add("a11y-fs-" + step);
    if (prefs.contrast) root.classList.add("a11y-contrast");
    if (prefs.reduceMotion) root.classList.add("a11y-no-anim");
    if (prefs.highlightLinks) root.classList.add("a11y-links");
  } catch (error) {
    /* sin preferencias guardadas: se usa la configuración por defecto */
  }
})();
