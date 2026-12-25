/* Utilora Game SDK v1. Runs inside the sandboxed game frame. */
(function () {
  "use strict";
  var V = 1;
  var host = null; // { origin, session }
  var queue = [];
  function post(type, payload) {
    if (!host) return queue.push([type, payload]);
    window.parent.postMessage(
      { utilora: V, type: type, session: host.session, payload: payload || {} },
      host.origin,
    );
  }
  window.addEventListener("message", function (event) {
    var data = event.data;
    if (event.source !== window.parent || !data || data.utilora !== V) return;
    if (data.type === "init" && !host && typeof data.session === "string") {
      host = { origin: event.origin, session: data.session };
      // Invite links should point at the site page, not at this frame.
      if (typeof data.shareUrl === "string")
        window.UtiloraShare = data.shareUrl;
      queue.splice(0).forEach(function (m) {
        post(m[0], m[1]);
      });
      return;
    }
    if (!host || event.origin !== host.origin || data.session !== host.session)
      return;
    if (data.type === "focus") window.focus();
  });
  function readBest() {
    var key = document.documentElement.getAttribute("data-utilora-best");
    if (!key) return null;
    try {
      var n = Number(JSON.parse(localStorage.getItem(key)));
      return isFinite(n) && n > 0 ? n : null;
    } catch {
      return null;
    }
  }
  var lastBest = readBest(); // only report improvements made now
  setInterval(function () {
    var best = readBest();
    if (best !== null && best !== lastBest) {
      lastBest = best;
      post("highscore", { score: best });
    }
  }, 1500);
  window.addEventListener("error", function (e) {
    post("error", { message: String(e.message || "error").slice(0, 200) });
  });
  window.Utilora = { version: V, emit: post };
  // Visited games keep working offline.
  if (navigator.serviceWorker && document.currentScript)
    navigator.serviceWorker
      .register(new URL("../sw.js", document.currentScript.src))
      .catch(function () {});
  window.addEventListener("load", function () {
    post("ready");
  });
})();
