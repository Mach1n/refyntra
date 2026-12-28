/*
 * Análisis de las decisiones del árbitro (lo usan Estadísticas y el informe).
 *
 * Cada incidencia puede estar valorada como "acertada" o "mejorable". Aquí las agrupamos por tipo
 * (penalti, amarilla...) y por momento del partido para ver dónde se falla más.
 */

// Momentos del partido. "hasta" es el último minuto que entra en cada uno.
var MOMENTOS = [
    { nombre: 'Minutos 0 a 15', hasta: 15 },
    { nombre: 'Minutos 16 a 30', hasta: 30 },
    { nombre: 'Minutos 31 a 45', hasta: 45 },
    { nombre: 'Minutos 46 a 60', hasta: 60 },
    { nombre: 'Minutos 61 a 75', hasta: 75 },
    { nombre: 'Minutos 76 a 90', hasta: 90 },
    { nombre: 'Después del 90', hasta: 999 }
];

// Con menos decisiones que estas en un grupo no sacamos conclusiones: podría ser casualidad
var MINIMO_PARA_CONCLUIR = 3;
// Un grupo es un punto débil si va al menos estos puntos por debajo de tu media
var DIFERENCIA_CLARA = 10;

function momentoDelPartido(minuto) {
    for (var i = 0; i < MOMENTOS.length; i++) {
        if (Number(minuto) <= MOMENTOS[i].hasta) {
            return MOMENTOS[i].nombre;
        }
    }
}

// Devuelve { valoradas, aciertos, sinValorar, porcentaje, tipos: [...], momentos: [...], mejorables: [...] }
// Cada grupo de "tipos" y "momentos" es { nombre, total, aciertos, porcentaje }.
function analizarDecisiones(decisiones) {
    var analisis = { valoradas: 0, aciertos: 0, sinValorar: 0, porcentaje: 0, tipos: [], momentos: [], mejorables: [] };
    var tipos = {};
    var momentos = {};

    function sumar(grupos, nombre, acierto) {
        if (grupos[nombre] === undefined) {
            grupos[nombre] = { nombre: nombre, total: 0, aciertos: 0, porcentaje: 0 };
        }
        grupos[nombre].total++;
        grupos[nombre].aciertos += acierto;
        grupos[nombre].porcentaje = Math.round(grupos[nombre].aciertos / grupos[nombre].total * 100);
    }

    for (var i = 0; i < decisiones.length; i++) {
        var d = decisiones[i];
        if (d.acierto === null) {
            analisis.sinValorar++;
            continue;
        }
        var acierto = Number(d.acierto);
        analisis.valoradas++;
        analisis.aciertos += acierto;
        if (acierto === 0) {
            analisis.mejorables.push(d);
        }
        sumar(tipos, d.tipo, acierto);
        sumar(momentos, momentoDelPartido(d.minuto), acierto);
    }
    if (analisis.valoradas > 0) {
        analisis.porcentaje = Math.round(analisis.aciertos / analisis.valoradas * 100);
    }

    // Los tipos, del que peor va al que mejor. Los momentos, en el orden del partido.
    for (var tipo in tipos) {
        analisis.tipos.push(tipos[tipo]);
    }
    analisis.tipos.sort(function (a, b) {
        return a.porcentaje - b.porcentaje || b.total - a.total;
    });
    for (var j = 0; j < MOMENTOS.length; j++) {
        if (momentos[MOMENTOS[j].nombre] !== undefined) {
            analisis.momentos.push(momentos[MOMENTOS[j].nombre]);
        }
    }
    return analisis;
}

// El grupo con peor porcentaje, si hay datos suficientes y va claramente por debajo de la media (o null)
function puntoDebil(grupos, porcentajeMedio) {
    var peor = null;
    for (var i = 0; i < grupos.length; i++) {
        if (grupos[i].total >= MINIMO_PARA_CONCLUIR && grupos[i].porcentaje <= porcentajeMedio - DIFERENCIA_CLARA
            && (peor === null || grupos[i].porcentaje < peor.porcentaje)) {
            peor = grupos[i];
        }
    }
    return peor;
}

// Barras con el porcentaje de acierto de cada grupo (HTML)
function htmlBarrasAcierto(grupos) {
    var html = '';
    for (var i = 0; i < grupos.length; i++) {
        var g = grupos[i];
        var claseBarra = 'barra';
        if (g.porcentaje < 50) {
            claseBarra = 'barra alerta';
        }
        html += '<div class="regla-acierto">'
            + '<div class="fila"><span>' + escaparHtml(g.nombre) + '</span>'
            + '<span><strong>' + g.porcentaje + '%</strong> <span class="apagado pequeno">(' + g.aciertos + ' de ' + g.total + ')</span></span></div>'
            + '<div class="' + claseBarra + '"><span style="width: ' + g.porcentaje + '%"></span></div>'
            + '</div>';
    }
    return html;
}

// Frase con lo más importante del análisis (HTML)
function htmlConclusion(analisis) {
    var frases = 'Acertaste en <strong>' + analisis.aciertos + ' de ' + analisis.valoradas + '</strong> decisiones valoradas ('
        + analisis.porcentaje + '%).';
    var tipo = puntoDebil(analisis.tipos, analisis.porcentaje);
    var momento = puntoDebil(analisis.momentos, analisis.porcentaje);
    if (tipo !== null) {
        frases += ' Donde más fallas: <strong>' + escaparHtml(tipo.nombre.toLowerCase()) + '</strong> (' + tipo.porcentaje + '%).';
    }
    if (momento !== null) {
        frases += ' Tu peor momento: <strong>' + momento.nombre.toLowerCase() + '</strong> (' + momento.porcentaje + '%).';
    }
    if (tipo === null && momento === null) {
        if (analisis.valoradas < 10) {
            frases += ' Con más decisiones valoradas podremos decirte dónde fallas más.';
        } else {
            frases += ' No hay ninguna jugada ni momento claramente peor que el resto.';
        }
    }
    return frases;
}
