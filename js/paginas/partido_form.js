/*
 * Pantalla: nuevo partido (#partido_form) o editar partido (#partido_form?id=5).
 */
function paginaPartidoForm() {
    var idEditar = parametroUrl('id');   // null si es un partido nuevo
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

        <form id="form-partido" class="formulario tarjeta" novalidate>
            <div class="fila-campos">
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
            <div class="fila-campos tres">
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

    if (idEditar !== null) {
        partidoFormRellenar(idEditar);
    } else {
        document.getElementById('fecha').value = fechaHoy();
        partidoFormComprobarLimite();
    }
    document.getElementById('form-partido').addEventListener('submit', partidoFormGuardar);
}

// Modo editar: rellenamos el formulario con los datos del partido
function partidoFormRellenar(id) {
    llamarApi('partidos', 'ver&id=' + id, null, function (respuesta) {
        if (!respuesta.ok) {
            mostrarAviso('error', respuesta.mensaje);
            return;
        }
        var p = respuesta.partido;
        var campos = ['fecha', 'competicion', 'equipo_local', 'equipo_visitante', 'rol_arbitral',
                      'goles_local', 'goles_visitante', 'amarillas', 'rojas', 'penaltis', 'autoevaluacion'];
        for (var i = 0; i < campos.length; i++) {
            document.getElementById(campos[i]).value = p[campos[i]];
        }
        document.getElementById('notas').value = p.notas || '';
        document.getElementById('salida-auto').textContent = p.autoevaluacion;
    });
}

// Plan gratuito: si ya tiene el máximo de partidos, avisamos y desactivamos el botón
function partidoFormComprobarLimite() {
    llamarApi('partidos', 'listar', null, function (respuesta) {
        if (respuesta.limite !== null && respuesta.partidos.length >= respuesta.limite) {
            mostrarAviso('info', 'Has alcanzado el límite de ' + respuesta.limite + ' partidos del plan gratuito. Borra alguno para añadir otro.');
            document.getElementById('boton-guardar').disabled = true;
        }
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
    if (idEditar !== null) {
        datos.id = idEditar;
    }

    llamarApi('partidos', 'guardar', datos, function (respuesta) {
        if (respuesta.ok) {
            if (idEditar !== null) {
                guardarAvisoParaDespues('ok', 'Partido actualizado.');
            } else {
                guardarAvisoParaDespues('ok', 'Partido guardado. Ya puedes añadir incidencias.');
            }
            irA('partido?id=' + respuesta.id);
            return;
        }
        mostrarAviso('error', respuesta.mensaje);
        mostrarErroresServidor(formulario, respuesta.errores);
    });
}
