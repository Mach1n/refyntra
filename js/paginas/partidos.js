/*
 * Pantalla: diario de partidos (#partidos).
 * PHP nos da todos los partidos y aquí los filtramos y los repartimos en páginas de 15.
 */
var diarioPartidos = [];     // lo que devuelve la API
var diarioPagina = 1;        // página de la lista que se está viendo
var DIARIO_POR_PAGINA = 15;
var diarioUsuario = null;    // id del usuario, para enseñar sus partidos pendientes de enviar

function paginaPartidos(usuario) {
    diarioUsuario = usuario.id_usuario;
    ponerContenido('Diario de partidos', `
        <div class="cabecera-pagina">
            <div>
                <h1>Diario de partidos</h1>
                <p id="texto-total">Cargando…</p>
            </div>
            <a class="btn btn-primario" href="#partido_form">+ Nuevo partido</a>
        </div>

        <!-- Partidos apuntados sin conexión que todavía no están en el servidor -->
        <section class="tarjeta pendientes" id="caja-pendientes" aria-labelledby="t-pendientes" hidden>
            <h2 id="t-pendientes">Pendientes de enviar</h2>
            <p class="apagado">Están guardados en este dispositivo. Se envían solos cuando hay conexión.</p>
            <ul class="lista-incidencias" id="lista-pendientes"></ul>
        </section>

        <details class="tarjeta filtros">
            <summary id="titulo-filtros">Filtros</summary>
            <form id="form-filtros" aria-label="Filtros del diario">
                <div class="fila-campos tres">
                    <div class="campo">
                        <label for="filtro-competicion">Competición</label>
                        <select id="filtro-competicion">
                            <option value="">Todas</option>
                            <option value="Liga">Liga</option>
                            <option value="Copa">Copa</option>
                            <option value="Play-off">Play-off</option>
                            <option value="Torneo">Torneo</option>
                            <option value="Amistoso">Amistoso</option>
                        </select>
                    </div>
                    <div class="campo">
                        <label for="filtro-rol">Rol</label>
                        <select id="filtro-rol">
                            <option value="">Todos</option>
                            <option value="principal">Árbitro principal</option>
                            <option value="asistente1">Asistente 1</option>
                            <option value="asistente2">Asistente 2</option>
                            <option value="cuarto">Cuarto árbitro</option>
                        </select>
                    </div>
                    <div></div>
                    <div class="campo">
                        <label for="filtro-desde">Desde</label>
                        <input type="date" id="filtro-desde">
                    </div>
                    <div class="campo">
                        <label for="filtro-hasta">Hasta</label>
                        <input type="date" id="filtro-hasta">
                    </div>
                </div>
                <div class="acciones"><button type="button" class="btn btn-secundario" id="boton-quitar-filtros">Quitar filtros</button></div>
            </form>
        </details>

        <section class="tarjeta" aria-labelledby="t-lista">
            <h2 id="t-lista" class="solo-lectores">Lista de partidos</h2>
            <div id="caja-lista"><p class="apagado">Cargando…</p></div>
            <nav aria-label="Paginación" class="acciones" id="paginacion"></nav>
        </section>`);

    diarioPagina = 1;

    // Cada vez que cambia un filtro, volvemos a la página 1 y pintamos otra vez
    var filtros = ['filtro-competicion', 'filtro-rol', 'filtro-desde', 'filtro-hasta'];
    for (var i = 0; i < filtros.length; i++) {
        document.getElementById(filtros[i]).addEventListener('change', function () {
            diarioPagina = 1;
            diarioPintar();
        });
    }
    document.getElementById('boton-quitar-filtros').addEventListener('click', function () {
        document.getElementById('form-filtros').reset();
        diarioPagina = 1;
        diarioPintar();
    });

    diarioPendientes();
    diarioCargar();
}

