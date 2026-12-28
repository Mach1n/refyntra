/*
 * Pantalla: resultado de un test con la corrección de cada pregunta (#test_resultado?id=5).
 */
function paginaTestResultado() {
    ponerContenido('Resultado del test', `
        <div class="cabecera-pagina">
            <div><h1>Resultado del test</h1><p id="fecha-test"></p></div>
            <div class="acciones" style="margin-top:0">
                <a class="btn btn-primario" href="#test">Hacer otro test</a>
                <a class="btn btn-secundario" href="#test_historial">Ver historial</a>
            </div>
        </div>

        <div class="cifras">
            <div class="cifra"><span class="etiqueta">Nota</span><span class="valor" id="cifra-nota">–</span></div>
            <div class="cifra"><span class="etiqueta">Aciertos</span><span class="valor" id="cifra-aciertos">–</span></div>
            <div class="cifra"><span class="etiqueta">Duración</span><span class="valor" id="cifra-duracion">–</span></div>
        </div>

        <section class="tarjeta" aria-labelledby="t-det">
            <h2 id="t-det">Corrección</h2>
            <div id="caja-correccion"><p class="apagado">Cargando…</p></div>
        </section>`);

    llamarApi('tests', 'resultado&id=' + parametroUrl('id'), null, function (respuesta) {
        if (!respuesta.ok) {
            mostrarAviso('error', respuesta.mensaje);
            document.getElementById('caja-correccion').innerHTML = '';
            return;
        }
        var test = respuesta.test;
        document.getElementById('fecha-test').textContent = fechaES(test.fecha);
        document.getElementById('cifra-nota').textContent = numeroES(test.nota, 1);
        document.getElementById('cifra-aciertos').textContent = test.aciertos + ' / ' + test.num_preguntas;
        document.getElementById('cifra-duracion').textContent = resultadoDuracion(test.duracion_seg);
        resultadoCorreccion(respuesta.detalle);
    });
}

// 365 segundos -> "6:05"
function resultadoDuracion(segundosTotales) {
    var minutos = Math.floor(segundosTotales / 60);
    var segundos = segundosTotales - minutos * 60;
    if (segundos < 10) {
        segundos = '0' + segundos;
    }
    return minutos + ':' + segundos;
}

function resultadoCorreccion(detalle) {
    var caja = document.getElementById('caja-correccion');
    if (detalle.length === 0) {
        caja.innerHTML = '<p class="apagado">Este test no tiene detalle de respuestas guardado.</p>';
        return;
    }
    var html = '';
    for (var i = 0; i < detalle.length; i++) {
        var d = detalle[i];
        var bien = Number(d.correcta) === 1;
        var tuRespuesta = 'sin responder';
        if (d.elegida) {
            tuRespuesta = escaparHtml(d.elegida);
        }
        var claseEstado = 'estado-no';
        var textoEstado = 'Incorrecta';
        if (bien) {
            claseEstado = 'estado-ok';
            textoEstado = 'Correcta';
        }
        html += '<article class="correccion">'
            + '<h3>' + (i + 1) + '. ' + escaparHtml(d.enunciado) + ' <span class="etiqueta-tipo">Regla ' + d.numero_regla + '</span></h3>'
            + '<p class="' + claseEstado + '">' + textoEstado + ' · Tu respuesta: ' + tuRespuesta + '</p>';
        if (!bien) {
            html += '<p>Respuesta correcta: <strong>' + escaparHtml(d.correcta_texto) + '</strong></p>';
        }
        html += '<p class="apagado">' + escaparHtml(d.explicacion) + '</p>';
        if (!bien) {
            html += citaReglamento(d.referencia, d.pagina);
        }
        html += '</article>';
    }
    caja.innerHTML = html;
}
