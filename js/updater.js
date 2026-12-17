// Update checker. Modes: "auto" (install silently when online), "manual" (show a banner), "never".
(function () {
  let registration = null;
  let pending = null;

  function newer(a, b) {
    const pa = String(a).split(".").map(Number), pb = String(b).split(".").map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const x = pa[i] || 0, y = pb[i] || 0;
      if (x !== y) return x > y;
    }
    return false;
  }

  async function registerSW() {
    if (!("serviceWorker" in navigator) || location.protocol === "file:") return null;
    try {
      registration = await navigator.serviceWorker.register("sw.js");
      let reloading = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (reloading || !Updater._applying) return;
        reloading = true; location.reload();
      });
    } catch (e) { console.warn("SW registration failed", e); }
    return registration;
  }

  // Returns { status: "offline" | "latest" | "available" | "error", version? }
  async function check() {
    if (!navigator.onLine) return { status: "offline" };
    try {
      const res = await fetch(window.APP_CONFIG.UPDATE_URL + "?t=" + Date.now(), { cache: "no-store" });
      const info = await res.json();
      await DB.setSetting("lastUpdateCheck", Date.now());
      if (info.version && newer(info.version, window.APP_CONFIG.APP_VERSION)) {
        pending = info;
        return { status: "available", version: info.version, notes: info.notes };
      }
      return { status: "latest" };
    } catch (e) {
      return { status: "error" };
    }
  }

  async function apply() {
    Updater._applying = true;
    if (!registration) { location.reload(); return; }
    // 1) re-download all files into the cache
    const ctrl = navigator.serviceWorker.controller;
    if (ctrl) {
      await new Promise((resolve) => {
        const done = (e) => { if (e.data === "refreshed") { navigator.serviceWorker.removeEventListener("message", done); resolve(); } };
        navigator.serviceWorker.addEventListener("message", done);
        ctrl.postMessage("refresh");
        setTimeout(resolve, 15000);
      });
    }
    // 2) pick up a new service worker if one was published
    try { await registration.update(); } catch (_) {}
    const waiting = registration.waiting || registration.installing;
    if (waiting) {
      waiting.postMessage("skipWaiting");
      setTimeout(() => location.reload(), 4000);
    } else {
      location.reload();
    }
  }

  async function auto() {
    const mode = await DB.getSetting("updateMode", "manual");
    if (mode === "never") return;
    const r = await check();
    if (r.status !== "available") return;
    if (mode === "auto") { toast(t("updateAvailable") + " " + r.version + " …"); apply(); }
    else showBanner();
  }

  function showBanner() {
    const b = document.getElementById("update-banner");
    b.classList.remove("hidden");
    document.getElementById("update-now").onclick = () => { b.classList.add("hidden"); apply(); };
    document.getElementById("update-later").onclick = () => b.classList.add("hidden");
  }

  function toast(msg) { window.App && App.toast(msg); }

  const Updater = { registerSW, check, apply, auto, showBanner, get pending() { return pending; }, _applying: false };
  window.Updater = Updater;

  window.addEventListener("online", () => auto());
})();
