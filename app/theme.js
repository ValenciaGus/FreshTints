// Both routes inline this in the head so the correct theme is ready at first paint.
(() => {
  const root = document.documentElement;
  const key = "fresh-tints.theme";
  const system = matchMedia("(prefers-color-scheme: dark)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const bar = document.querySelector('meta[name="theme-color"]');
  let preference, fade;

  function apply() {
    const theme = preference || (system.matches ? "dark" : "light");
    root.dataset.theme = theme;
    if (bar) bar.content = theme === "dark" ? "#091321" : "#f3f7fe";
  }
  function sync() {
    try {
      const value = localStorage.getItem(key);
      preference = value === "dark" || value === "light" ? value : null;
    } catch { /* Keep this tab usable if storage is unavailable. */ }
    apply();
  }
  sync();
  system.addEventListener("change", () => { if (!preference) apply(); });
  addEventListener("storage", e => { if (!e.key || e.key === key) sync(); });
  addEventListener("pageshow", e => { if (e.persisted) sync(); });
  document.addEventListener("click", e => {
    const toggle = e.target.closest?.(".theme-toggle");
    if (!toggle) return;
    preference = (preference || root.dataset.theme) === "dark" ? "light" : "dark";
    try { localStorage.setItem(key, preference); } catch {}
    // ink.js spills the new theme from the switch where the browser supports it.
    if (window.inkSwap && !reduced.matches) return window.inkSwap(toggle, apply);
    apply();
    fade?.cancel();
    if (!reduced.matches && document.body.animate) {
      fade = document.body.animate([{opacity:.8}, {opacity:1}], {duration:230,easing:"ease-out"});
    }
  });
})();