function diarioCargar() {
    llamarApi('partidos', 'listar', null, function (respuesta) {
        diarioPartidos = respuesta.partidos;
        var texto = contar(diarioPartidos.length, 'partido registrado', 'partidos registrados');
        if (respuesta.limite !== null) {
            texto = texto + ' de ' + respuesta.limite + ' permitidos en el plan gratuito';
        }
        document.getElementById('texto-total').textContent = texto + '.';
        diarioPintar();
    }, function () {
        document.getElementById('texto-total').textContent = 'Sin conexión.';
        document.getElementById('caja-lista').innerHTML =
            '<p class="apagado">No se puede leer tu diario sin conexión, pero puedes <a href="#partido_form">apuntar un partido</a>.</p>';
    });
}

// Partidos que están guardados aquí y todavía no han llegado al servidor
function diarioPendientes() {
    var lista = pendientesDe(diarioUsuario);
    var html = '';
    for (var i = 0; i < lista.length; i++) {
        var p = lista[i].datos;
        var nombre = escaparHtml(p.equipo_local) + ' - ' + escaparHtml(p.equipo_visitante);
        var estado = '';
        if (lista[i].error !== null) {
            estado = '<div class="error-campo">No se pudo enviar: ' + escaparHtml(lista[i].error) + '</div>';
        }
        html += '<li><div><strong>' + nombre + '</strong><div class="apagado">' + fechaES(p.fecha) + ' · '
            + escaparHtml(p.competicion) + '</div>' + estado + '</div>'
            + '<div class="acciones"><a class="btn btn-secundario btn-pequeno" href="#partido_form?pendiente=' + escaparHtml(p.clave_envio) + '">Editar<span class="solo-lectores"> ' + nombre + '</span></a>'
            + '<button type="button" class="btn btn-peligro btn-pequeno" data-descartar="' + escaparHtml(p.clave_envio) + '">Descartar<span class="solo-lectores"> ' + nombre + '</span></button></div></li>';
    }
    document.getElementById('lista-pendientes').innerHTML = html;
    document.getElementById('caja-pendientes').hidden = lista.length === 0;

    document.querySelectorAll('[data-descartar]').forEach(function (boton) {
        boton.addEventListener('click', function () {
            if (confirm('Este partido todavía no está en el servidor. ¿Seguro que quieres descartarlo?')) {
                quitarPendiente(this.getAttribute('data-descartar'));
                diarioPendientes();
            }
        });
    });
}

// Devuelve solo los partidos que cumplen los filtros
function diarioFiltrados() {
    var competicion = document.getElementById('filtro-competicion').value;
    var rol = document.getElementById('filtro-rol').value;
    var desde = document.getElementById('filtro-desde').value;
    var hasta = document.getElementById('filtro-hasta').value;

    var activos = 0;
    if (competicion !== '') { activos++; }
    if (rol !== '') { activos++; }
    if (desde !== '') { activos++; }
    if (hasta !== '') { activos++; }
    var titulo = 'Filtros';
    if (activos > 0) {
        titulo = 'Filtros (' + activos + ' activos)';
    }
    document.getElementById('titulo-filtros').textContent = titulo;

    var resultado = [];
    for (var i = 0; i < diarioPartidos.length; i++) {
        var p = diarioPartidos[i];
        if (competicion !== '' && p.competicion !== competicion) { continue; }
        if (rol !== '' && p.rol_arbitral !== rol) { continue; }
        if (desde !== '' && p.fecha < desde) { continue; }
        if (hasta !== '' && p.fecha > hasta) { continue; }
        resultado.push(p);
    }
    return resultado;
}

