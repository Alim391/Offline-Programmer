// Local database on top of IndexedDB. Created automatically on first launch.
// Stores: profile (single record), progress (per lesson), activity (log), settings (key/value).
(function () {
  const DB_NAME = "offline-programmer";
  const DB_VERSION = 1;
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("profile")) db.createObjectStore("profile", { keyPath: "id" });
        if (!db.objectStoreNames.contains("progress")) {
          const s = db.createObjectStore("progress", { keyPath: "lessonId" });
          s.createIndex("courseId", "courseId");
        }
        if (!db.objectStoreNames.contains("activity")) {
          const a = db.createObjectStore("activity", { keyPath: "id", autoIncrement: true });
          a.createIndex("ts", "ts");
        }
        if (!db.objectStoreNames.contains("settings")) db.createObjectStore("settings", { keyPath: "key" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function tx(store, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const s = t.objectStore(store);
      let result;
      Promise.resolve(fn(s)).then((r) => { result = r; });
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }
  const wrap = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

  const DB = {
    open,
    async getProfile() { return tx("profile", "readonly", (s) => wrap(s.get("me"))); },
    async saveProfile(p) { return tx("profile", "readwrite", (s) => wrap(s.put({ ...p, id: "me" }))); },

    async getProgress(lessonId) { return tx("progress", "readonly", (s) => wrap(s.get(lessonId))); },
    async allProgress() { return tx("progress", "readonly", (s) => wrap(s.getAll())); },
    async saveProgress(rec) { return tx("progress", "readwrite", (s) => wrap(s.put(rec))); },

    async log(type, data) {
      return tx("activity", "readwrite", (s) => wrap(s.add({ type, data: data || {}, ts: Date.now() })));
    },
    async activity(limit) {
      const all = await tx("activity", "readonly", (s) => wrap(s.getAll()));
      all.sort((a, b) => b.ts - a.ts);
      return limit ? all.slice(0, limit) : all;
    },

    async getSetting(key, def) {
      const r = await tx("settings", "readonly", (s) => wrap(s.get(key)));
      return r ? r.value : def;
    },
    async setSetting(key, value) { return tx("settings", "readwrite", (s) => wrap(s.put({ key, value }))); },

    async resetAll() {
      for (const st of ["profile", "progress", "activity", "settings"]) {
        await tx(st, "readwrite", (s) => wrap(s.clear()));
      }
    }
  };
  window.DB = DB;
})();
