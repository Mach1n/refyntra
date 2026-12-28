/*
 * Funciones de las marcas físicas (las usan el panel, el seguimiento físico,
 * la comparativa y el formulario de nueva marca).
 *
 * Cada prueba tiene una "unidad":
 *   "s"     -> segundos con decimales (velocidad: 6,20 s)
 *   "mm:ss" -> minutos:segundos, pero se guarda en segundos (2000 m: 9:30 = 570)
 *   "nivel" -> nivel del Yo-Yo (17.5)
 *   "apto"  -> 1 si es apto, 0 si no (SDS)
 */

// Texto de ayuda según la unidad de la prueba
function textoAyuda(unidad) {
    if (unidad === 's') { return 'Escribe los segundos, por ejemplo 6,20.'; }
    if (unidad === 'mm:ss') { return 'Escribe minutos:segundos, por ejemplo 9:30.'; }
    if (unidad === 'nivel') { return 'Escribe el nivel alcanzado, por ejemplo 17.5.'; }
    if (unidad === 'apto') { return 'Escribe «apto» o «no apto».'; }
    return '';
}

// Ejemplo que sale dentro del campo vacío
function textoEjemplo(unidad) {
    if (unidad === 's') { return '6,20'; }
    if (unidad === 'mm:ss') { return '9:30'; }
    if (unidad === 'nivel') { return '17.5'; }
    if (unidad === 'apto') { return 'apto'; }
    return '';
}

// Convierte lo que escribe el usuario en un número. Si está mal escrito devuelve null.
function leerMarca(texto, unidad) {
    texto = texto.trim().toLowerCase();

    if (unidad === 'mm:ss') {
        var partes = texto.split(':');
        if (partes.length !== 2 || partes[1].length !== 2) {
            return null;
        }
        var minutos = Number(partes[0]);
        var segundos = Number(partes[1]);
        if (partes[0] === '' || isNaN(minutos) || isNaN(segundos) || segundos >= 60) {
            return null;
        }
        return minutos * 60 + segundos;
    }

    if (unidad === 'apto') {
        if (texto === 'apto' || texto === 'si' || texto === 'sí') {
            return 1;
        }
        if (texto === 'no apto' || texto === 'no') {
            return 0;
        }
        return null;
    }

    // Segundos o nivel: un número normal (aceptamos coma o punto)
    var numero = Number(texto.replace(',', '.'));
    if (texto === '' || isNaN(numero) || numero <= 0) {
        return null;
    }
    return numero;
}

// Al revés que leerMarca: 570 -> "9:30", 1 -> "apto". Sirve para rellenar un campo al editar
function textoMarca(valor, unidad) {
    if (unidad === 's') { return numeroES(valor, 2); }
    if (unidad === 'nivel') { return String(Number(valor)); }
    return formatearMarca(valor, unidad).toLowerCase();
}

// Escribe una marca de forma bonita: 6,20 s · 8:30 · nivel 17.5 · Apto
function formatearMarca(valor, unidad) {
    valor = Number(valor);
    if (unidad === 'mm:ss') {
        var minutos = Math.floor(valor / 60);
        var segundos = Math.round(valor - minutos * 60);
        if (segundos < 10) {
            return minutos + ':0' + segundos;
        }
        return minutos + ':' + segundos;
    }
    if (unidad === 'nivel') {
        return 'nivel ' + valor;
    }
    if (unidad === 'apto') {
        if (valor >= 1) {
            return 'Apto';
        }
        return 'No apto';
    }
    return numeroES(valor, 2) + ' s';
}

// ¿Hay algún mínimo con el que comparar?
function hayMinimos(minimos) {
    return Object.keys(minimos).length > 0;
}

// Qué decir cuando no hay ningún mínimo (HTML)
function textoSinMinimos(premium) {
    if (premium) {
        return 'No tienes ningún mínimo con el que comparar. <a href="#minimos">Pon los que te exigen a ti</a>.';
    }
    return '<a href="#minimos">Pon los mínimos que te exigen</a> y te diremos si los cumples. Los oficiales de cada categoría son del plan Premium.';
}

