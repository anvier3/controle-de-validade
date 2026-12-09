/* Controle de Validade — Service Worker
   Cache básico do app (app shell) para funcionar offline.
   Coloque este arquivo na mesma pasta do index.html (raiz do site). */
"use strict";

var CACHE_NAME = "controle-validade-v2";

/* Arquivos do app, relativos à pasta deste service worker.
   Cada um é tentado individualmente: se algum não existir neste
   endereço, os demais continuam sendo guardados. */
var PRECACHE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "../index.html"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(
        PRECACHE.map(function (url) {
          return cache.add(url).catch(function () { /* segue sem este arquivo */ });
        })
      );
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key !== CACHE_NAME) return caches.delete(key);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;

  /* Navegação (abrir o app): rede primeiro; sem internet, usa o cache. */
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then(function (response) {
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put("./index.html", copy); });
        return response;
      }).catch(function () {
        return caches.match("./index.html").then(function (cached) {
          return cached || caches.match("../index.html") || caches.match("./");
        });
      })
    );
    return;
  }

  /* Demais arquivos do próprio site: cache primeiro, rede depois,
     guardando no cache o que for baixado. Sites externos (ex.: Open
     Food Facts) passam direto pela rede. */
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request).then(function (cached) {
      var network = fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function () { return cached; });
      return cached || network;
    })
  );
});
