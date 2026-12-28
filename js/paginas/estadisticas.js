/*
 * Pantalla: estadísticas (#estadisticas).
 * PHP solo nos da los partidos y los tests; todas las cuentas se hacen aquí.
 */
function paginaEstadisticas() {
    ponerContenido('Estadísticas', `
        <div class="cabecera-pagina">
            <div>
                <h1>Estadísticas</h1>
                <p>Temporada ${temporadaActual()} (desde el 1 de julio).</p>
            </div>
            <a class="btn btn-secundario" href="#informe">Informe en PDF</a>
        </div>

        <div class="cifras">
            <div class="cifra"><span class="etiqueta">Partidos</span><span class="valor" id="cifra-partidos">–</span></div>
            <div class="cifra"><span class="etiqueta">Nota media</span><span class="valor" id="cifra-nota">–</span></div>
            <div class="cifra"><span class="etiqueta">Tarjetas por partido</span><span class="valor" id="cifra-tarjetas">–</span></div>
            <div class="cifra"><span class="etiqueta">Penaltis señalados</span><span class="valor" id="cifra-penaltis">–</span></div>
        </div>

        <section class="tarjeta decisiones" aria-labelledby="t-decisiones">
            <h2 id="t-decisiones">Análisis de tus decisiones</h2>
            <div id="caja-decisiones"><p class="apagado">Cargando…</p></div>
        </section>

        <div class="rejilla dos">
            <section class="tarjeta" aria-labelledby="t-evo">
                <h2 id="t-evo">Autoevaluación partido a partido</h2>
                <div id="caja-evolucion"><p class="apagado">Cargando…</p></div>
            </section>
            <section class="tarjeta" aria-labelledby="t-tests">
                <h2 id="t-tests">Notas de tus tests de reglamento</h2>
                <div id="caja-tests"><p class="apagado">Cargando…</p></div>
            </section>
        </div>

        <div class="rejilla dos">
            <section class="tarjeta" aria-labelledby="t-comp">
                <h2 id="t-comp">Por competición</h2>
                <div id="caja-competiciones"><p class="apagado">Cargando…</p></div>
            </section>
            <section class="tarjeta" aria-labelledby="t-reglas">
                <h2 id="t-reglas">Aciertos por regla</h2>
                <div id="caja-reglas"><p class="apagado">Cargando…</p></div>
            </section>
        </div>`);

    llamarApi('partidos', 'listar', null, function (respuesta) {
        estadisticasCifras(respuesta.partidos);
        estadisticasGraficaPartidos(respuesta.partidos);
        estadisticasCompeticiones(respuesta.partidos);
    });
    llamarApi('partidos', 'decisiones', null, function (respuesta) {
        estadisticasDecisiones(respuesta.decisiones);
    });
    llamarApi('tests', 'historial', null, function (respuesta) {
        estadisticasGraficaTests(respuesta.tests);
    });
    llamarApi('tests', 'reglas', null, function (respuesta) {
        estadisticasReglas(respuesta.reglas);
    });
}

// Decisiones acertadas y mejorables de esta temporada (las cuentas están en js/decisiones.js)
function estadisticasDecisiones(decisiones) {
    var caja = document.getElementById('caja-decisiones');
    var desde = inicioTemporada();
    var analisis = analizarDecisiones(decisiones.filter(function (d) {
        return d.fecha >= desde;
    }));

    var sinValorar = '';
    if (analisis.sinValorar > 0) {
        sinValorar = '<p class="apagado pequeno">Tienes ' + contar(analisis.sinValorar, 'incidencia sin valorar', 'incidencias sin valorar')
            + '. Edítalas en su partido y marca si acertaste: el análisis será más fiable.</p>';
    }
    if (analisis.valoradas === 0) {
        caja.innerHTML = '<p class="apagado">Al apuntar una incidencia en un partido, marca si tu decisión fue acertada o mejorable. '
            + 'Aquí verás en qué tipo de jugadas y en qué momento del partido fallas más.</p>' + sinValorar;
        return;
    }

    var html = '<p>' + htmlConclusion(analisis) + '</p>'
        + '<div class="decisiones-columnas">'
        + '<div><h3>Por tipo de jugada</h3>' + htmlBarrasAcierto(analisis.tipos) + '</div>'
        + '<div><h3>Por momento del partido</h3>' + htmlBarrasAcierto(analisis.momentos) + '</div>'
        + '</div>';

    // Las últimas mejorables, para volver a pensarlas
    if (analisis.mejorables.length > 0) {
        html += '<h3>Para repasar</h3><ul class="lista-incidencias">';
        for (var i = 0; i < Math.min(5, analisis.mejorables.length); i++) {
            var d = analisis.mejorables[i];
            html += '<li><div><span class="minuto">' + d.minuto + '\'</span><span class="etiqueta-tipo">' + escaparHtml(d.tipo) + '</span> '
                + '<a href="#partido?id=' + d.id_partido + '">' + escaparHtml(d.equipo_local) + ' - ' + escaparHtml(d.equipo_visitante) + '</a>'
                + '<div class="apagado">' + escaparHtml(d.descripcion || 'Sin descripción') + '</div></div>'
                + '<span class="apagado">' + fechaES(d.fecha) + '</span></li>';
        }
        html += '</ul>';
    }
    caja.innerHTML = html + sinValorar;
}

