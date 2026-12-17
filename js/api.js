/*
 * Comunicación con la API de PHP (carpeta api/).
 *
 * Uso:
 *   Leer datos:    llamarApi('partidos', 'listar', null, function (respuesta) { ... });
 *   Guardar datos: llamarApi('partidos', 'guardar', { fecha: '2026-10-05', ... }, function (respuesta) { ... });
 *
 * - Si "datos" es null se hace una petición GET (leer).
 * - Si "datos" es un objeto se manda por POST en formato JSON (guardar o borrar).
 * - La respuesta de PHP siempre es un objeto con "ok": true o false.
 * - Si PHP dice que no hay sesión, vamos a la pantalla de login.
 */

// Cuenta las pantallas que se han abierto (la sube rutas.js cada vez que cambia de pantalla).
// Si una respuesta llega cuando ya estamos en otra pantalla, no hacemos nada con ella.
var numeroDePantalla = 0;

function llamarApi(archivo, accion, datos, alTerminar) {
    var url = 'api/' + archivo + '.php?accion=' + accion;
    var pantallaAlLlamar = numeroDePantalla;

    var opciones = {
        method: 'GET',
        headers: { 'X-Refyntra': '1' }   // PHP comprueba esta cabecera en las acciones que guardan
    };
    if (datos !== null) {
        opciones.method = 'POST';
        opciones.headers['Content-Type'] = 'application/json';
        opciones.body = JSON.stringify(datos);
    }

    // fetch pide la URL al servidor. Cuando llega la respuesta, se ejecutan los "then" en orden.
    fetch(url, opciones)
        .then(function (respuesta) {
            return respuesta.json();     // convertimos el texto JSON en un objeto de JavaScript
        })
        .then(function (respuesta) {
            if (pantallaAlLlamar !== numeroDePantalla) {
                return;                  // el usuario ya se ha ido a otra pantalla
            }
            if (respuesta.sinSesion) {
                irA('login');
                return;
            }
            alTerminar(respuesta);
        })
        .catch(function () {
            mostrarAviso('error', 'No se ha podido conectar con el servidor. Comprueba tu conexión a Internet.');
        });
}
