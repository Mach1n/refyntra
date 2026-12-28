/*
 * Rutas: qué pantalla se enseña según lo que hay después de la # en la dirección.
 *
 *   index.html               -> portada
 *   index.html#login         -> iniciar sesión
 *   index.html#partido?id=5  -> detalle del partido 5 (el ?id=5 se lee con parametroUrl('id'))
 *
 * Cada ruta dice:
 *   funcion -> la función que dibuja la pantalla (está en js/paginas/)
 *   privada -> true si hace falta haber iniciado sesión
 *   menu    -> qué opción del menú se marca como activa
 *   sinConexion -> true si la pantalla sirve para algo sin Internet
 */
var RUTAS = {
    '':               { funcion: paginaPortada,       privada: false },
    'login':          { funcion: paginaLogin,         privada: false },
    'registro':       { funcion: paginaRegistro,      privada: false },
    'recuperar':      { funcion: paginaRecuperar,     privada: false },
    'nueva_clave':    { funcion: paginaNuevaClave,    privada: false },
    'privacidad':     { funcion: paginaPrivacidad,    privada: false },

    'panel':          { funcion: paginaPanel,         privada: true, menu: 'panel' },
    'partidos':       { funcion: paginaPartidos,      privada: true, menu: 'diario', sinConexion: true },
    'partido':        { funcion: paginaPartido,       privada: true, menu: 'diario' },
    'partido_form':   { funcion: paginaPartidoForm,   privada: true, menu: 'diario', sinConexion: true },
    'estadisticas':   { funcion: paginaEstadisticas,  privada: true, menu: 'estadisticas' },
    'informe':        { funcion: paginaInforme,       privada: true, menu: 'estadisticas' },
    'test':           { funcion: paginaTest,          privada: true, menu: 'tests' },
    'test_resultado': { funcion: paginaTestResultado, privada: true, menu: 'tests' },
    'test_historial': { funcion: paginaTestHistorial, privada: true, menu: 'tests' },
    'fisico':         { funcion: paginaFisico,        privada: true, menu: 'fisico' },
    'marca_form':     { funcion: paginaMarcaForm,     privada: true, menu: 'fisico' },
    'entrenamientos': { funcion: paginaEntrenamientos, privada: true, menu: 'fisico' },
    'comparativa':    { funcion: paginaComparativa,   privada: true, menu: 'fisico' },
    'minimos':        { funcion: paginaMinimos,       privada: true, menu: 'fisico' },
    'perfil':         { funcion: paginaPerfil,        privada: true, menu: 'perfil' }
};

// Nombre de la ruta actual: de "#partido?id=5" sacamos "partido"
function rutaActual() {
    var hash = window.location.hash.substring(1);   // quitamos la #
    return hash.split('?')[0];
}

// Dibuja la pantalla que corresponde a la dirección actual
function mostrarPantalla() {
    numeroDePantalla++;          // así se ignoran las respuestas que lleguen de la pantalla anterior
    window.scrollTo(0, 0);

    var ruta = RUTAS[rutaActual()];
    if (ruta === undefined) {
        ruta = RUTAS[''];        // si la dirección no existe, enseñamos la portada
    }

    // Pantallas públicas: se dibujan directamente
    if (!ruta.privada) {
        ruta.funcion();
        prepararPantalla();
        mostrarAvisoPendiente();
        return;
    }

    // Pantallas privadas: primero el esqueleto, luego comprobamos la sesión y dibujamos
    dibujarPrivada();
    var pantalla = numeroDePantalla;
    var recordado = usuarioRecordado();
    var espera;                  // si la pantalla sirve sin conexión, no hacemos esperar tanto
    if (ruta.sinConexion && recordado !== null) {
        espera = 8000;
    }
    pedir('sesion', 'yo', null, espera).then(function (respuesta) {
        if (pantalla !== numeroDePantalla) {
            return;
        }
        if (!respuesta.usuario) {
            irA('login');
            return;
        }
        recordarUsuario(respuesta.usuario);
        dibujarRutaPrivada(ruta, respuesta.usuario);
        enviarPendientes(respuesta.usuario.id_usuario);
    }, function () {
        if (pantalla !== numeroDePantalla) {
            return;
        }
        if (ruta.sinConexion && recordado !== null) {
            dibujarRutaPrivada(ruta, recordado);
            return;
        }
        pantallaSinConexion(recordado);
    });
}

function dibujarRutaPrivada(ruta, usuario) {
    pintarMenu(ruta.menu, usuario);
    ruta.funcion(usuario);
    prepararPantalla();
    mostrarAvisoPendiente();
}

// Cuando cambia lo que hay después de la # (al pulsar un enlace o los botones atrás/adelante)
window.addEventListener('hashchange', mostrarPantalla);

// Botón "Saltar al contenido": lleva el foco al contenido de la pantalla
document.getElementById('saltar').addEventListener('click', function () {
    var contenido = document.getElementById('contenido');
    if (contenido !== null) {
        contenido.focus();
    }
});

// Arrancamos la aplicación
mostrarPantalla();
