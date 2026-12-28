/*
 * Pantalla: nuevo partido (#partido_form) o editar partido (#partido_form?id=5).
 *
 * Los partidos nuevos se pueden apuntar sin conexión: se guardan en el dispositivo y se mandan
 * después (js/sinconexion.js). #partido_form?pendiente=... corrige uno que está sin enviar.
 */
var partidoFormUsuario = null;    // id del usuario, para saber de quién es un partido pendiente
var partidoFormClave = null;      // clave de envío del partido nuevo (o del pendiente que se corrige)

function paginaPartidoForm(usuario) {
    var idEditar = parametroUrl('id');   // null si es un partido nuevo
    partidoFormUsuario = usuario.id_usuario;
    partidoFormClave = parametroUrl('pendiente') || nuevaClaveEnvio();
    var titulo = 'Nuevo partido';
    var enlaceCancelar = '#partidos';
    if (idEditar !== null) {
        titulo = 'Editar partido';
        enlaceCancelar = '#partido?id=' + idEditar;
    }

    ponerContenido(titulo, `
        <div class="cabecera-pagina"><div>
            <h1>${titulo}</h1>
            <p>Registra tu actuación y autoevalúate.</p>
        </div></div>

        ${idEditar === null ? partidoActaCaja() : ''}
        <form id="form-partido" class="formulario tarjeta" novalidate>
            <div class="fila-campos tres">
                <div class="campo">
                    <label for="fecha">Fecha</label>
                    <input type="date" id="fecha" name="fecha" required>
                </div>
                <div class="campo">
                    <label for="competicion">Competición</label>
                    <select id="competicion" name="competicion" required>
                        <option value="">Elige competición</option>
                        <option value="Liga">Liga</option>
                        <option value="Copa">Copa</option>
                        <option value="Play-off">Play-off</option>
                        <option value="Torneo">Torneo</option>
                        <option value="Amistoso">Amistoso</option>
                    </select>
                </div>
                <div class="campo">
                    <label for="categoria">Categoría (opcional)</label>
                    <input type="text" id="categoria" name="categoria" maxlength="60" list="lista-categorias" placeholder="Juvenil">
                    <datalist id="lista-categorias">
                        <option value="Prebenjamín"></option>
                        <option value="Benjamín"></option>
                        <option value="Alevín"></option>
                        <option value="Infantil"></option>
                        <option value="Cadete"></option>
                        <option value="Juvenil"></option>
                        <option value="Femenino"></option>
                        <option value="3ª Regional"></option>
                        <option value="2ª Regional"></option>
                        <option value="1ª Regional"></option>
                        <option value="Preferente"></option>
                        <option value="3ª RFEF"></option>
                        <option value="Veteranos"></option>
                    </datalist>
                </div>
            </div>
            <div class="fila-campos">
                <div class="campo">
                    <label for="equipo_local">Equipo local</label>
                    <input type="text" id="equipo_local" name="equipo_local" maxlength="80" required>
                </div>
                <div class="campo">
                    <label for="equipo_visitante">Equipo visitante</label>
                    <input type="text" id="equipo_visitante" name="equipo_visitante" maxlength="80" required>
                </div>
            </div>
            <div class="campo">
                <label for="campo">Campo (opcional)</label>
                <input type="text" id="campo" name="campo" maxlength="100" placeholder="Municipal de…">
            </div>
            <div class="fila-campos tres">
                <div class="campo">
                    <label for="rol_arbitral">Rol arbitral</label>
                    <select id="rol_arbitral" name="rol_arbitral">
                        <option value="principal">Árbitro principal</option>
                        <option value="asistente1">Asistente 1</option>
                        <option value="asistente2">Asistente 2</option>
                        <option value="cuarto">Cuarto árbitro</option>
                    </select>
                </div>
                <div class="campo">
                    <label for="goles_local">Goles local</label>
                    <input type="number" id="goles_local" name="goles_local" value="0" min="0" max="99" inputmode="numeric">
                </div>
                <div class="campo">
                    <label for="goles_visitante">Goles visitante</label>
                    <input type="number" id="goles_visitante" name="goles_visitante" value="0" min="0" max="99" inputmode="numeric">
                </div>
            </div>
            <label class="opcion-test" for="contar_incidencias" style="margin-bottom:0">
                <input type="checkbox" id="contar_incidencias" name="contar_incidencias" aria-describedby="contar-ayuda">
                <span><strong>Contar tarjetas y penaltis con las incidencias</strong><br>
                <span class="apagado" id="contar-ayuda">Se suman solos cuando apuntes cada incidencia en el partido. Desmárcalo si prefieres poner solo el total.</span></span>
            </label>
            <div class="fila-campos tres" id="caja-tarjetas">
                <div class="campo">
                    <label for="amarillas">Amarillas</label>
                    <input type="number" id="amarillas" name="amarillas" value="0" min="0" max="99" inputmode="numeric">
                </div>
                <div class="campo">
                    <label for="rojas">Rojas</label>
                    <input type="number" id="rojas" name="rojas" value="0" min="0" max="99" inputmode="numeric">
                </div>
                <div class="campo">
                    <label for="penaltis">Penaltis</label>
                    <input type="number" id="penaltis" name="penaltis" value="0" min="0" max="99" inputmode="numeric">
                </div>
            </div>
            ${idEditar === null ? partidoActaTarjetas() : ''}
            <div class="campo">
                <label for="autoevaluacion">Autoevaluación (1 a 10)</label>
                <div class="rango">
                    <input type="range" id="autoevaluacion" name="autoevaluacion" min="1" max="10" step="1" value="7" data-salida="salida-auto">
                    <output id="salida-auto" for="autoevaluacion">7</output>
                </div>
            </div>
            <div class="campo">
                <label for="notas">Notas</label>
                <textarea id="notas" name="notas" rows="4" maxlength="2000" aria-describedby="notas-ayuda"></textarea>
                <span class="ayuda" id="notas-ayuda">Qué salió bien y qué quieres mejorar (opcional).</span>
            </div>
            <div class="acciones">
                <button type="submit" class="btn btn-primario" id="boton-guardar">Guardar partido</button>
                <a class="btn btn-secundario" href="${enlaceCancelar}">Cancelar</a>
            </div>
        </form>`);

    // La fecha no puede ser futura
    document.getElementById('fecha').max = fechaHoy();

    document.getElementById('contar_incidencias').addEventListener('change', partidoFormTarjetas);
    if (idEditar === null) {
        partidoActaPreparar();
    }

    var pendiente = buscarPendiente(partidoFormClave);
    if (idEditar !== null) {
        partidoFormRellenar(idEditar);
    } else if (pendiente !== null) {
        partidoFormPoner(pendiente.datos);
        if (pendiente.datos.incidencias) {
            partidoActaPonerTarjetas(pendiente.datos.incidencias);
        }
        if (pendiente.error !== null) {
            mostrarAviso('error', 'No se pudo enviar: ' + pendiente.error);
        }
    } else {
        document.getElementById('fecha').value = fechaHoy();
        // Sin conexión no se pueden añadir incidencias todavía: mejor apuntar el total
        document.getElementById('contar_incidencias').checked = navigator.onLine;
        partidoFormTarjetas();
        partidoFormComprobarLimite();
    }
    document.getElementById('form-partido').addEventListener('submit', partidoFormGuardar);
}

