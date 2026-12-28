/*
 * Abrir un acta en PDF. Lo usa js/acta.js.
 *
 * Un PDF normal lleva dentro el texto, así que se lee exacto, sin tener que reconocer letras en
 * una imagen. Si es un PDF escaneado (solo una foto), no hay texto y se lee como una captura.
 * También ocurre todo en el dispositivo: el PDF no se envía a ningún sitio.
 *
 * De Internet se descarga PDF.js, el lector de PDF de Mozilla (unos 400 KB la primera vez).
 */
var PDF_LECTOR = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/';
var PDF_MAX_PAGINAS = 8;
var PDF_ANCHO = 1600;        // ancho en píxeles con el que se dibuja cada página

function actaEsPdf(archivo) {
    return archivo.type === 'application/pdf' || /\.pdf$/i.test(archivo.name || '');
}

// Devuelve las páginas del PDF: [{ lienzo, lineas }]. "lineas" es null si la página no tiene texto.
function actaAbrirPdf(archivo) {
    var pdfjs;
    return import(PDF_LECTOR + 'legacy/build/pdf.min.mjs').catch(function () {
        throw new Error('conexion');
    }).then(function (modulo) {
        pdfjs = modulo;
        pdfjs.GlobalWorkerOptions.workerSrc = PDF_LECTOR + 'legacy/build/pdf.worker.min.mjs';
        return archivo.arrayBuffer();
    }).then(function (contenido) {
        return pdfjs.getDocument({
            data: contenido,
            isEvalSupported: false,      // que un PDF malicioso no pueda ejecutar código
            cMapUrl: PDF_LECTOR + 'cmaps/',
            cMapPacked: true,
            standardFontDataUrl: PDF_LECTOR + 'standard_fonts/'
        }).promise.catch(function () {
            throw new Error('pdf');      // está dañado o tiene contraseña
        });
    }).then(function (pdf) {
        var paginas = [];
        var pasos = Promise.resolve();
        for (var i = 1; i <= Math.min(pdf.numPages, PDF_MAX_PAGINAS); i++) {
            pasos = pasos.then(actaLeerPagina.bind(null, pdfjs, pdf, i, paginas));
        }
        return pasos.then(function () {
            return paginas;
        });
    });
}

function actaLeerPagina(pdfjs, pdf, numero, paginas) {
    return pdf.getPage(numero).then(function (pagina) {
        var vista = pagina.getViewport({ scale: PDF_ANCHO / pagina.getViewport({ scale: 1 }).width });
        var lienzo = document.createElement('canvas');
        lienzo.width = Math.round(vista.width);
        lienzo.height = Math.round(vista.height);
        return pagina.render({
            canvasContext: lienzo.getContext('2d', { willReadFrequently: true }),
            viewport: vista
        }).promise.then(function () {
            return pagina.getTextContent();
        }).then(function (texto) {
            var lineas = actaLineasDelPdf(pdfjs, texto.items, vista);
            paginas.push({ lienzo: lienzo, lineas: lineas.length > 3 ? lineas : null });
        });
    });
}

// El PDF da trozos sueltos de texto con su posición. Juntamos los que van seguidos en la misma
// línea; si hay un hueco grande, es otra columna y queda aparte.
function actaLineasDelPdf(pdfjs, trozos, vista) {
    var piezas = [];
    trozos.forEach(function (trozo) {
        if (!trozo.str || trozo.str.trim() === '') {
            return;
        }
        var posicion = pdfjs.Util.transform(vista.transform, trozo.transform);
        var alto = Math.sqrt(posicion[2] * posicion[2] + posicion[3] * posicion[3]);
        piezas.push({
            texto: trozo.str, x0: posicion[4], x1: posicion[4] + trozo.width * vista.scale,
            y0: posicion[5] - alto * 0.8, y1: posicion[5] + alto * 0.1
        });
    });
    piezas.sort(function (a, b) {
        return a.y1 - b.y1;
    });

    // Primero las filas (la misma altura) y luego, dentro de cada una, de izquierda a derecha
    var filas = [];
    piezas.forEach(function (pieza) {
        var fila = filas[filas.length - 1];
        if (fila && Math.abs(fila[0].y1 - pieza.y1) < (pieza.y1 - pieza.y0) * 0.5) {
            fila.push(pieza);
        } else {
            filas.push([pieza]);
        }
    });
    var lineas = [];
    filas.forEach(function (fila) {
        fila.sort(function (a, b) {
            return a.x0 - b.x0;
        });
        var actual = null;
        fila.forEach(function (pieza) {
            var alto = pieza.y1 - pieza.y0;
            if (actual !== null && pieza.x0 - actual.x1 < alto * 1.2) {
                actual.texto += (pieza.x0 - actual.x1 > alto * 0.15 ? ' ' : '') + pieza.texto;
                actual.x1 = Math.max(actual.x1, pieza.x1);
                actual.y0 = Math.min(actual.y0, pieza.y0);
                actual.y1 = Math.max(actual.y1, pieza.y1);
            } else {
                actual = { texto: pieza.texto, x0: pieza.x0, y0: pieza.y0, x1: pieza.x1, y1: pieza.y1 };
                lineas.push(actual);
            }
        });
    });
    lineas.forEach(function (linea) {
        linea.texto = linea.texto.replace(/\s+/g, ' ').trim();
    });
    return lineas;
}
