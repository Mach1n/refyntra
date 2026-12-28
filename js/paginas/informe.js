/*
 * Pantalla: informe de la temporada (#informe y #informe?temporada=2026/27).
 *
 * Es una página pensada para imprimir. El botón abre la ventana de impresión del navegador, donde
 * se elige "Guardar como PDF". Los estilos del papel están al final de css/estilos.css (@media print).
 */
var informeUsuario = null;
var informeDatos = {};       // partidos, decisiones, tests, fisico y entrenamientos

function paginaInforme(usuario) {
    informeUsuario = usuario;
    informeDatos = {};
    ponerContenido('Informe de la temporada', `
        <div class="cabecera-pagina no-imprimir">
            <div>
                <h1>Informe de la temporada</h1>
                <p>Un resumen para guardar o enseñar. Pulsa el botón y elige «Guardar como PDF».</p>
            </div>
            <div class="acciones" style="margin-top:0">
                <button type="button" class="btn btn-primario" id="boton-imprimir" disabled>Guardar en PDF</button>
                <a class="btn btn-secundario" href="#estadisticas">Volver a estadísticas</a>
            </div>
        </div>
        <div class="campo no-imprimir" style="max-width:260px;margin-bottom:1rem">
            <label for="temporada">Temporada</label>
            <select id="temporada"></select>
        </div>
        <article class="informe tarjeta" id="caja-informe"><p class="apagado">Cargando…</p></article>`);

    document.getElementById('boton-imprimir').addEventListener('click', function () {
        window.print();
    });
    document.getElementById('temporada').addEventListener('change', function () {
        informePintar(this.value);
    });

    // Pedimos los datos uno detrás de otro y, cuando están todos, dibujamos el informe
    var peticiones = [['partidos', 'listar'], ['partidos', 'decisiones'], ['tests', 'historial'], ['fisico', 'datos'], ['fisico', 'entrenamientos']];
    function siguiente() {
        if (peticiones.length === 0) {
            informeTemporadas();
            return;
        }
        var peticion = peticiones.shift();
        llamarApi(peticion[0], peticion[1], null, function (respuesta) {
            informeDatos[peticion[1]] = respuesta;
            siguiente();
        });
    }
    siguiente();
}

// Lista de temporadas en las que hay algo apuntado (la actual sale siempre)
function informeTemporadas() {
    var hay = {};
    hay[temporadaActual()] = true;
    var todo = informeDatos.listar.partidos.concat(informeDatos.historial.tests, informeDatos.datos.marcas, informeDatos.entrenamientos.entrenamientos);
    for (var i = 0; i < todo.length; i++) {
        hay[temporadaDe(todo[i].fecha)] = true;
    }
    var temporadas = Object.keys(hay).sort().reverse();
    var lista = document.getElementById('temporada');
    for (var j = 0; j < temporadas.length; j++) {
        anadirOpcion(lista, temporadas[j], temporadas[j]);
    }
    var pedida = parametroUrl('temporada');
    if (temporadas.indexOf(pedida) !== -1) {
        lista.value = pedida;
    }
    document.getElementById('boton-imprimir').disabled = false;
    informePintar(lista.value);
}

// Se queda solo con lo de una temporada
function deLaTemporada(lista, temporada) {
    return lista.filter(function (cosa) {
        return temporadaDe(cosa.fecha) === temporada;
    });
}

function informePintar(temporada) {
    var partidos = deLaTemporada(informeDatos.listar.partidos, temporada).reverse();   // del más antiguo al más nuevo
    var decisiones = analizarDecisiones(deLaTemporada(informeDatos.decisiones.decisiones, temporada));
    var tests = deLaTemporada(informeDatos.historial.tests, temporada);
    var marcas = deLaTemporada(informeDatos.datos.marcas, temporada);
    var entrenos = deLaTemporada(informeDatos.entrenamientos.entrenamientos, temporada);
    var nombre = informeUsuario.nombre + ' ' + informeUsuario.apellidos;

    // El navegador propone el título de la página como nombre del PDF
    document.title = 'Informe ' + temporada.replace('/', '-') + ' - ' + nombre + ' · Refyntra';

    document.getElementById('caja-informe').innerHTML =
        '<header class="informe-cabecera"><div><h2>' + escaparHtml(nombre) + '</h2>'
        + '<p>Árbitro · ' + escaparHtml(informeUsuario.categoria) + ' · Temporada ' + temporada + '</p></div>'
        + '<p class="informe-marca">Refyntra<br><span>' + fechaES(fechaHoy()) + '</span></p></header>'
        + informeResumen(partidos, decisiones, tests)
        + informeEvolucion(partidos)
        + informeDecisiones(decisiones)
        + informeFisico(marcas, entrenos)
        + informePartidos(partidos);
}

function informeResumen(partidos, decisiones, tests) {
    var notas = 0;
    var amarillas = 0;
    var rojas = 0;
    var penaltis = 0;
    for (var i = 0; i < partidos.length; i++) {
        notas += Number(partidos[i].autoevaluacion);
        amarillas += Number(partidos[i].amarillas);
        rojas += Number(partidos[i].rojas);
        penaltis += Number(partidos[i].penaltis);
    }
    var sumaTests = 0;
    for (var j = 0; j < tests.length; j++) {
        sumaTests += Number(tests[j].nota);
    }
    var cifras = [
        ['Partidos', partidos.length],
        ['Nota media', partidos.length > 0 ? numeroES(notas / partidos.length, 1) : '–'],
        ['Amarillas', amarillas],
        ['Rojas', rojas],
        ['Penaltis', penaltis],
        ['Decisiones acertadas', decisiones.valoradas > 0 ? decisiones.porcentaje + '%' : '–'],
        ['Tests hechos', tests.length],
        ['Nota de los tests', tests.length > 0 ? numeroES(sumaTests / tests.length, 1) : '–']
    ];
    var html = '<dl class="informe-cifras">';
    for (var k = 0; k < cifras.length; k++) {
        html += '<div><dt>' + cifras[k][0] + '</dt><dd>' + cifras[k][1] + '</dd></div>';
    }
    return html + '</dl>';
}