// Si las tarjetas salen de las incidencias, no hace falta escribirlas
function partidoFormTarjetas() {
    document.getElementById('caja-tarjetas').hidden = document.getElementById('contar_incidencias').checked;
}

// Pone los datos de un partido en el formulario
function partidoFormPoner(p) {
    var campos = ['fecha', 'competicion', 'equipo_local', 'equipo_visitante', 'rol_arbitral',
                  'goles_local', 'goles_visitante', 'amarillas', 'rojas', 'penaltis', 'autoevaluacion'];
    for (var i = 0; i < campos.length; i++) {
        document.getElementById(campos[i]).value = p[campos[i]];
    }
    document.getElementById('categoria').value = p.categoria || '';
    document.getElementById('campo').value = p.campo || '';
    document.getElementById('notas').value = p.notas || '';
    document.getElementById('salida-auto').textContent = p.autoevaluacion;
    document.getElementById('contar_incidencias').checked = Number(p.contar_incidencias) === 1;
    partidoFormTarjetas();
}

// Modo editar: pedimos los datos del partido
function partidoFormRellenar(id) {
    llamarApi('partidos', 'ver&id=' + id, null, function (respuesta) {
        if (!respuesta.ok) {
            mostrarAviso('error', respuesta.mensaje);
            return;
        }
        partidoFormPoner(respuesta.partido);
    });
}

