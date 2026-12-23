/* Gestão Estética Pro - service worker
   O aplicativo usa a versão guardada no aparelho.
   Quando sai uma versão nova, ele só avisa ("Atualização disponível").
   A versão nova só é baixada quando a pessoa clica em "Atualizar agora".
   IMPORTANTE: a cada publicação, troque o número em VERSAO_APP abaixo. */
const VERSAO_APP = "2026-12-23-v45";
const CACHE_NAME = "gestao-estetica-pro-" + VERSAO_APP;
const ARQUIVOS_PEQUENOS = [
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-512.png"
];

self.addEventListener("install", event => {
  /* Não baixa a tela do sistema aqui (ela é grande). Só os ícones. */
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ARQUIVOS_PEQUENOS.map(u => new Request(u, { cache: "reload" }))))
      .catch(() => {})
  );
});

self.addEventListener("message", event => {
  if (event.data === "ATUALIZAR_AGORA") self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

function ehTelaDoSistema(request, url) {
  return request.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html");
}

function buscarTelaNova() {
  return fetch("./index.html", { cache: "no-store", credentials: "same-origin" })
    .then(response => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put("./index.html", copy));
      }
      return response;
    });
}

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  /* página que o paciente abre pelo link de confirmação: sempre direto da internet, nunca a tela do sistema */
  if (url.pathname.endsWith("/confirmar.html") || url.pathname.endsWith("/ficha.html")) return;

  if (ehTelaDoSistema(event.request, url)) {
    event.respondWith(
      caches.open(CACHE_NAME)
        .then(cache => cache.match("./index.html"))
        .then(cached => cached || buscarTelaNova())
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match("./index.html"));
    })
  );
});
