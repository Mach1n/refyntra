/*
 * Service worker de Refyntra: lo que permite instalar la aplicación (PWA).
 *
 * Guarda una copia de los archivos de la aplicación (HTML, CSS, JS e imágenes)
 * para que se abra rápido. Los datos (todo lo que va a api/) se piden siempre
 * al servidor: nunca se guardan en la copia.
 *
 * Si cambias algún archivo, sube el número de VERSION para que se renueve la copia.
 */
var VERSION = 'refyntra-v8';

var ARCHIVOS = [
    './',
    'index.html',
    'manifest.webmanifest',
    'css/estilos.css',
    'js/api.js', 'js/comun.js', 'js/plantillas.js', 'js/validacion.js', 'js/marcas.js',
    'js/consejos.js', 'js/graficas.js', 'js/instalar.js', 'js/fondo.js', 'js/rutas.js',
    'js/paginas/portada.js', 'js/paginas/login.js', 'js/paginas/registro.js',
    'js/paginas/recuperar.js', 'js/paginas/nueva_clave.js', 'js/paginas/privacidad.js',
    'js/paginas/panel.js', 'js/paginas/partidos.js', 'js/paginas/partido.js', 'js/paginas/partido_form.js',
    'js/paginas/estadisticas.js', 'js/paginas/test.js', 'js/paginas/test_resultado.js',
    'js/paginas/test_historial.js', 'js/paginas/fisico.js', 'js/paginas/marca_form.js',
    'js/paginas/entrenamientos.js', 'js/paginas/comparativa.js', 'js/paginas/perfil.js',
    'images/favicon.svg', 'images/logo.svg',
    'images/fondo-arbitro.jpg', 'images/icono-192.png', 'images/icono-512.png'
];

// Al instalarse: guarda la copia de los archivos
self.addEventListener('install', function (evento) {
    evento.waitUntil(
        caches.open(VERSION).then(function (cache) {
            // 'reload': los pide al servidor aunque el navegador tenga una copia antigua
            return cache.addAll(ARCHIVOS.map(function (archivo) {
                return new Request(archivo, { cache: 'reload' });
            }));
        })
    );
    self.skipWaiting();
});

// Al activarse: borra las copias de versiones anteriores
self.addEventListener('activate', function (evento) {
    evento.waitUntil(
        caches.keys().then(function (nombres) {
            return Promise.all(nombres.map(function (nombre) {
                if (nombre !== VERSION) {
                    return caches.delete(nombre);
                }
            }));
        })
    );
    self.clients.claim();
});

// Cada petición: primero se intenta en Internet y, si no hay conexión, se usa la copia
self.addEventListener('fetch', function (evento) {
    var peticion = evento.request;

    // La API y lo que no sea GET van siempre directos al servidor
    if (peticion.method !== 'GET' || peticion.url.indexOf('/api/') !== -1) {
        return;
    }

    evento.respondWith(
        fetch(peticion).then(function (respuesta) {
            // Guardamos la versión nueva de los archivos de la propia web
            if (respuesta.ok && peticion.url.indexOf(self.location.origin) === 0) {
                var copia = respuesta.clone();
                caches.open(VERSION).then(function (cache) {
                    cache.put(peticion, copia);
                });
            }
            return respuesta;
        }).catch(function () {
            // ignoreSearch: "js/api.js?v=8" también vale con la copia de "js/api.js"
            return caches.match(peticion, { ignoreSearch: true }).then(function (guardada) {
                return guardada || caches.match('index.html');
            });
        })
    );
});
