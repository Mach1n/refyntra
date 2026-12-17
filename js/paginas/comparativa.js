/*
 * Pantalla: comparativa de mis marcas con los mínimos de mi categoría (#comparativa). Solo Premium.
 */
function paginaComparativa(usuario) {
    if (!usuario.premium) {
        guardarAvisoParaDespues('info', 'La comparativa con mínimos es del plan Premium.');
        irA('panel');
        return;
    }
    var sexo = 'hombre';
    if (usuario.sexo === 'M') {
        sexo = 'mujer';
    }

    ponerContenido('Comparativa con mínimos', `
        <div class="cabecera-pagina">
            <div>
                <h1>Comparativa con mínimos</h1>
                <p>Categoría <strong>${escaparHtml(usuario.categoria)}</strong> · ${sexo} · temporada ${temporadaActual()}. Se compara tu última marca de cada prueba.</p>
            </div>
            <a class="btn btn-secundario" href="#fisico">Volver al seguimiento físico</a>
        </div>

        <div class="cifras" id="caja-resumen" hidden>
            <div class="cifra"><span class="etiqueta">Pruebas de tu categoría</span><span class="valor" id="cifra-pruebas">–</span></div>
            <div class="cifra"><span class="etiqueta">Cumples</span><span class="valor" id="cifra-cumples">–</span></div>
            <div class="cifra"><span class="etiqueta">No cumples</span><span class="valor" id="cifra-no">–</span></div>
            <div class="cifra"><span class="etiqueta">Sin marca</span><span class="valor" id="cifra-sin">–</span></div>
        </div>

        <section class="tarjeta" aria-labelledby="t-c">
            <h2 id="t-c">Tus marcas frente al mínimo</h2>
            <div id="caja-comparativa"><p class="apagado">Cargando…</p></div>
            <p class="apagado pequeno" style="margin-top:1rem">Mínimos de la temporada ${temporadaActual()}. Si la federación los cambia, prevalece la normativa vigente.</p>
        </section>`);

    llamarApi('fisico', 'datos', null, function (respuesta) {
        var html = '';
        var total = 0;
        var cumples = 0;
        var noCumples = 0;
        var sinMarca = 0;

        for (var i = 0; i < respuesta.pruebas.length; i++) {
            var prueba = respuesta.pruebas[i];
            var minimo = respuesta.minimos[prueba.id_prueba];
            if (minimo === undefined) {
                continue;   // esta prueba no se exige en mi categoría
            }
            total++;
            html += htmlPruebaMinimo(prueba, respuesta.marcas, respuesta.minimos, true);

            // Contamos para el resumen de arriba
            var marca = ultimaMarca(respuesta.marcas, prueba.id_prueba);
            if (marca === null) {
                sinMarca++;
            } else if (cumpleMinimo(Number(marca.valor), minimo, Number(prueba.menor_es_mejor) === 1)) {
                cumples++;
            } else {
                noCumples++;
            }
        }

        if (total === 0) {
            document.getElementById('caja-comparativa').innerHTML = '<p class="apagado">No hay mínimos definidos para tu categoría.</p>';
            return;
        }
        document.getElementById('caja-comparativa').innerHTML = html;
        document.getElementById('cifra-pruebas').textContent = total;
        document.getElementById('cifra-cumples').textContent = cumples;
        document.getElementById('cifra-no').textContent = noCumples;
        document.getElementById('cifra-sin').textContent = sinMarca;
        document.getElementById('caja-resumen').hidden = false;
    });
}
