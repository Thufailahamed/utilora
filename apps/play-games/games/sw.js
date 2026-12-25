/* Network first, cache as the offline fallback: online players never see stale files. */
var CACHE = "utilora-play-1";
self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (
    request.method !== "GET" ||
    new URL(request.url).origin !== location.origin
  )
    return;
  event.respondWith(
    fetch(request).then(
      function (response) {
        if (response.ok) {
          var copy = response.clone();
          caches.open(CACHE).then(function (c) {
            c.put(request, copy);
          });
        }
        return response;
      },
      function () {
        return caches
          .match(request, { ignoreSearch: true })
          .then(function (hit) {
            return hit || Response.error();
          });
      },
    ),
  );
});
