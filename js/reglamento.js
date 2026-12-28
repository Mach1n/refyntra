/*
 * El reglamento oficial: las Reglas de Juego del IFAB en español (PDF).
 *
 * No guardamos una copia: enlazamos la del propio IFAB, que es quien tiene los derechos.
 * Cada pregunta sabe en qué regla, apartado y página está su respuesta (tabla "preguntas").
 *
 * Cuando salga una edición nueva: cambia esto y repasa las páginas y las preguntas.
 */
var REGLAMENTO_EDICION = '2026/27';
var REGLAMENTO_PDF = 'https://downloads.theifab.com/downloads/reglas-de-juego-202627-paginas-individuales?l=es';

// Dónde está escrita la norma de una pregunta, con un enlace a esa página del PDF.
// Devuelve '' si la pregunta no tiene referencia.
function citaReglamento(referencia, pagina) {
    if (!referencia) {
        return '';
    }
    return '<p class="cita-reglamento">' + icono('libro')
        + '<span><strong>Dónde lo dice:</strong> ' + escaparHtml(referencia) + ' (Reglas de Juego ' + REGLAMENTO_EDICION + ', pág. ' + Number(pagina) + '). '
        + '<a href="' + REGLAMENTO_PDF + '#page=' + Number(pagina) + '" target="_blank" rel="noopener">Abrir el reglamento en esa página</a></span></p>';
}
