/*
 * Pantalla: panel principal (#panel). Resumen de la temporada.
 * Pide a la API los partidos, los tests y las marcas, y hace las cuentas aquí.
 */
function paginaPanel(usuario) {
    // Si tiene fecha de pruebas físicas, añadimos la cuenta atrás al saludo
    var textoPruebas = '';
    if (usuario.fecha_pruebas !== null) {
        var dias = diasHasta(usuario.fecha_pruebas);
        if (dias > 1) {
            textoPruebas = ' <a href="#fisico">Faltan ' + dias + ' días para tus pruebas físicas.</a>';
        } else if (dias === 1) {
            textoPruebas = ' <a href="#fisico">¡Tus pruebas físicas son mañana!</a>';
        } else if (dias === 0) {
            textoPruebas = ' <a href="#fisico">¡Hoy son tus pruebas físicas!</a>';
        }
    }

    ponerContenido('Panel', `
        <div class="cabecera-pagina">
            <div>
                <h1>Panel</h1>
                <p>Hola, ${escaparHtml(usuario.nombre)}. Resumen de tu temporada ${temporadaActual()}.${textoPruebas}</p>
            </div>
            <a class="btn btn-primario" href="#partido_form">+ Nuevo partido</a>
        </div>

        <div class="cifras">
            <div class="cifra"><span class="etiqueta">Partidos</span><span class="valor" id="cifra-partidos">–</span></div>
            <div class="cifra"><span class="etiqueta">Nota media</span><span class="valor" id="cifra-nota">–</span></div>
            <div class="cifra"><span class="etiqueta">Tarjetas por partido</span><span class="valor" id="cifra-tarjetas">–</span></div>
            <div class="cifra"><span class="etiqueta">Tests esta semana</span><span class="valor" id="cifra-tests">–</span></div>
        </div>

        <div class="rejilla dos">
            <section class="tarjeta" aria-labelledby="t-evolucion">
                <h2 id="t-evolucion">Evolución de la autoevaluación</h2>
                <div id="caja-evolucion"><p class="apagado">Cargando…</p></div>
            </section>
            <section class="tarjeta" aria-labelledby="t-fisico">
                <h2 id="t-fisico">Marcas físicas frente al mínimo</h2>
                <div id="caja-fisico"><p class="apagado">Cargando…</p></div>
            </section>
        </div>

        <section class="tarjeta" aria-labelledby="t-ultimos">
            <h2 id="t-ultimos">Últimos partidos</h2>
            <div id="caja-ultimos"><p class="apagado">Cargando…</p></div>
        </section>`);

    llamarApi('partidos', 'listar', null, function (respuesta) {
        panelResumen(respuesta.partidos);
        panelEvolucion(respuesta.partidos);
        panelUltimos(respuesta.partidos);
    });

    llamarApi('tests', 'historial', null, function (respuesta) {
        var texto = String(respuesta.testsSemana);
        if (respuesta.limite !== null) {
            texto = texto + ' / ' + respuesta.limite;
        }
        document.getElementById('cifra-tests').textContent = texto;
    });

    if (usuario.premium) {
        llamarApi('fisico', 'datos', null, panelFisico);
    } else {
        document.getElementById('caja-fisico').innerHTML =
            '<p class="apagado">La comparación con los mínimos de tu categoría es del plan Premium.</p>'
            + '<a class="btn btn-secundario" href="#fisico">Ver mis marcas</a>';
    }
}

// Cifras de arriba: solo cuentan los partidos de esta temporada
function panelResumen(partidos) {
    var desde = inicioTemporada();
    var cuantos = 0;
    var sumaNotas = 0;
    var tarjetas = 0;
    for (var i = 0; i < partidos.length; i++) {
        var p = partidos[i];
        if (p.fecha >= desde) {
            cuantos++;
            sumaNotas = sumaNotas + Number(p.autoevaluacion);
            tarjetas = tarjetas + Number(p.amarillas) + Number(p.rojas);
        }
    }
    document.getElementById('cifra-partidos').textContent = cuantos;
    if (cuantos > 0) {
        document.getElementById('cifra-nota').textContent = numeroES(sumaNotas / cuantos, 1);
        document.getElementById('cifra-tarjetas').textContent = numeroES(tarjetas / cuantos, 1);
    }
}

