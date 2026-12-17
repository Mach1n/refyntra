/*
 * Pantalla: historial de tests (#test_historial).
 */
function paginaTestHistorial() {
    ponerContenido('Historial de tests', `
        <div class="cabecera-pagina">
            <div><h1>Historial de tests</h1><p id="texto-total">Cargando…</p></div>
            <a class="btn btn-primario" href="#test">Hacer un test</a>
        </div>
        <section class="tarjeta" aria-labelledby="t-h">
            <h2 id="t-h" class="solo-lectores">Lista de tests</h2>
            <div id="caja-historial"><p class="apagado">Cargando…</p></div>
        </section>`);

    llamarApi('tests', 'historial', null, function (respuesta) {
        var tests = respuesta.tests;
        document.getElementById('texto-total').textContent = tests.length + ' test(s) realizados.';
        var caja = document.getElementById('caja-historial');
        if (tests.length === 0) {
            caja.innerHTML = '<p class="apagado">Todavía no has hecho ningún test.</p>';
            return;
        }
        var filas = '';
        for (var i = 0; i < tests.length; i++) {
            var t = tests[i];
            filas += '<tr>'
                + '<td class="titulo">' + fechaES(t.fecha) + '</td>'
                + '<td class="num" data-label="Aciertos">' + t.aciertos + ' / ' + t.num_preguntas + '</td>'
                + '<td class="num" data-label="Nota">' + numeroES(t.nota, 1) + '</td>'
                + '<td class="num" data-label="Duración">' + Math.floor(t.duracion_seg / 60) + ' min</td>'
                + '<td><a href="#test_resultado?id=' + t.id_test + '">Ver corrección<span class="solo-lectores"> del test del ' + fechaES(t.fecha) + '</span></a></td>'
                + '</tr>';
        }
        caja.innerHTML = '<div class="tabla-wrap"><table class="tabla-tarjetas">'
            + '<thead><tr><th>Fecha</th><th class="num">Aciertos</th><th class="num">Nota</th><th class="num">Duración</th><th>Detalle</th></tr></thead>'
            + '<tbody>' + filas + '</tbody></table></div>';
    });
}
