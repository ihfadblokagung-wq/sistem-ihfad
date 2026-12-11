/* Service worker Sistem Informasi Santri IHFAD: aplikasi tetap bisa dibuka tanpa internet.
   Ganti VERSI setiap kali Anda mengubah file aplikasi agar semua perangkat memuat yang terbaru. */
const VERSI = 'ihfad-v1';
const INTI = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/favicon-32.png'];
const CDN = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(INTI); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== VERSI; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function simpan(req, res) {
  if (res && (res.ok || res.type === 'opaque')) { var salinan = res.clone(); caches.open(VERSI).then(function (c) { c.put(req, salinan); }); }
  return res;
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;                 // simpan data ke Google Sheets tidak pernah disentuh
  var url = new URL(req.url);

  if (url.origin === location.origin) {             // file aplikasi: utamakan versi terbaru, cadangan dari cache
    e.respondWith(
      new Promise(function (ok, gagal) {
        var t = setTimeout(gagal, 4500);
        fetch(req).then(function (r) { clearTimeout(t); ok(r); }, function (er) { clearTimeout(t); gagal(er); });
      }).then(function (r) { return simpan(req, r); }).catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (c) {
          return c || (req.mode === 'navigate' ? caches.match('index.html') : Response.error());
        });
      })
    );
    return;
  }

  if (CDN.indexOf(url.hostname) >= 0) {             // pustaka dan font: cepat dari cache, diperbarui di belakang
    e.respondWith(caches.match(req).then(function (c) {
      var jaringan = fetch(req).then(function (r) { return simpan(req, r); }).catch(function () { return c; });
      return c || jaringan;
    }));
  }
  // permintaan lain (misalnya Google Apps Script) dilewatkan apa adanya
});