// Porcentaje de aciertos en cada regla, de la peor a la mejor
function estadisticasReglas(reglas) {
    var caja = document.getElementById('caja-reglas');
    if (reglas.length === 0) {
        caja.innerHTML = '<p class="apagado">Haz tests de reglamento para ver en qué reglas fallas más.</p>';
        return;
    }

    // Calculamos el porcentaje de cada regla
    for (var i = 0; i < reglas.length; i++) {
        reglas[i].porcentaje = Math.round(Number(reglas[i].aciertos) / Number(reglas[i].respuestas) * 100);
    }
    // Ordenamos de menor a mayor porcentaje (la que peor llevas, la primera)
    reglas.sort(function (a, b) {
        return a.porcentaje - b.porcentaje;
    });

    var peor = reglas[0];
    var html = '';
    if (peor.porcentaje < 100) {
        html += '<p class="aviso aviso-info" style="margin-bottom:.5rem">Tu punto débil: <strong>Regla ' + peor.numero_regla
            + ' · ' + escaparHtml(peor.nombre) + '</strong> (' + peor.porcentaje + '% de aciertos). '
            + '<a href="#test">Haz un test de esa regla</a>.</p>';
    }
    for (var j = 0; j < reglas.length; j++) {
        var r = reglas[j];
        var claseBarra = 'barra';
        if (r.porcentaje < 50) {
            claseBarra = 'barra alerta';   // en rojo si fallas más de la mitad
        }
        html += '<div class="regla-acierto">'
            + '<div class="fila"><span><strong>Regla ' + r.numero_regla + '</strong> · ' + escaparHtml(r.nombre) + '</span>'
            + '<span>' + r.porcentaje + '% <span class="apagado pequeno">(' + r.aciertos + '/' + r.respuestas + ')</span></span></div>'
            + '<div class="' + claseBarra + '"><span style="width: ' + r.porcentaje + '%"></span></div>'
            + '</div>';
    }
    caja.innerHTML = html;
}

// Cifras de la temporada actual
function estadisticasCifras(partidos) {
    var desde = inicioTemporada();
    var cuantos = 0;
    var sumaNotas = 0;
    var tarjetas = 0;
    var penaltis = 0;
    for (var i = 0; i < partidos.length; i++) {
        var p = partidos[i];
        if (p.fecha >= desde) {
            cuantos++;
            sumaNotas = sumaNotas + Number(p.autoevaluacion);
            tarjetas = tarjetas + Number(p.amarillas) + Number(p.rojas);
            penaltis = penaltis + Number(p.penaltis);
        }
    }
    document.getElementById('cifra-partidos').textContent = cuantos;
    document.getElementById('cifra-penaltis').textContent = penaltis;
    if (cuantos > 0) {
        document.getElementById('cifra-nota').textContent = numeroES(sumaNotas / cuantos, 1);
        document.getElementById('cifra-tarjetas').textContent = numeroES(tarjetas / cuantos, 1);
    }
}

