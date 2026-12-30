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

  // The local server (launcher.py) checks and downloads new versions from the internet.
  // Resolves to null when the app is served by something else, such as a website.
  async function launcher(action) {
    if (location.hostname !== "localhost") return null;
    const res = await fetch("/__op/" + action, { method: "POST", headers: { "X-Offline-Programmer": "1" } });
    if (res.status === 404 || res.status === 405 || res.status === 501) return null;
    if (!res.ok) throw new Error("update: " + res.status);
    return res.json();
  }

  // Returns { status: "offline" | "latest" | "available" | "error", version? }
  async function check() {
    if (!navigator.onLine) return { status: "offline" };
    try {
      const info = await launcher("check-update") ||
        await (await fetch(window.APP_CONFIG.UPDATE_URL + "?t=" + Date.now(), { cache: "no-store" })).json();
      // The service worker answers {} when the server is unreachable: that is not "latest".
      if (!info.version) return { status: "error" };
      await DB.setSetting("lastUpdateCheck", Date.now());
      if (newer(info.version, window.APP_CONFIG.APP_VERSION)) {
        pending = info;
        return { status: "available", version: info.version, notes: info.notes };
      }
      return { status: "latest" };
    } catch (e) {
      return { status: "error" };
    }
  }

  // Downloads and starts the new version; the page reloads by itself. Returns false when it failed.
  async function apply() {
    if (Updater._applying) return true;
    Updater._applying = true;
    toast(t("updateLoading"));
    try {
      const done = await launcher("install-update");
      if (done) {
        // GitHub can publish version.json a little earlier than the archive: without this check
        // the page would reload and download the same version again and again.
        if (!newer(done.version, window.APP_CONFIG.APP_VERSION)) throw new Error("not published yet");
        // The new files are on this computer now; the new service worker starts at once and reloads the page.
        if (registration) await registration.update();
        const sw = registration && (registration.installing || registration.waiting);
        if (!sw) location.reload();
        else sw.addEventListener("statechange", () => { if (sw.state === "redundant") failed(); });
        return true;
      }
    } catch (e) { failed(); return false; }
    await applyFromSite();
    return true;
  }

  function failed() { Updater._applying = false; toast(t("updateFailed")); }

  async function applyFromSite() {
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
    if (mode === "auto") { apply(); }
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