// Línea con la autoevaluación. Es un SVG (y no una gráfica de Chart.js) para que salga nítido en papel
function informeEvolucion(partidos) {
    if (partidos.length < 2) {
        return '';
    }
    var puntos = [];
    for (var i = 0; i < partidos.length; i++) {
        var x = 10 + i * 680 / (partidos.length - 1);
        var y = 110 - Number(partidos[i].autoevaluacion) * 10;
        puntos.push(x.toFixed(1) + ',' + y);
    }
    return '<section><h3>Evolución de la autoevaluación</h3>'
        + '<svg class="informe-grafica" viewBox="0 0 700 120" role="img" aria-label="Autoevaluación de cada partido, del 1 al 10, del más antiguo al más nuevo">'
        + '<path class="guia" d="M10 10H690M10 60H690M10 110H690"/>'
        + '<polyline points="' + puntos.join(' ') + '"/></svg>'
        + '<p class="apagado pequeno">De ' + fechaES(partidos[0].fecha) + ' a ' + fechaES(partidos[partidos.length - 1].fecha) + '. Las líneas marcan el 10, el 5 y el 0.</p></section>';
}

function informeDecisiones(decisiones) {
    if (decisiones.valoradas === 0) {
        return '';
    }
    return '<section><h3>Decisiones</h3><p>' + htmlConclusion(decisiones) + '</p>'
        + '<div class="informe-columnas"><div><h4>Por tipo</h4>' + htmlBarrasAcierto(decisiones.tipos) + '</div>'
        + '<div><h4>Por momento del partido</h4>' + htmlBarrasAcierto(decisiones.momentos) + '</div></div></section>';
}

function informeFisico(marcas, entrenos) {
    var html = '';
    var pruebas = informeDatos.datos.pruebas;
    for (var i = 0; i < pruebas.length; i++) {
        var prueba = pruebas[i];
        var marca = ultimaMarca(marcas, prueba.id_prueba);
        var minimo = informeDatos.datos.minimos[prueba.id_prueba];
        if (marca === null && minimo === undefined) {
            continue;
        }
        var textoValor = '–';
        var estado = 'Sin marca';
        if (marca !== null) {
            textoValor = formatearMarca(marca.valor, prueba.unidad);
            estado = '–';
            if (minimo !== undefined) {
                estado = cumpleMinimo(Number(marca.valor), minimo, Number(prueba.menor_es_mejor) === 1) ? 'Cumple' : 'No cumple';
            }
        }
        html += '<tr><td>' + escaparHtml(prueba.nombre) + '</td><td>' + (marca === null ? '–' : fechaES(marca.fecha)) + '</td>'
            + '<td class="num">' + escaparHtml(textoValor) + '</td>'
            + '<td class="num">' + (minimo === undefined ? '–' : escaparHtml(formatearMarca(minimo, prueba.unidad))) + '</td>'
            + '<td>' + estado + '</td></tr>';
    }
    if (html === '' && entrenos.length === 0) {
        return '';
    }
    var minutos = 0;
    var km = 0;
    for (var j = 0; j < entrenos.length; j++) {
        minutos += Number(entrenos[j].duracion_min);
        km += Number(entrenos[j].distancia_km || 0);
    }
    var tabla = '';
    if (html !== '') {
        tabla = '<div class="tabla-wrap"><table><thead><tr><th>Prueba</th><th>Fecha</th><th class="num">Última marca</th><th class="num">Mínimo</th><th>Estado</th></tr></thead><tbody>' + html + '</tbody></table></div>';
    }
    return '<section><h3>Preparación física</h3>' + tabla
        + '<p>Entrenamientos: ' + contar(entrenos.length, 'sesión', 'sesiones') + ', ' + minutos + ' minutos y ' + numeroES(km, 1) + ' km.</p></section>';
}

function informePartidos(partidos) {
    if (partidos.length === 0) {
        return '<section><h3>Partidos</h3><p class="apagado">No hay partidos en esta temporada.</p></section>';
    }
    var filas = '';
    for (var i = 0; i < partidos.length; i++) {
        var p = partidos[i];
        var competicion = escaparHtml(p.competicion);
        if (p.categoria) {
            competicion += ' · ' + escaparHtml(p.categoria);
        }
        filas += '<tr><td>' + fechaES(p.fecha) + '</td><td>' + competicion + '</td>'
            + '<td>' + escaparHtml(p.equipo_local) + ' ' + p.goles_local + ' - ' + p.goles_visitante + ' ' + escaparHtml(p.equipo_visitante) + '</td>'
            + '<td>' + ROLES[p.rol_arbitral] + '</td>'
            + '<td class="num">' + p.amarillas + '</td><td class="num">' + p.rojas + '</td><td class="num">' + p.autoevaluacion + '</td></tr>';
    }
    return '<section class="informe-partidos"><h3>Partidos</h3><div class="tabla-wrap"><table>'
        + '<thead><tr><th>Fecha</th><th>Competición</th><th>Partido</th><th>Rol</th><th class="num">Am.</th><th class="num">Ro.</th><th class="num">Nota</th></tr></thead>'
        + '<tbody>' + filas + '</tbody></table></div></section>';
}