// Gráfica de los últimos 20 partidos
function estadisticasGraficaPartidos(partidos) {
    var caja = document.getElementById('caja-evolucion');
    if (partidos.length === 0) {
        caja.innerHTML = '<p class="apagado">Registra partidos para ver tu evolución.</p>';
        return;
    }
    var ultimos = partidos.slice(0, 20).reverse();   // del más antiguo al más nuevo
    var fechas = [];
    var notas = [];
    var filas = '';
    for (var i = 0; i < ultimos.length; i++) {
        var p = ultimos[i];
        fechas.push(fechaES(p.fecha));
        notas.push(Number(p.autoevaluacion));
        filas += '<tr><td>' + fechaES(p.fecha) + '</td><td>' + escaparHtml(p.equipo_local) + ' - '
            + escaparHtml(p.equipo_visitante) + '</td><td class="num">' + p.autoevaluacion + '</td></tr>';
    }
    caja.innerHTML = '<div class="grafica"><canvas id="grafica-partidos" role="img" aria-label="Gráfica de la autoevaluación de tus últimos partidos"></canvas></div>'
        + '<details class="datos"><summary>Ver los datos en tabla</summary><div class="tabla-wrap"><table>'
        + '<thead><tr><th>Fecha</th><th>Partido</th><th class="num">Nota</th></tr></thead>'
        + '<tbody>' + filas + '</tbody></table></div></details>';
    dibujarGrafica('grafica-partidos', {
        tipo: 'linea', etiquetas: fechas, valores: notas, titulo: 'Autoevaluación', min: 0, max: 10
    });
}

// Gráfica de las notas de los últimos 20 tests
function estadisticasGraficaTests(tests) {
    var caja = document.getElementById('caja-tests');
    if (tests.length === 0) {
        caja.innerHTML = '<p class="apagado">Haz tests de reglamento para ver tu progreso. <a href="#test">Empezar un test</a>.</p>';
        return;
    }
    var ultimos = tests.slice(0, 20).reverse();
    var fechas = [];
    var notas = [];
    var filas = '';
    for (var i = 0; i < ultimos.length; i++) {
        fechas.push(fechaES(ultimos[i].fecha));
        notas.push(Number(ultimos[i].nota));
        filas += '<tr><td>' + fechaES(ultimos[i].fecha) + '</td><td class="num">' + numeroES(ultimos[i].nota, 1) + '</td></tr>';
    }
    caja.innerHTML = '<div class="grafica"><canvas id="grafica-tests" role="img" aria-label="Gráfica de las notas de tus tests de reglamento"></canvas></div>'
        + '<details class="datos"><summary>Ver los datos en tabla</summary><div class="tabla-wrap"><table>'
        + '<thead><tr><th>Fecha</th><th class="num">Nota</th></tr></thead>'
        + '<tbody>' + filas + '</tbody></table></div></details>';
    dibujarGrafica('grafica-tests', {
        tipo: 'barras', etiquetas: fechas, valores: notas, titulo: 'Nota del test', min: 0, max: 10, color: 'lavanda'
    });
}

// Tabla con los partidos agrupados por competición
function estadisticasCompeticiones(partidos) {
    var caja = document.getElementById('caja-competiciones');
    if (partidos.length === 0) {
        caja.innerHTML = '<p class="apagado">Sin datos todavía.</p>';
        return;
    }
    // Vamos sumando en un objeto: { Liga: {partidos: 5, notas: 37, amarillas: 20, rojas: 1}, ... }
    var grupos = {};
    for (var i = 0; i < partidos.length; i++) {
        var p = partidos[i];
        if (grupos[p.competicion] === undefined) {
            grupos[p.competicion] = { partidos: 0, notas: 0, amarillas: 0, rojas: 0 };
        }
        grupos[p.competicion].partidos++;
        grupos[p.competicion].notas += Number(p.autoevaluacion);
        grupos[p.competicion].amarillas += Number(p.amarillas);
        grupos[p.competicion].rojas += Number(p.rojas);
    }
    // Pasamos el objeto a una lista para ordenarla (la competición con más partidos primero)
    var lista = [];
    for (var nombre in grupos) {
        lista.push({ nombre: nombre, datos: grupos[nombre] });
    }
    lista.sort(function (a, b) {
        return b.datos.partidos - a.datos.partidos;
    });

    var filas = '';
    for (var j = 0; j < lista.length; j++) {
        var g = lista[j].datos;
        filas += '<tr><td class="titulo">' + escaparHtml(lista[j].nombre) + '</td>'
            + '<td class="num" data-label="Partidos">' + g.partidos + '</td>'
            + '<td class="num" data-label="Nota media">' + numeroES(g.notas / g.partidos, 1) + '</td>'
            + '<td class="num" data-label="Amarillas">' + g.amarillas + '</td>'
            + '<td class="num" data-label="Rojas">' + g.rojas + '</td></tr>';
    }
    caja.innerHTML = '<div class="tabla-wrap"><table class="tabla-tarjetas">'
        + '<thead><tr><th>Competición</th><th class="num">Partidos</th><th class="num">Nota media</th><th class="num">Amarillas</th><th class="num">Rojas</th></tr></thead>'
        + '<tbody>' + filas + '</tbody></table></div>';
}
