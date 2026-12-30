// Global app configuration.
// APP_VERSION must match "version" in version.json and CACHE_VERSION in sw.js when you ship.
window.APP_CONFIG = {
  APP_VERSION: "0.12.0",
  // Where the app looks for updates when online. A relative path works when the app
  // is served from the same host that publishes new versions.
  UPDATE_URL: "version.json",
  // Lesson is passed when the quiz score is at least this many correct answers out of 10.
  PASS_SCORE: 7,
  DEFAULT_LANG: "ru"
};
