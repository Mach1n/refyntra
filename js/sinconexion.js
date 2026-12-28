/*
 * Apuntar partidos sin conexión (en muchos campos no hay cobertura).
 *
 * Cada partido nuevo se guarda primero en el dispositivo (localStorage) y después se manda al
 * servidor. Si llega, se quita de aquí; si no hay conexión, se queda "pendiente" y se manda solo
 * cuando vuelve.
 *
 * Cada partido lleva una clave al azar (clave_envio). Si se manda dos veces, porque la conexión se
 * cortó antes de recibir la respuesta, PHP la reconoce y no lo guarda repetido.
 */
var CLAVE_PENDIENTES = 'refyntra-pendientes';   // [{ idUsuario, datos, error }, ...]
var CLAVE_USUARIO = 'refyntra-usuario';         // lo justo para poder dibujar la pantalla sin conexión

var enviandoPendientes = false;
var claveEnFormulario = null;    // el partido que está mandando el formulario en este momento

// ---------- Leer y escribir en el dispositivo ----------

function leerDelDispositivo(clave) {
    try {
        return JSON.parse(localStorage.getItem(clave));   // null si no hay nada
    } catch (error) {
        return null;
    }
}

// Devuelve false si el navegador no deja guardar
function guardarEnDispositivo(clave, valor) {
    try {
        localStorage.setItem(clave, JSON.stringify(valor));
        return true;
    } catch (error) {
        return false;
    }
}

// ---------- Usuario ----------

function recordarUsuario(usuario) {
    guardarEnDispositivo(CLAVE_USUARIO, {
        id_usuario: usuario.id_usuario,
        nombre: usuario.nombre,
        premium: usuario.premium,
        premium_hasta: usuario.premium_hasta
    });
}

function usuarioRecordado() {
    return leerDelDispositivo(CLAVE_USUARIO);
}

function olvidarUsuario() {
    try {
        localStorage.removeItem(CLAVE_USUARIO);
    } catch (error) {
        // si no se puede usar localStorage, tampoco había nada guardado
    }
}

// ---------- Partidos pendientes ----------

function todosLosPendientes() {
    return leerDelDispositivo(CLAVE_PENDIENTES) || [];
}

function pendientesDe(idUsuario) {
    return todosLosPendientes().filter(function (pendiente) {
        return pendiente.idUsuario === idUsuario;
    });
}

function buscarPendiente(claveEnvio) {
    var lista = todosLosPendientes();
    for (var i = 0; i < lista.length; i++) {
        if (lista[i].datos.clave_envio === claveEnvio) {
            return lista[i];
        }
    }
    return null;
}

function quitarPendiente(claveEnvio) {
    guardarEnDispositivo(CLAVE_PENDIENTES, todosLosPendientes().filter(function (pendiente) {
        return pendiente.datos.clave_envio !== claveEnvio;
    }));
}

// Guarda un partido pendiente (o cambia el que ya había con su clave). Devuelve false si no se puede.
function guardarPendiente(idUsuario, datos) {
    quitarPendiente(datos.clave_envio);
    var lista = todosLosPendientes();
    lista.push({ idUsuario: idUsuario, datos: datos, error: null });
    return guardarEnDispositivo(CLAVE_PENDIENTES, lista);
}

// Apunta por qué el servidor no ha aceptado un partido
function marcarPendiente(claveEnvio, error) {
    var lista = todosLosPendientes();
    for (var i = 0; i < lista.length; i++) {
        if (lista[i].datos.clave_envio === claveEnvio) {
            lista[i].error = error;
        }
    }
    guardarEnDispositivo(CLAVE_PENDIENTES, lista);
}

// Clave al azar de 32 letras y números
function nuevaClaveEnvio() {
    var numeros = crypto.getRandomValues(new Uint8Array(16));
    var clave = '';
    for (var i = 0; i < numeros.length; i++) {
        clave += ('0' + numeros[i].toString(16)).slice(-2);
    }
    return clave;
}

