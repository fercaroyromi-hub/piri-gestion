/* Service worker de Pirí Gestión 3.0
   - Guarda SOLO los archivos de la app (para abrir sin conexión). Nunca guarda respuestas del servidor ni datos de clientes.
   - Red primero: siempre intenta la versión nueva; la copia se usa solo sin conexión.
   - Al cambiar VERSION se instala la nueva y la app ofrece "Actualizar". */
const VERSION = 'piri3prod-5';
const ARCHIVOS = ['./', 'index.html', 'manifest.json', 'css/piri.css', 'js/app.js', 'js/api.js', 'js/ui.js', 'js/util.js', 'js/datos.js', 'js/config.js',
  'js/mod/inicio.js', 'js/mod/vender.js', 'js/mod/pedidos.js', 'js/mod/ventas.js', 'js/mod/agenda.js', 'js/mod/inventario.js', 'js/mod/compras.js', 'js/mod/clientes.js',
  'js/mod/finanzas.js', 'js/mod/ml.js', 'js/mod/mp.js', 'js/mod/catalogo.js', 'js/mod/asistente.js', 'js/mod/sistema.js',
  'fonts/source-sans-3-latin-400-normal.woff2', 'fonts/source-sans-3-latin-500-normal.woff2', 'fonts/source-sans-3-latin-600-normal.woff2',
  'fonts/inter-latin-400-normal.woff2', 'fonts/inter-latin-500-normal.woff2', 'fonts/inter-latin-600-normal.woff2',
  'fonts/bodoni-moda-latin-400-normal.woff2', 'fonts/bodoni-moda-latin-500-normal.woff2',
  'fonts/fraunces-latin-400-normal.woff2', 'fonts/fraunces-latin-400-italic.woff2', 'fonts/fraunces-latin-500-normal.woff2', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('message', e => { if (e.data === 'activar') self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSION && x.indexOf('piri3prod-') === 0).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.indexOf('/catalogo/') >= 0 || /catalogo\.html$|catalogo-og\.jpg$/.test(u.pathname) || u.pathname.indexOf('/pro3/') >= 0 || u.pathname.indexOf('/v2/') >= 0 || u.pathname.indexOf('/panel/') >= 0 || /\/ml\.json$/.test(u.pathname)) return;   // el servidor y el catálogo no pasan por acá
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then(x => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