// ¿La marca cumple el mínimo? En las pruebas de tiempo gana el número más bajo.
function cumpleMinimo(valor, minimo, menorEsMejor) {
    if (menorEsMejor) {
        return valor <= minimo;
    }
    return valor >= minimo;
}

// Cuánto le falta para el mínimo, de 0 a 1 (1 = lo cumple). Sirve para el ancho de la barra.
function progresoMinimo(valor, minimo, menorEsMejor) {
    if (valor <= 0 || minimo <= 0) {
        return 0;
    }
    var progreso;
    if (menorEsMejor) {
        progreso = minimo / valor;
    } else {
        progreso = valor / minimo;
    }
    if (progreso > 1) {
        progreso = 1;
    }
    return progreso;
}

// Texto con lo que le falta a una marca para llegar al mínimo, por ejemplo "Tienes que bajar 8 segundos"
function textoLoQueFalta(valor, minimo, prueba) {
    var menorEsMejor = Number(prueba.menor_es_mejor) === 1;
    if (prueba.unidad === 'apto') {
        return 'Necesitas ser apto';
    }
    if (prueba.unidad === 'nivel') {
        return 'Tienes que llegar al nivel ' + minimo;
    }
    var diferencia;
    if (menorEsMejor) {
        diferencia = valor - minimo;     // en tiempos hay que bajar
    } else {
        diferencia = minimo - valor;
    }
    if (prueba.unidad === 'mm:ss') {
        return 'Tienes que bajar ' + Math.round(diferencia) + ' segundos';
    }
    return 'Tienes que bajar ' + numeroES(diferencia, 2) + ' s';
}

// Última marca de una prueba. "marcas" viene ordenada de la más nueva a la más antigua.
function ultimaMarca(marcas, idPrueba) {
    for (var i = 0; i < marcas.length; i++) {
        if (Number(marcas[i].id_prueba) === Number(idPrueba)) {
            return marcas[i];
        }
    }
    return null;
}

// HTML de una prueba comparada con su mínimo (panel, comparativa e informe).
// Devuelve '' si no te exigen esa prueba.
function htmlPruebaMinimo(prueba, marcas, minimos, conDetalles) {
    var minimo = minimos[prueba.id_prueba];
    if (minimo === undefined) {
        return '';
    }
    var menorEsMejor = Number(prueba.menor_es_mejor) === 1;
    var marca = ultimaMarca(marcas, prueba.id_prueba);

    var textoEstado = 'Sin marca';
    var claseEstado = 'sin';
    var textoMarca = '–';
    var progreso = 0;
    var claseBarra = 'barra';

    if (marca !== null) {
        var valor = Number(marca.valor);
        textoMarca = formatearMarca(valor, prueba.unidad);
        progreso = progresoMinimo(valor, minimo, menorEsMejor);
        if (cumpleMinimo(valor, minimo, menorEsMejor)) {
            textoEstado = 'Cumple';
            claseEstado = 'ok';
        } else {
            textoEstado = 'No cumple';
            claseEstado = 'no';
            claseBarra = 'barra alerta';
        }
    }

    var textoMinimo = formatearMarca(minimo, prueba.unidad);

    var html = '<div class="prueba-minimo">'
        + '<div class="fila"><strong>' + escaparHtml(prueba.nombre) + '</strong>'
        + '<span class="pastilla ' + claseEstado + '">' + textoEstado + '</span></div>'
        + '<div class="prueba-datos"><span>Tu marca: <b>' + escaparHtml(textoMarca) + '</b></span>'
        + '<span>Mínimo: <b>' + escaparHtml(textoMinimo) + '</b></span></div>'
        + '<div class="' + claseBarra + '"><span style="width: ' + Math.round(progreso * 100) + '%"></span></div>';
    if (conDetalles && prueba.descripcion) {
        html += '<p class="prueba-nota">' + escaparHtml(prueba.descripcion) + '</p>';
    }
    if (conDetalles && menorEsMejor) {
        html += '<p class="prueba-nota">Es una prueba de tiempo: cuanto más bajo, mejor.</p>';
    }
    html += '</div>';
    return html;
}