// Gráfica con la autoevaluación de los últimos 12 partidos (del más antiguo al más nuevo)
function panelEvolucion(partidos) {
    var caja = document.getElementById('caja-evolucion');
    if (partidos.length === 0) {
        caja.innerHTML = '<p class="apagado">Aún no hay partidos. <a href="#partido_form">Registra el primero</a> y verás aquí tu evolución.</p>';
        return;
    }
    // La lista viene del más nuevo al más antiguo: cogemos 12 y les damos la vuelta
    var ultimos = partidos.slice(0, 12).reverse();
    var fechas = [];
    var notas = [];
    var filasTabla = '';
    for (var i = 0; i < ultimos.length; i++) {
        var p = ultimos[i];
        fechas.push(fechaES(p.fecha));
        notas.push(Number(p.autoevaluacion));
        filasTabla += '<tr><td>' + fechaES(p.fecha) + '</td><td>' + escaparHtml(p.equipo_local) + ' - '
            + escaparHtml(p.equipo_visitante) + '</td><td class="num">' + p.autoevaluacion + '</td></tr>';
    }
    caja.innerHTML = '<div class="grafica"><canvas id="grafica-evolucion" role="img" aria-label="Gráfica de la autoevaluación de tus últimos partidos"></canvas></div>'
        + '<details class="datos"><summary>Ver los datos en tabla</summary><div class="tabla-wrap"><table>'
        + '<thead><tr><th>Fecha</th><th>Partido</th><th class="num">Nota</th></tr></thead>'
        + '<tbody>' + filasTabla + '</tbody></table></div></details>';

    dibujarGrafica('grafica-evolucion', {
        tipo: 'linea', etiquetas: fechas, valores: notas, titulo: 'Autoevaluación', min: 0, max: 10
    });
}

// Tabla con los 5 últimos partidos
function panelUltimos(partidos) {
    var caja = document.getElementById('caja-ultimos');
    if (partidos.length === 0) {
        caja.innerHTML = '<p class="apagado">Todavía no has registrado partidos.</p>';
        return;
    }
    var filas = '';
    var total = Math.min(5, partidos.length);
    for (var i = 0; i < total; i++) {
        var p = partidos[i];
        filas += '<tr>'
            + '<td data-label="Fecha">' + fechaES(p.fecha) + '</td>'
            + '<td data-label="Competición">' + escaparHtml(p.competicion) + '</td>'
            + '<td class="titulo"><a href="#partido?id=' + p.id_partido + '">' + escaparHtml(p.equipo_local) + ' - ' + escaparHtml(p.equipo_visitante) + '</a></td>'
            + '<td data-label="Rol">' + ROLES[p.rol_arbitral] + '</td>'
            + '<td class="num" data-label="Nota">' + p.autoevaluacion + '</td>'
            + '</tr>';
    }
    caja.innerHTML = '<div class="tabla-wrap"><table class="tabla-tarjetas">'
        + '<thead><tr><th>Fecha</th><th>Competición</th><th>Encuentro</th><th>Rol</th><th class="num">Nota</th></tr></thead>'
        + '<tbody>' + filas + '</tbody></table></div>';
}

// Marcas físicas comparadas con el mínimo de tu categoría (solo Premium)
function panelFisico(respuesta) {
    var html = '';
    for (var i = 0; i < respuesta.pruebas.length; i++) {
        html += htmlPruebaMinimo(respuesta.pruebas[i], respuesta.marcas, respuesta.minimos, false);
    }
    if (html === '') {
        html = '<p class="apagado">No hay mínimos definidos para tu categoría.</p>';
    } else {
        html += '<a class="enlace-tarjeta" href="#comparativa">Ver la comparativa completa</a>';
    }
    document.getElementById('caja-fisico').innerHTML = html;
}
