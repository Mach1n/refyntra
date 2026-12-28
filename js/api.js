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
 * - Si no hay conexión sale un aviso, o se ejecuta la función "alFallar" si la hay.
 */

// Cuenta las pantallas que se han abierto (la sube rutas.js cada vez que cambia de pantalla).
// Si una respuesta llega cuando ya estamos en otra pantalla, no hacemos nada con ella.
var numeroDePantalla = 0;

// Hace la petición y devuelve una promesa con la respuesta. Falla si no hay conexión o si el
// servidor tarda más de "espera" milisegundos (25 segundos si no se dice nada).
function pedir(archivo, accion, datos, espera) {
    var url = 'api/' + archivo + '.php?accion=' + accion;
    var controlador = new AbortController();
    var reloj = setTimeout(function () {
        controlador.abort();
    }, espera || 25000);

    var opciones = {
        method: 'GET',
        headers: { 'X-Refyntra': '1' },  // PHP comprueba esta cabecera en las acciones que guardan
        signal: controlador.signal
    };
    if (datos !== null) {
        opciones.method = 'POST';
        opciones.headers['Content-Type'] = 'application/json';
        opciones.body = JSON.stringify(datos);
    }

    // fetch pide la URL al servidor. Cuando llega la respuesta, se ejecutan los "then" en orden.
    return fetch(url, opciones)
        .then(function (respuesta) {
            return respuesta.json().then(function (contenido) {   // el texto JSON pasa a ser un objeto
                contenido.codigo = respuesta.status;
                return contenido;
            });
        })
        .finally(function () {
            clearTimeout(reloj);
        });
}

function llamarApi(archivo, accion, datos, alTerminar, alFallar) {
    var pantallaAlLlamar = numeroDePantalla;

    pedir(archivo, accion, datos).then(function (respuesta) {
        if (pantallaAlLlamar !== numeroDePantalla) {
            return;                  // el usuario ya se ha ido a otra pantalla
        }
        if (respuesta.sinSesion) {
            irA('login');
            return;
        }
        alTerminar(respuesta);
    }, function () {
        if (pantallaAlLlamar !== numeroDePantalla) {
            return;
        }
        if (alFallar !== undefined) {
            alFallar();
            return;
        }
        mostrarAviso('error', 'No se ha podido conectar con el servidor. Comprueba tu conexión a Internet.');
    });
}
