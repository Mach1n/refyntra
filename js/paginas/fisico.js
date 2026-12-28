/*
 * Pantalla: seguimiento físico (#fisico y #fisico?prueba=2).
 * - Preparación para las pruebas: fecha, cuenta atrás y qué te falta en cada prueba.
 * - Gráfica con la evolución de la prueba elegida (con la línea del mínimo, si lo hay).
 * - Lista de todas mis marcas, con botones de editar y borrar.
 */
var fisicoPruebas = [];
var fisicoMarcas = [];
var fisicoMinimos = {};       // id_prueba -> mínimo (el oficial o el que haya puesto el usuario)
var fisicoFechaPruebas = null;
var fisicoPremium = false;
var fisicoGrafica = null;     // la gráfica dibujada, para borrarla antes de dibujar otra

function paginaFisico(usuario) {
    fisicoPremium = usuario.premium;

    ponerContenido('Seguimiento físico', `
        <div class="cabecera-pagina">
            <div><h1>Seguimiento físico</h1><p>Tus marcas y entrenamientos.</p></div>
            <div class="acciones" style="margin-top:0">
                <a class="btn btn-primario" href="#marca_form">+ Registrar marca</a>
                <a class="btn btn-secundario" href="#entrenamientos">Entrenamientos</a>
                <a class="btn btn-secundario" href="#comparativa">Comparar con mínimos</a>
                <a class="btn btn-secundario" href="#minimos">Mis pruebas y mínimos</a>
            </div>
        </div>

        <section class="tarjeta preparacion" aria-labelledby="t-prep">
            <h2 id="t-prep">Preparación para las pruebas físicas</h2>
            <div id="caja-preparacion"><p class="apagado">Cargando…</p></div>
        </section>

        <div class="rejilla dos">
            <section class="tarjeta" aria-labelledby="t-evo">
                <h2 id="t-evo">Evolución</h2>
                <div class="campo" style="max-width:260px;margin-bottom:.75rem">
                    <label for="elegir-prueba" class="solo-lectores">Prueba</label>
                    <select id="elegir-prueba"></select>
                </div>
                <div id="caja-evolucion"><p class="apagado">Cargando…</p></div>
            </section>
            <section class="tarjeta" aria-labelledby="t-marcas">
                <h2 id="t-marcas">Mis marcas</h2>
                <div id="caja-marcas"><p class="apagado">Cargando…</p></div>
            </section>
        </div>`);

    fisicoGrafica = null;
    document.getElementById('elegir-prueba').addEventListener('change', function () {
        fisicoEvolucion(Number(this.value));
    });
    fisicoCargar();
}

function fisicoCargar() {
    llamarApi('fisico', 'datos', null, function (respuesta) {
        fisicoPruebas = respuesta.pruebas;
        fisicoMarcas = respuesta.marcas;
        fisicoMinimos = respuesta.minimos;
        fisicoFechaPruebas = respuesta.fecha_pruebas;
        fisicoPreparacion();

        // Lista de pruebas (solo la rellenamos la primera vez)
        var lista = document.getElementById('elegir-prueba');
        if (lista.options.length === 0) {
            for (var i = 0; i < fisicoPruebas.length; i++) {
                anadirOpcion(lista, fisicoPruebas[i].id_prueba, fisicoPruebas[i].nombre);
            }
            // Qué prueba enseñamos: la de la dirección, la de la última marca o la primera
            var elegida = parametroUrl('prueba');
            if (elegida === null && fisicoMarcas.length > 0) {
                elegida = fisicoMarcas[0].id_prueba;
            }
            if (elegida !== null) {
                lista.value = elegida;
            }
            if (lista.value === '') {
                lista.selectedIndex = 0;
            }
        }
        fisicoEvolucion(Number(lista.value));
        fisicoListaMarcas();
    });
}

function fisicoBuscarPrueba(idPrueba) {
    for (var i = 0; i < fisicoPruebas.length; i++) {
        if (Number(fisicoPruebas[i].id_prueba) === idPrueba) {
            return fisicoPruebas[i];
        }
    }
    return null;
}

