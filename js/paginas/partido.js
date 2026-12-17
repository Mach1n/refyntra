/*
 * Pantalla: detalle de un partido con sus incidencias (#partido?id=5).
 */
function paginaPartido() {
    ponerContenido('Partido', `
        <div class="cabecera-pagina">
            <div>
                <h1 id="titulo-partido">Cargando…</h1>
                <p id="datos-partido"></p>
            </div>
            <div class="acciones" style="margin-top:0">
                <a class="btn btn-secundario" href="#partido_form" id="enlace-editar">Editar partido</a>
                <a class="btn btn-secundario" href="#partidos">Volver al diario</a>
            </div>
        </div>

        <div class="cifras">
            <div class="cifra"><span class="etiqueta">Amarillas</span><span class="valor" id="cifra-amarillas">–</span></div>
            <div class="cifra"><span class="etiqueta">Rojas</span><span class="valor" id="cifra-rojas">–</span></div>
            <div class="cifra"><span class="etiqueta">Penaltis</span><span class="valor" id="cifra-penaltis">–</span></div>
            <div class="cifra"><span class="etiqueta">Autoevaluación</span><span class="valor" id="cifra-nota">–</span></div>
        </div>

        <section class="tarjeta" id="caja-notas" style="margin-bottom:1rem" hidden>
            <h2>Notas</h2>
            <p id="texto-notas" style="white-space:pre-line"></p>
        </section>

        <div class="rejilla dos">
            <section class="tarjeta" aria-labelledby="t-inc">
                <h2 id="t-inc">Incidencias</h2>
                <div id="caja-incidencias"><p class="apagado">Cargando…</p></div>
            </section>

            <section class="tarjeta" aria-labelledby="t-nueva">
                <h2 id="t-nueva">Añadir incidencia</h2>
                <form id="form-incidencia" class="formulario" novalidate>
                    <div class="campo">
                        <label for="minuto">Minuto</label>
                        <input type="number" id="minuto" name="minuto" min="0" max="130" inputmode="numeric" required>
                    </div>
                    <div class="campo">
                        <label for="id_tipo">Tipo</label>
                        <select id="id_tipo" name="id_tipo" required>
                            <option value="">Elige un tipo</option>
                        </select>
                    </div>
                    <div class="campo">
                        <label for="descripcion">Descripción</label>
                        <input type="text" id="descripcion" name="descripcion" maxlength="255">
                    </div>
                    <div class="campo">
                        <label for="acierto">Valoración de tu decisión</label>
                        <select id="acierto" name="acierto">
                            <option value="">Sin valorar</option>
                            <option value="1">Acertada</option>
                            <option value="0">Mejorable</option>
                        </select>
                    </div>
                    <button type="submit" class="btn btn-primario">Añadir incidencia</button>
                </form>
            </section>
        </div>`);

    // Lista de tipos de incidencia
    llamarApi('catalogos', 'todos', null, function (respuesta) {
        var lista = document.getElementById('id_tipo');
        for (var i = 0; i < respuesta.tiposIncidencia.length; i++) {
            anadirOpcion(lista, respuesta.tiposIncidencia[i].id_tipo, respuesta.tiposIncidencia[i].nombre);
        }
    });

    document.getElementById('form-incidencia').addEventListener('submit', partidoGuardarIncidencia);
    partidoCargar();
}

function partidoCargar() {
    llamarApi('partidos', 'ver&id=' + parametroUrl('id'), null, function (respuesta) {
        if (!respuesta.ok) {
            document.getElementById('titulo-partido').textContent = 'Partido no encontrado';
            mostrarAviso('error', respuesta.mensaje);
            return;
        }
        var p = respuesta.partido;
        document.title = p.equipo_local + ' - ' + p.equipo_visitante + ' · Refyntra';
        document.getElementById('titulo-partido').textContent =
            p.equipo_local + ' ' + p.goles_local + ' - ' + p.goles_visitante + ' ' + p.equipo_visitante;
        document.getElementById('datos-partido').textContent =
            fechaES(p.fecha) + ' · ' + p.competicion + ' · ' + ROLES[p.rol_arbitral];
        document.getElementById('enlace-editar').href = '#partido_form?id=' + p.id_partido;

        document.getElementById('cifra-amarillas').textContent = p.amarillas;
        document.getElementById('cifra-rojas').textContent = p.rojas;
        document.getElementById('cifra-penaltis').textContent = p.penaltis;
        document.getElementById('cifra-nota').textContent = p.autoevaluacion + '/10';

        if (p.notas) {
            document.getElementById('texto-notas').textContent = p.notas;
            document.getElementById('caja-notas').hidden = false;
        }
        partidoPintarIncidencias(respuesta.incidencias);
    });
}

function partidoPintarIncidencias(incidencias) {
    var caja = document.getElementById('caja-incidencias');
    if (incidencias.length === 0) {
        caja.innerHTML = '<p class="apagado">Este partido aún no tiene incidencias.</p>';
        return;
    }
    var html = '<ul class="lista-incidencias">';
    for (var i = 0; i < incidencias.length; i++) {
        var inc = incidencias[i];
        var valoracion = '';
        if (inc.acierto !== null) {
            if (Number(inc.acierto) === 1) {
                valoracion = '<span class="pequeno apagado"> · Decisión acertada</span>';
            } else {
                valoracion = '<span class="pequeno apagado"> · Decisión mejorable</span>';
            }
        }
        var descripcion = '';
        if (inc.descripcion) {
            descripcion = '<div class="apagado">' + escaparHtml(inc.descripcion) + '</div>';
        }
        html += '<li><div>'
            + '<span class="minuto">' + inc.minuto + '\'</span><span class="etiqueta-tipo">' + escaparHtml(inc.tipo) + '</span>'
            + valoracion + descripcion
            + '</div>'
            + '<button type="button" class="btn btn-peligro btn-pequeno" data-borrar="' + inc.id_incidencia + '">Borrar<span class="solo-lectores"> incidencia del minuto ' + inc.minuto + '</span></button>'
            + '</li>';
    }
    html += '</ul>';
    caja.innerHTML = html;

    var botones = caja.querySelectorAll('[data-borrar]');
    for (var j = 0; j < botones.length; j++) {
        botones[j].addEventListener('click', function () {
            partidoBorrarIncidencia(this.getAttribute('data-borrar'));
        });
    }
}

function partidoGuardarIncidencia(evento) {
    evento.preventDefault();
    var formulario = document.getElementById('form-incidencia');
    if (validarFormulario(formulario) === false) {
        return;
    }
    var datos = datosDelFormulario(formulario);
    datos.id_partido = parametroUrl('id');

    llamarApi('partidos', 'guardar_incidencia', datos, function (respuesta) {
        if (respuesta.ok) {
            formulario.reset();
            mostrarAviso('ok', 'Incidencia añadida.');
            partidoCargar();
        } else {
            mostrarErroresServidor(formulario, respuesta.errores);
        }
    });
}

function partidoBorrarIncidencia(id) {
    if (!confirm('¿Borrar esta incidencia?')) {
        return;
    }
    llamarApi('partidos', 'borrar_incidencia', { id: id }, function () {
        mostrarAviso('ok', 'Incidencia borrada.');
        partidoCargar();
    });
}
