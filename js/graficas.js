/*
 * Gráficas con la librería Chart.js.
 *
 * Uso:
 *   dibujarGrafica('id-del-canvas', {
 *       tipo: 'linea',            // 'linea' o 'barras'
 *       etiquetas: ['05/10/2026', ...],
 *       valores: [7, 8, ...],
 *       titulo: 'Autoevaluación',
 *       min: 0, max: 10,          // opcional
 *       color: 'lavanda',         // opcional ('coral' por defecto)
 *       minimo: 510,              // opcional: dibuja una línea discontinua con el mínimo
 *       formato: function (valor) { return ...; },  // opcional: cómo escribir los valores
 *                                                   //   (por ejemplo 545 -> "9:05")
 *       invertir: true            // opcional: el eje vertical al revés (los números bajos arriba)
 *   });
 *
 * Los colores se leen de las variables del CSS, así funcionan en modo claro y en modo oscuro.
 * Cada gráfica tiene también una tabla con los mismos datos (para quien no puede ver la gráfica).
 */

// Lee el valor de una variable del CSS, por ejemplo colorDelCss('--coral-osc') -> "#C23020"
function colorDelCss(nombre) {
    return getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();
}

// Devuelve la gráfica creada (o null), por si hay que borrarla luego con .destroy()
function dibujarGrafica(idCanvas, opciones) {
    if (typeof Chart === 'undefined') {
        return null;   // sin conexión no carga Chart.js: se queda la tabla de datos
    }

    var tipo = 'line';
    if (opciones.tipo === 'barras') {
        tipo = 'bar';
    }
    var color = colorDelCss('--coral-osc');
    if (opciones.color === 'lavanda') {
        color = colorDelCss('--lavanda-osc');
    }
    var fondo = color + '22';   // el mismo color, casi transparente
    if (tipo === 'bar') {
        fondo = color;
    }

    // La serie principal (las marcas, las notas...)
    var series = [{
        label: opciones.titulo,
        data: opciones.valores,
        borderColor: color,
        backgroundColor: fondo,
        pointBackgroundColor: color,
        pointRadius: 4,
        borderWidth: 3,
        tension: 0.25,
        fill: false
    }];

    // Línea del mínimo: el mismo valor repetido en todos los puntos, con raya discontinua
    var conLeyenda = false;
    if (opciones.minimo !== undefined && opciones.minimo !== null) {
        var linea = [];
        for (var i = 0; i < opciones.valores.length; i++) {
            linea.push(opciones.minimo);
        }
        series.push({
            label: 'Mínimo de tu categoría',
            data: linea,
            borderColor: colorDelCss('--lavanda-osc'),
            borderDash: [6, 6],
            borderWidth: 2,
            pointRadius: 0,
            fill: false
        });
        conLeyenda = true;   // con dos líneas hace falta la leyenda para saber cuál es cuál
    }

    // Cómo se escriben los números del eje vertical y de la etiqueta al pasar el ratón.
    // Si no nos dan un formato, se escriben tal cual.
    var formato = opciones.formato;
    if (formato === undefined) {
        formato = function (valor) {
            return valor;
        };
    }

    var colorTexto = colorDelCss('--apagado');
    return new Chart(document.getElementById(idCanvas), {
        type: tipo,
        data: { labels: opciones.etiquetas, datasets: series },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: conLeyenda, labels: { color: colorTexto } },
                tooltip: {
                    callbacks: {
                        // Texto al pasar el ratón por un punto, por ejemplo "2000 m: 9:05"
                        label: function (contexto) {
                            return contexto.dataset.label + ': ' + formato(contexto.parsed.y);
                        }
                    }
                }
            },
            scales: {
                x: { ticks: { color: colorTexto }, grid: { display: false } },
                y: {
                    min: opciones.min,
                    max: opciones.max,
                    reverse: opciones.invertir === true,   // true = los valores más bajos arriba
                    grid: { color: colorDelCss('--borde') },
                    ticks: {
                        color: colorTexto,
                        // Números del eje vertical
                        callback: function (valor) {
                            return formato(valor);
                        }
                    }
                }
            }
        }
    });
}