// Gráfica y tabla de la prueba elegida, de la marca más antigua a la más nueva
function fisicoEvolucion(idPrueba) {
    var prueba = fisicoBuscarPrueba(idPrueba);
    var caja = document.getElementById('caja-evolucion');
    document.getElementById('t-evo').textContent = 'Evolución: ' + prueba.nombre;

    var fechas = [];
    var valores = [];
    var filas = '';
    for (var i = fisicoMarcas.length - 1; i >= 0; i--) {   // recorremos al revés: de antigua a nueva
        if (Number(fisicoMarcas[i].id_prueba) === idPrueba) {
            fechas.push(fechaES(fisicoMarcas[i].fecha));
            valores.push(Number(fisicoMarcas[i].valor));
            filas += '<tr><td>' + fechaES(fisicoMarcas[i].fecha) + '</td><td class="num">'
                + escaparHtml(formatearMarca(fisicoMarcas[i].valor, prueba.unidad)) + '</td></tr>';
        }
    }

    if (fisicoGrafica !== null) {
        fisicoGrafica.destroy();
        fisicoGrafica = null;
    }
    if (valores.length === 0) {
        caja.innerHTML = '<p class="apagado">Aún no tienes marcas en esta prueba.</p>';
        return;
    }
    caja.innerHTML = '<div class="grafica"><canvas id="grafica-prueba" role="img" aria-label="Gráfica de la evolución de tus marcas en ' + escaparHtml(prueba.nombre) + '"></canvas></div>'
        + '<details class="datos"><summary>Ver los datos en tabla</summary><div class="tabla-wrap"><table>'
        + '<thead><tr><th>Fecha</th><th class="num">Marca</th></tr></thead>'
        + '<tbody>' + filas + '</tbody></table></div></details>';

    var opciones = { tipo: 'linea', etiquetas: fechas, valores: valores, titulo: prueba.nombre };
    if (prueba.unidad === 'apto') {
        opciones.min = 0;
        opciones.max = 1;
    } else if (fisicoMinimos[prueba.id_prueba] !== undefined) {
        opciones.minimo = fisicoMinimos[prueba.id_prueba];   // línea discontinua con tu mínimo
    }
    // En las pruebas de tiempo (velocidad, 2000 m) gana el número más bajo:
    // invertimos el eje para que mejorar se vea como una línea que SUBE
    if (Number(prueba.menor_es_mejor) === 1) {
        opciones.invertir = true;
    }
    // Los valores se escriben igual que en el resto de la app:
    // 2000 m (guardado en segundos) como 9:05 y velocidad como 6,22 s
    if (prueba.unidad === 'mm:ss' || prueba.unidad === 's') {
        opciones.formato = function (valor) {
            return formatearMarca(valor, prueba.unidad);
        };
    }
    fisicoGrafica = dibujarGrafica('grafica-prueba', opciones);
}

// ---------- Preparación para las pruebas ----------

// Dibuja la tarjeta: cuenta atrás, formulario de la fecha y lo que te falta en cada prueba
function fisicoPreparacion() {
    var html = '<div class="preparacion-cabecera">';

    // Cuenta atrás
    if (fisicoFechaPruebas === null) {
        html += '<p class="apagado" style="margin:0;max-width:32rem">Indica la fecha de tus próximas pruebas físicas y verás cuántos días te quedan y qué te falta en cada prueba.</p>';
    } else {
        var dias = diasHasta(fisicoFechaPruebas);
        if (dias > 1) {
            html += '<div class="cuenta-atras"><span class="dias">' + dias + '</span>'
                + '<span class="texto">días para tus pruebas físicas (' + fechaES(fisicoFechaPruebas) + ')</span></div>';
        } else if (dias === 1) {
            html += '<div class="cuenta-atras"><span class="dias">1</span><span class="texto">día: ¡tus pruebas son mañana!</span></div>';
        } else if (dias === 0) {
            html += '<div class="cuenta-atras"><span class="dias">¡Hoy!</span><span class="texto">Hoy son tus pruebas físicas. ¡Suerte!</span></div>';
        } else {
            html += '<p class="apagado" style="margin:0">Tus pruebas fueron el ' + fechaES(fisicoFechaPruebas) + '. Pon la fecha de las siguientes.</p>';
        }
    }

    // Formulario para poner o cambiar la fecha
    var valorFecha = '';
    if (fisicoFechaPruebas !== null) {
        valorFecha = fisicoFechaPruebas;
    }
    html += '<form id="form-fecha-pruebas" class="form-fecha-pruebas" novalidate>'
        + '<div class="campo"><label for="fecha_pruebas">Fecha de las pruebas</label>'
        + '<input type="date" id="fecha_pruebas" name="fecha_pruebas" min="' + fechaHoy() + '" value="' + valorFecha + '"></div>'
        + '<button type="submit" class="btn btn-secundario">Guardar fecha</button>'
        + '</form>';
    html += '</div>';

    // Qué te falta en cada prueba que te exigen
    if (!hayMinimos(fisicoMinimos)) {
        html += '<p class="apagado" style="margin:1rem 0 0">' + textoSinMinimos(fisicoPremium) + '</p>';
    } else {
        var lista = '';
        var total = 0;
        var cumplidas = 0;
        for (var i = 0; i < fisicoPruebas.length; i++) {
            var prueba = fisicoPruebas[i];
            var minimo = fisicoMinimos[prueba.id_prueba];
            if (minimo === undefined) {
                continue;   // esta prueba no te la exigen
            }
            total++;
            var marca = ultimaMarca(fisicoMarcas, prueba.id_prueba);
            var clase = 'sin';
            var texto = 'Sin marca todavía: <a href="#marca_form">registra una</a>';
            if (marca !== null) {
                var valor = Number(marca.valor);
                if (cumpleMinimo(valor, minimo, Number(prueba.menor_es_mejor) === 1)) {
                    clase = 'ok';
                    texto = 'Ya lo cumples (' + escaparHtml(formatearMarca(valor, prueba.unidad)) + ')';
                    cumplidas++;
                } else {
                    clase = 'no';
                    texto = escaparHtml(textoLoQueFalta(valor, minimo, prueba))
                        + ' (tu marca: ' + escaparHtml(formatearMarca(valor, prueba.unidad))
                        + ' · mínimo: ' + escaparHtml(formatearMarca(minimo, prueba.unidad)) + ')';
                }
            }
            lista += '<li class="' + clase + '"><strong>' + escaparHtml(prueba.nombre) + '</strong><span>' + texto + '</span></li>';
        }
        html += '<p style="margin:1rem 0 0"><strong>Cumples ' + cumplidas + ' de ' + contar(total, 'mínimo', 'mínimos') + '.</strong></p>'
            + '<ul class="lista-falta">' + lista + '</ul>';
    }

    document.getElementById('caja-preparacion').innerHTML = html;
    document.getElementById('form-fecha-pruebas').addEventListener('submit', fisicoGuardarFecha);
}