function diarioPintar() {
    var lista = diarioFiltrados();
    var caja = document.getElementById('caja-lista');
    var paginacion = document.getElementById('paginacion');

    if (lista.length === 0) {
        caja.innerHTML = '<p class="apagado">No hay partidos con estos filtros. <a href="#partido_form">Registra uno nuevo</a>.</p>';
        paginacion.innerHTML = '';
        return;
    }

    // Qué partidos tocan en esta página
    var totalPaginas = Math.ceil(lista.length / DIARIO_POR_PAGINA);
    var desde = (diarioPagina - 1) * DIARIO_POR_PAGINA;
    var hasta = Math.min(desde + DIARIO_POR_PAGINA, lista.length);

    var filas = '';
    for (var i = desde; i < hasta; i++) {
        var p = lista[i];
        var nombre = escaparHtml(p.equipo_local) + ' - ' + escaparHtml(p.equipo_visitante);
        var categoria = '';
        if (p.categoria) {
            categoria = '<div class="pequeno apagado">' + escaparHtml(p.categoria) + '</div>';
        }
        filas += '<tr>'
            + '<td data-label="Fecha">' + fechaES(p.fecha) + '</td>'
            + '<td data-label="Competición">' + escaparHtml(p.competicion) + categoria + '</td>'
            + '<td class="titulo"><a href="#partido?id=' + p.id_partido + '">' + nombre + '</a></td>'
            + '<td data-label="Resultado">' + p.goles_local + ' - ' + p.goles_visitante + '</td>'
            + '<td data-label="Rol">' + ROLES[p.rol_arbitral] + '</td>'
            + '<td class="num" data-label="Tarjetas">' + p.amarillas + ' A · ' + p.rojas + ' R</td>'
            + '<td class="num" data-label="Nota">' + p.autoevaluacion + '</td>'
            + '<td><div class="acciones">'
            + '<a class="btn btn-secundario btn-pequeno" href="#partido_form?id=' + p.id_partido + '">Editar<span class="solo-lectores"> partido ' + nombre + '</span></a>'
            + '<button type="button" class="btn btn-peligro btn-pequeno" data-borrar="' + p.id_partido + '">Borrar<span class="solo-lectores"> partido ' + nombre + '</span></button>'
            + '</div></td>'
            + '</tr>';
    }
    caja.innerHTML = '<div class="tabla-wrap"><table class="tabla-tarjetas">'
        + '<thead><tr><th>Fecha</th><th>Competición</th><th>Encuentro</th><th>Resultado</th><th>Rol</th><th class="num">Tarjetas</th><th class="num">Nota</th><th>Acciones</th></tr></thead>'
        + '<tbody>' + filas + '</tbody></table></div>';

    // Botones de borrar
    var botones = caja.querySelectorAll('[data-borrar]');
    for (var j = 0; j < botones.length; j++) {
        botones[j].addEventListener('click', function () {
            diarioBorrar(this.getAttribute('data-borrar'));
        });
    }

    // Botones de página anterior / siguiente
    paginacion.innerHTML = '';
    if (totalPaginas > 1) {
        if (diarioPagina > 1) {
            paginacion.appendChild(diarioBotonPagina('Anterior', diarioPagina - 1));
        }
        var texto = document.createElement('span');
        texto.className = 'apagado';
        texto.style.alignSelf = 'center';
        texto.textContent = 'Página ' + diarioPagina + ' de ' + totalPaginas;
        paginacion.appendChild(texto);
        if (diarioPagina < totalPaginas) {
            paginacion.appendChild(diarioBotonPagina('Siguiente', diarioPagina + 1));
        }
    }
}

function diarioBotonPagina(texto, pagina) {
    var boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'btn btn-secundario btn-pequeno';
    boton.textContent = texto;
    boton.addEventListener('click', function () {
        diarioPagina = pagina;
        diarioPintar();
        window.scrollTo(0, 0);
    });
    return boton;
}

function diarioBorrar(id) {
    if (!confirm('¿Seguro que quieres borrar este partido y sus incidencias?')) {
        return;
    }
    llamarApi('partidos', 'borrar', { id: id }, function (respuesta) {
        if (respuesta.ok) {
            mostrarAviso('ok', 'Partido borrado.');
            diarioCargar();
        } else {
            mostrarAviso('error', respuesta.mensaje);
        }
    });
}