// Plan gratuito: si ya tiene el máximo de partidos, avisamos y desactivamos el botón
function partidoFormComprobarLimite() {
    llamarApi('partidos', 'listar', null, function (respuesta) {
        if (respuesta.limite !== null && respuesta.partidos.length >= respuesta.limite) {
            mostrarAviso('info', 'Has alcanzado el límite de ' + respuesta.limite + ' partidos del plan gratuito. Borra alguno para añadir otro.');
            document.getElementById('boton-guardar').disabled = true;
        }
    }, function () {
        mostrarAviso('info', 'Estás sin conexión. Puedes apuntar el partido: se enviará solo cuando vuelva.');
    });
}

function partidoFormGuardar(evento) {
    evento.preventDefault();
    var formulario = document.getElementById('form-partido');
    if (validarFormulario(formulario) === false) {
        return;
    }
    var idEditar = parametroUrl('id');
    var datos = datosDelFormulario(formulario);
    var boton = document.getElementById('boton-guardar');
    var guardadoAqui = false;    // true si el partido también está guardado en el dispositivo
    if (idEditar !== null) {
        datos.id = idEditar;
    } else {
        // Primero lo guardamos en el dispositivo. Así no se pierde aunque se corte la conexión
        // o se cierre la aplicación a mitad.
        datos.clave_envio = partidoFormClave;
        datos.incidencias = partidoActaLeerTarjetas();
        claveEnFormulario = partidoFormClave;
        guardadoAqui = guardarPendiente(partidoFormUsuario, datos);
    }
    boton.disabled = true;
    boton.textContent = 'Guardando…';

    llamarApi('partidos', 'guardar', datos, function (respuesta) {
        claveEnFormulario = null;
        if (idEditar === null) {
            quitarPendiente(partidoFormClave);
        }
        if (respuesta.ok) {
            if (idEditar !== null) {
                guardarAvisoParaDespues('ok', 'Partido actualizado.');
            } else {
                guardarAvisoParaDespues('ok', datos.incidencias.length > 0
                    ? 'Partido guardado con ' + contar(datos.incidencias.length, 'tarjeta', 'tarjetas') + '. Puedes añadir más incidencias.'
                    : 'Partido guardado. Ya puedes añadir incidencias.');
            }
            irA('partido?id=' + respuesta.id);
            return;
        }
        boton.disabled = false;
        boton.textContent = 'Guardar partido';
        mostrarAviso('error', respuesta.mensaje);
        mostrarErroresServidor(formulario, respuesta.errores);
    }, function () {
        claveEnFormulario = null;
        if (guardadoAqui) {
            guardarAvisoParaDespues('info', 'Sin conexión: el partido está guardado en este dispositivo y se enviará solo cuando vuelva.');
            irA('partidos');
            return;
        }
        boton.disabled = false;
        boton.textContent = 'Guardar partido';
        mostrarAviso('error', 'No se ha podido guardar: no hay conexión. No cierres esta pantalla y vuelve a intentarlo.');
    });
}