function fisicoGuardarFecha(evento) {
    evento.preventDefault();
    var formulario = document.getElementById('form-fecha-pruebas');
    var fecha = document.getElementById('fecha_pruebas').value;

    llamarApi('fisico', 'guardar_fecha_pruebas', { fecha: fecha }, function (respuesta) {
        if (!respuesta.ok) {
            mostrarErroresServidor(formulario, respuesta.errores);
            return;
        }
        if (fecha === '') {
            fisicoFechaPruebas = null;
            mostrarAviso('ok', 'Fecha de las pruebas quitada.');
        } else {
            fisicoFechaPruebas = fecha;
            mostrarAviso('ok', 'Fecha de las pruebas guardada.');
        }
        fisicoPreparacion();
    });
}

// Lista de todas mis marcas
function fisicoListaMarcas() {
    var caja = document.getElementById('caja-marcas');
    if (fisicoMarcas.length === 0) {
        caja.innerHTML = '<p class="apagado">Todavía no has registrado marcas.</p>';
        return;
    }
    var filas = '';
    for (var i = 0; i < fisicoMarcas.length; i++) {
        var m = fisicoMarcas[i];
        filas += '<tr>'
            + '<td data-label="Fecha">' + fechaES(m.fecha) + '</td>'
            + '<td class="titulo">' + escaparHtml(m.prueba) + '</td>'
            + '<td class="num" data-label="Marca">' + escaparHtml(formatearMarca(m.valor, m.unidad)) + '</td>'
            + '<td><div class="acciones"><a class="btn btn-secundario btn-pequeno" href="#marca_form?id=' + m.id_marca + '">Editar'
            + '<span class="solo-lectores"> marca de ' + escaparHtml(m.prueba) + ' del ' + fechaES(m.fecha) + '</span></a>'
            + '<button type="button" class="btn btn-peligro btn-pequeno" data-borrar="' + m.id_marca + '">Borrar'
            + '<span class="solo-lectores"> marca de ' + escaparHtml(m.prueba) + ' del ' + fechaES(m.fecha) + '</span></button></div></td>'
            + '</tr>';
    }
    caja.innerHTML = '<div class="tabla-wrap"><table class="tabla-tarjetas">'
        + '<thead><tr><th>Fecha</th><th>Prueba</th><th class="num">Marca</th><th>Acciones</th></tr></thead>'
        + '<tbody>' + filas + '</tbody></table></div>';

    var botones = caja.querySelectorAll('[data-borrar]');
    for (var j = 0; j < botones.length; j++) {
        botones[j].addEventListener('click', function () {
            fisicoBorrarMarca(this.getAttribute('data-borrar'));
        });
    }
}

function fisicoBorrarMarca(id) {
    if (!confirm('¿Borrar esta marca?')) {
        return;
    }
    llamarApi('fisico', 'borrar_marca', { id: id }, function () {
        mostrarAviso('ok', 'Marca borrada.');
        fisicoCargar();
    });
}