// ---------- Enviar ----------

// Manda los partidos pendientes de este usuario, uno detrás de otro
function enviarPendientes(idUsuario) {
    if (enviandoPendientes) {
        return;
    }
    var cola = pendientesDe(idUsuario).filter(function (pendiente) {
        // Los que el servidor rechazó esperan a que el usuario los corrija
        return pendiente.error === null && pendiente.datos.clave_envio !== claveEnFormulario;
    });
    if (cola.length === 0) {
        return;
    }
    enviandoPendientes = true;
    var enviados = 0;
    var rechazados = 0;

    function terminar() {
        enviandoPendientes = false;
        avisarEnvio(enviados, rechazados);
    }

    function siguiente() {
        if (cola.length === 0) {
            terminar();
            return;
        }
        var datos = cola.shift().datos;
        pedir('partidos', 'guardar', datos).then(function (respuesta) {
            if (respuesta.ok) {
                quitarPendiente(datos.clave_envio);
                enviados++;
            } else if (respuesta.sinSesion || respuesta.codigo >= 500) {
                terminar();     // no es culpa del partido: se queda pendiente para otra vez
                return;
            } else {
                marcarPendiente(datos.clave_envio, motivoDelRechazo(respuesta));
                rechazados++;
            }
            siguiente();
        }, terminar);           // sin conexión: seguirán pendientes
    }
    siguiente();
}

// El primer error de los campos o, si no hay, el mensaje general
function motivoDelRechazo(respuesta) {
    for (var campo in respuesta.errores) {
        return respuesta.errores[campo];
    }
    return respuesta.mensaje;
}

function avisarEnvio(enviados, rechazados) {
    if (enviados === 0 && rechazados === 0) {
        return;
    }
    var texto = '';
    if (enviados > 0) {
        texto = contar(enviados, 'partido apuntado sin conexión ya está enviado.', 'partidos apuntados sin conexión ya están enviados.');
    }
    if (rechazados > 0) {
        texto += ' ' + contar(rechazados, 'partido necesita que lo revises en el Diario.', 'partidos necesitan que los revises en el Diario.');
    }
    guardarAvisoParaDespues(rechazados > 0 ? 'info' : 'ok', texto.trim());
    // En las pantallas que enseñan partidos, la dibujamos otra vez con los nuevos.
    // En las demás no molestamos: el aviso sale al cambiar de pantalla.
    if (rutaActual() === 'partidos' || rutaActual() === 'panel') {
        mostrarPantalla();
    }
}

// Cuando vuelve la conexión. Antes de mandar nada miramos quién tiene la sesión iniciada,
// para no guardar los partidos de una persona en la cuenta de otra.
window.addEventListener('online', function () {
    if (todosLosPendientes().length === 0) {
        return;
    }
    pedir('sesion', 'yo', null).then(function (respuesta) {
        if (respuesta.usuario) {
            enviarPendientes(respuesta.usuario.id_usuario);
        }
    }, function () {
        // todavía no hay conexión de verdad: se intentará al cambiar de pantalla
    });
});

// ---------- Pantalla cuando no hay conexión ----------

function pantallaSinConexion(usuario) {
    var boton = '';
    if (usuario !== null) {
        boton = '<a class="btn btn-secundario" href="#partido_form">Apuntar un partido</a>';
    }
    ponerContenido('Sin conexión', `
        <div class="cabecera-pagina"><div><h1>Sin conexión</h1></div></div>
        <section class="tarjeta">
            <p>Esta pantalla necesita Internet. Puedes apuntar un partido ahora: se guarda en este dispositivo y se envía solo cuando vuelva la conexión.</p>
            <div class="acciones">
                <button type="button" class="btn btn-primario" id="boton-reintentar">Reintentar</button>
                ${boton}
            </div>
        </section>`);
    document.getElementById('boton-reintentar').addEventListener('click', mostrarPantalla);
}
