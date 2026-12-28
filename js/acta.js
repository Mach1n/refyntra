/*
 * Leer un acta para rellenar el partido. Admite capturas y PDF, y dos formatos:
 *   - La "Ficha de partido" de la web de la federación (este archivo).
 *   - El acta oficial, con "GOLES MARCADOS" y "TARJETAS" (js/acta_oficial.js).
 *
 * Todo ocurre en el dispositivo: el acta no se manda a ningún sitio ni se guarda, porque en ella
 * salen los nombres de los jugadores. De Internet solo se descargan los lectores: el de texto en
 * imágenes (Tesseract, unos 4 MB la primera vez) y el de PDF (js/acta_pdf.js).
 *
 * Uso:
 *   leerActa(archivos, function (porcentaje) { ... }).then(function (datos) { ... });
 *
 * Cómo lo hace:
 *   1. Abre los archivos. Cada captura o página de PDF es una página { lienzo, lineas }.
 *   2. Lee el texto de las páginas que no lo traen ya (las de PDF normales sí lo traen).
 *   3. Mira qué formato es y saca los datos.
 *   4. En la ficha, las tarjetas se buscan por su color, y el marcador y los minutos se leen varias
 *      veces. Si dos lecturas no coinciden, ese dato queda marcado como dudoso.
 *   5. Si la letra es tan pequeña que no reconoce los títulos, lo intenta por zonas.
 * Puede equivocarse: el usuario siempre ve los datos en el formulario y los corrige antes de guardar.
 */
var ACTA_CDN = 'https://cdn.jsdelivr.net/npm/';
var ACTA_LECTOR = ACTA_CDN + 'tesseract.js@7.0.0/dist/tesseract.min.js';
var ACTA_LECTOR_HUELLA = 'sha384-2BQ3U3OdKOb0Uczxqr41I9UvZkzr4V9Hv8uSzMMZAlmhsFClvdZX5wi5fDCzG+tM';
var ACTA_MAX_PIXELES = 14000000;   // los móviles no admiten imágenes de trabajo mucho mayores

var actaLector = null;             // promesa con el lector ya preparado
var actaAvance = null;             // función a la que se le cuenta el progreso

function leerActa(archivos, alAvanzar) {
    actaAvance = alAvanzar;
    var paginas = [];
    var pasos = Promise.resolve();
    archivos.forEach(function (archivo) {
        pasos = pasos.then(function () {
            return actaAbrir(archivo);
        }).then(function (nuevas) {
            paginas = paginas.concat(nuevas);
        });
    });
    return pasos.then(function () {
        return actaLeerTextos(paginas);
    }).then(function () {
        return actaSacarDatos(paginas);
    }).then(function (datos) {
        actaRevisar(datos);
        datos.paginas = paginas.map(function (pagina) {
            return pagina.lienzo;
        });
        return datos;
    });
}

// Un archivo -> sus páginas
function actaAbrir(archivo) {
    if (actaEsPdf(archivo)) {
        return actaAbrirPdf(archivo);
    }
    return actaAbrirImagen(archivo).then(function (lienzo) {
        return [{ lienzo: lienzo, lineas: null }];
    });
}

// Reconoce el texto de las páginas que son solo una imagen
function actaLeerTextos(paginas) {
    var pasos = Promise.resolve();
    paginas.forEach(function (pagina) {
        pagina.exacta = pagina.lineas !== null;
        if (pagina.exacta) {
            return;
        }
        pasos = pasos.then(function () {
            var todo = { x0: 0, y0: 0, x1: pagina.lienzo.width, y1: pagina.lienzo.height };
            return actaLeerZona(pagina.lienzo, todo, actaEscala(pagina.lienzo), '11', '');
        }).then(function (lineas) {
            pagina.lineas = lineas;
        });
    });
    return pasos;
}

function actaSacarDatos(paginas) {
    // Acta oficial: ponemos las páginas una debajo de otra, con el mismo ancho, y la leemos entera
    var esOficial = paginas.some(function (pagina) {
        return actaEsOficial(pagina.lineas);
    });
    if (esOficial) {
        var todas = [];
        var altura = 0;
        paginas.forEach(function (pagina) {
            var escala = 1000 / pagina.lienzo.width;
            pagina.lineas.forEach(function (linea) {
                todas.push({
                    texto: linea.texto, x0: linea.x0 * escala, x1: linea.x1 * escala,
                    y0: altura + linea.y0 * escala, y1: altura + linea.y1 * escala,
                    // Para poder volver a leer esa parte de la imagen. En un PDF con texto no hace falta.
                    origen: pagina.exacta ? null : { lienzo: pagina.lienzo, linea: linea }
                });
            });
            altura += pagina.lienzo.height * escala;
        });
        return actaRepasarOficial(actaInterpretarOficial(todas, 1000));
    }

    // Ficha de la web: cada página por separado, y juntamos lo que diga cada una
    var datos = null;
    var pasos = Promise.resolve();
    paginas.forEach(function (pagina) {
        pasos = pasos.then(function () {
            return actaSacarFicha(pagina);
        }).then(function (nuevos) {
            datos = datos === null ? nuevos : actaJuntar(datos, nuevos);
        });
    });
    return pasos.then(function () {
        return datos;
    });
}

function actaSacarFicha(pagina) {
    var datos = actaInterpretar(pagina.lineas, actaBuscarTarjetas(pagina.lienzo), pagina.lienzo.width);
    if (pagina.exacta) {
        // El texto viene del propio PDF: no hay nada que volver a leer
        actaMarcadorExacto(pagina.lineas, datos);
        datos.tarjetas.forEach(function (tarjeta) {
            tarjeta.duda = tarjeta.minuto === null;
        });
        return datos;
    }
    return actaRepasarMarcador(pagina.lienzo, datos).then(function () {
        return actaRepasarMinutos(pagina.lienzo, datos);
    }).then(function () {
        if (datos.goles_local === null && datos.marcadorLista === null) {
            return actaLeerPorZonas(pagina.lienzo, datos);
        }
    }).then(function () {
        return datos;
    });
}

// Completa los datos de una página con los de la siguiente
function actaJuntar(datos, otros) {
    for (var campo in datos) {
        if (datos[campo] === null) {
            datos[campo] = otros[campo];
        }
    }
    datos.tarjetas = datos.tarjetas.concat(otros.tarjetas);
    datos.dudas = datos.dudas.concat(otros.dudas);
    datos.golesContados += otros.golesContados;
    datos.letraPequena = datos.letraPequena && otros.letraPequena;
    return datos;
}

function actaDatosVacios() {
    return {
        fecha: null, competicion: null, categoria: null, campo: null,
        equipo_local: null, equipo_visitante: null, goles_local: null, goles_visitante: null,
        tarjetas: [], golesContados: 0, marcadorLista: null, zonaMarcador: null,
        dudas: [], letraPequena: false
    };
}

// ---------- Imagen ----------

function actaAbrirImagen(archivo) {
    return new Promise(function (resolver, fallar) {
        var direccion = URL.createObjectURL(archivo);
        var imagen = new Image();
        imagen.onload = function () {
            // Una foto enorme se reduce para que quepa en la memoria de un móvil
            var reduccion = Math.min(1, Math.sqrt(ACTA_MAX_PIXELES / (imagen.naturalWidth * imagen.naturalHeight)));
            var lienzo = document.createElement('canvas');
            lienzo.width = Math.round(imagen.naturalWidth * reduccion);
            lienzo.height = Math.round(imagen.naturalHeight * reduccion);
            var dibujo = lienzo.getContext('2d', { willReadFrequently: true });
            dibujo.fillStyle = '#fff';
            dibujo.fillRect(0, 0, lienzo.width, lienzo.height);
            dibujo.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
            URL.revokeObjectURL(direccion);
            resolver(lienzo);
        };
        imagen.onerror = function () {
            URL.revokeObjectURL(direccion);
            fallar(new Error('imagen'));
        };
        imagen.src = direccion;
    });
}

// El lector acierta más con la letra grande: ampliamos hasta 3 veces, sin pasarnos de tamaño
function actaEscala(lienzo) {
    return Math.min(3, Math.sqrt(ACTA_MAX_PIXELES / (lienzo.width * lienzo.height)));
}

// ---------- Tarjetas: se buscan por el color ----------

function actaColorTarjeta(r, g, b) {
    if (r > 185 && g > 135 && b < 165 && r - b > 65 && r - g < 75) {
        return 'Amarilla';
    }
    if (r > 150 && g < 80 && b < 90) {
        return 'Roja';
    }
    return null;
}

// Devuelve los rectángulos con forma de tarjeta: más altos que anchos y casi llenos de color.
// Así se descartan los balones y las flechas, que también son rojos.
function actaBuscarTarjetas(lienzo) {
    var ancho = lienzo.width;
    var alto = lienzo.height;
    var puntos = lienzo.getContext('2d').getImageData(0, 0, ancho, alto).data;
    var visto = new Uint8Array(ancho * alto);
    var encontradas = [];

    for (var inicio = 0; inicio < ancho * alto; inicio++) {
        if (visto[inicio] === 1) {
            continue;
        }
        var tipo = actaColorTarjeta(puntos[inicio * 4], puntos[inicio * 4 + 1], puntos[inicio * 4 + 2]);
        if (tipo === null) {
            continue;
        }
        // Recorremos toda la mancha de ese color, de vecino en vecino
        var mancha = { tipo: tipo, x0: ancho, y0: alto, x1: 0, y1: 0, puntos: 0 };
        var cola = [inicio];
        visto[inicio] = 1;
        while (cola.length > 0) {
            var punto = cola.pop();
            var x = punto % ancho;
            var y = (punto - x) / ancho;
            mancha.puntos++;
            mancha.x0 = Math.min(mancha.x0, x);
            mancha.x1 = Math.max(mancha.x1, x + 1);
            mancha.y0 = Math.min(mancha.y0, y);
            mancha.y1 = Math.max(mancha.y1, y + 1);
            var vecinos = [];
            if (x > 0) { vecinos.push(punto - 1); }
            if (x < ancho - 1) { vecinos.push(punto + 1); }
            if (y > 0) { vecinos.push(punto - ancho); }
            if (y < alto - 1) { vecinos.push(punto + ancho); }
            for (var i = 0; i < vecinos.length; i++) {
                var v = vecinos[i];
                if (visto[v] === 0 && actaColorTarjeta(puntos[v * 4], puntos[v * 4 + 1], puntos[v * 4 + 2]) === tipo) {
                    visto[v] = 1;
                    cola.push(v);
                }
            }
        }
        var w = mancha.x1 - mancha.x0;
        var h = mancha.y1 - mancha.y0;
        if (w >= 3 && h >= 5 && h <= 120 && h / w >= 1.15 && h / w <= 2.4 && mancha.puntos / (w * h) > 0.75) {
            encontradas.push(mancha);
        }
    }
    return encontradas;
}

// ---------- Lector de texto ----------

function actaPrepararLector() {
    if (actaLector === null) {
        actaLector = actaDescargarLector().then(function () {
            return Tesseract.createWorker('spa', 1, {
                workerPath: ACTA_CDN + 'tesseract.js@7.0.0/dist/worker.min.js',
                corePath: ACTA_CDN + 'tesseract.js-core@7.0.0',
                langPath: ACTA_CDN + '@tesseract.js-data/spa@1.0.0/4.0.0_best_int',
                logger: function (aviso) {
                    if (aviso.status === 'recognizing text' && actaAvance !== null) {
                        actaAvance(Math.round(aviso.progress * 100));
                    }
                }
            });
        });
        actaLector.catch(function () {
            actaLector = null;     // para poder intentarlo otra vez
        });
    }
    return actaLector;
}

function actaDescargarLector() {
    return new Promise(function (resolver, fallar) {
        if (window.Tesseract) {
            resolver();
            return;
        }
        var etiqueta = document.createElement('script');
        etiqueta.src = ACTA_LECTOR;
        etiqueta.integrity = ACTA_LECTOR_HUELLA;
        etiqueta.crossOrigin = 'anonymous';
        etiqueta.onload = resolver;
        etiqueta.onerror = function () {
            etiqueta.remove();
            fallar(new Error('conexion'));
        };
        document.head.appendChild(etiqueta);
    });
}

// Lee una zona de la imagen ampliada. Devuelve líneas { texto, x0, y0, x1, y1 } con las
// posiciones de la imagen original.
// modo: '11' = textos sueltos, '7' = una sola línea. caracteres: los únicos permitidos ('' = todos)
function actaLeerZona(lienzo, zona, escala, modo, caracteres) {
    var recorte = document.createElement('canvas');
    recorte.width = Math.max(1, Math.round((zona.x1 - zona.x0) * escala));
    recorte.height = Math.max(1, Math.round((zona.y1 - zona.y0) * escala));
    var dibujo = recorte.getContext('2d');
    dibujo.imageSmoothingQuality = 'high';
    dibujo.drawImage(lienzo, zona.x0, zona.y0, zona.x1 - zona.x0, zona.y1 - zona.y0, 0, 0, recorte.width, recorte.height);

    return actaPrepararLector().then(function (lector) {
        return lector.setParameters({
            tessedit_pageseg_mode: modo,
            tessedit_char_whitelist: caracteres
        }).then(function () {
            return lector.recognize(recorte, {}, { text: true, blocks: true });
        });
    }).then(function (resultado) {
        var lineas = [];
        (resultado.data.blocks || []).forEach(function (bloque) {
            bloque.paragraphs.forEach(function (parrafo) {
                parrafo.lines.forEach(function (linea) {
                    lineas.push({
                        texto: linea.text.trim(),
                        x0: zona.x0 + linea.bbox.x0 / escala,
                        y0: zona.y0 + linea.bbox.y0 / escala,
                        x1: zona.x0 + linea.bbox.x1 / escala,
                        y1: zona.y0 + linea.bbox.y1 / escala
                    });
                });
            });
        });
        return lineas;
    });
}

// ---------- Entender el texto ----------

function actaCentro(linea) {
    return (linea.x0 + linea.x1) / 2;
}

// Las líneas que son un título del acta ("GOLES", "Titulares:"...)
function actaTitulos(lineas, expresion) {
    return lineas.filter(function (linea) {
        return expresion.test(linea.texto);
    });
}

// "C.D. SAN MAMED" -> "C.D. San Mamed". Las siglas y las letras sueltas se quedan en mayúsculas.
function actaNombre(texto) {
    // El lector a veces junta la "B" del filial con el nombre: "ROBLEDAB" -> "ROBLEDA B"
    var limpio = texto.replace(/[^\wáéíóúüñç.,'ºª() -]/gi, '').trim();
    var separado = limpio.replace(/([A-ZÑ]{2}[AEIOUÁÉÍÓÚ])B$/, function (todo, resto) {
        return /CLU$/.test(resto) ? todo : resto + ' B';
    });
    return separado.split(/\s+/).map(function (palabra) {
        if (palabra.indexOf('.') !== -1 || palabra.length === 1 || !/[aeiouáéíóúü]/i.test(palabra)) {
            return palabra.toUpperCase();
        }
        // También la letra que va detrás de un guion: "Monte-Alto"
        return palabra.toLowerCase().replace(/(^|-)([a-záéíóúüñ])/g, function (todo, guion, letra) {
            return guion + letra.toUpperCase();
        });
    }).join(' ');
}

// "19-12-2026" en cualquier parte del texto -> "2026-12-19". null si no hay ninguna.
function actaFecha(texto) {
    var encontrado = texto.match(/(\d{1,2})[-\/.](\d{1,2})[-\/.](20\d{2})/);
    if (!encontrado || Number(encontrado[1]) > 31 || Number(encontrado[2]) > 12) {
        return null;
    }
    return encontrado[3] + '-' + ('0' + encontrado[2]).slice(-2) + '-' + ('0' + encontrado[1]).slice(-2);
}

// "SEGUNDA (LUGO | GRUPO 2)" -> "Segunda"; "2ª XUVENIL - Amistoso" -> "2ª Xuvenil"
function actaCategoria(texto) {
    var nombre = texto.replace(/\(.*$/, '').replace(/\s+-\s+(amistoso|copa|torneo).*$/i, '').trim();
    return nombre.length < 4 ? null : actaNombre(nombre).slice(0, 60);
}

// Lo que pone después de una etiqueta: "Campo: O Souto" -> "O Souto". A veces el valor está en
// otro trozo, a la derecha y a la misma altura. null si no está.
function actaEtiqueta(lineas, expresion) {
    for (var i = 0; i < lineas.length; i++) {
        var etiqueta = lineas[i].texto.match(expresion);
        if (!etiqueta) {
            continue;
        }
        var resto = lineas[i].texto.slice(etiqueta[0].length);
        if (/^\s*[:.]?\s*$/.test(resto)) {
            var vecina = null;
            for (var j = 0; j < lineas.length; j++) {
                if (lineas[j].x0 >= lineas[i].x1 && Math.abs(lineas[j].y1 - lineas[i].y1) < (lineas[i].y1 - lineas[i].y0) * 0.6
                        && (vecina === null || lineas[j].x0 < vecina.x0)) {
                    vecina = lineas[j];
                }
            }
            if (vecina !== null) {
                return vecina.texto;
            }
        } else if (/^\s*[:.]/.test(resto)) {
            return resto.replace(/^\s*[:.]\s*/, '').trim();
        }
    }
    return null;
}

// Fecha, competición, categoría y campo: se escriben parecido en los dos formatos
function actaDatosGenerales(lineas, ancho, datos) {
    for (var i = 0; i < lineas.length; i++) {
        var texto = lineas[i].texto;
        // "Fecha cierre" es cuando se cerró el acta, no cuando se jugó
        if (!/cierre/i.test(texto) && (datos.fecha === null || /fecha/i.test(texto))) {
            datos.fecha = actaFecha(texto) || datos.fecha;
        }
        // "SEGUNDA (LUGO | GRUPO 2)   Jornada 9". A veces "Jornada" sale en una línea aparte.
        var encontrado = texto.match(/^(.*?)\s*\bJornada\s*:?\s*\d*/i);
        if (encontrado) {
            datos.competicion = 'Liga';
            var nombre = encontrado[1];
            for (var j = 0; nombre.length < 4 && j < lineas.length; j++) {
                var hueco = lineas[i].x0 - lineas[j].x1;
                if (Math.abs(lineas[j].y0 - lineas[i].y0) < lineas[i].y1 - lineas[i].y0 && hueco > 0 && hueco < ancho * 0.05) {
                    nombre = lineas[j].texto;
                }
            }
            datos.categoria = actaCategoria(nombre) || datos.categoria;
        }
    }
    var competicion = actaEtiqueta(lineas, /^Competici[oó]n/i) || actaEtiqueta(lineas, /^Categor[ií]a/i);
    if (competicion !== null) {
        datos.categoria = actaCategoria(competicion) || datos.categoria;
    }
    var tipo = (competicion || '') + ' ' + (datos.categoria || '');
    if (/copa/i.test(tipo)) { datos.competicion = 'Copa'; }
    if (/torneo/i.test(tipo)) { datos.competicion = 'Torneo'; }
    if (/play.?off|promoci/i.test(tipo)) { datos.competicion = 'Play-off'; }
    if (/amistoso/i.test(tipo)) { datos.competicion = 'Amistoso'; }

    var campo = actaEtiqueta(lineas, /^(Estadio|Campo( de juego)?|Terreno de juego|Instalaci[oó]n)/i);
    var ciudad = actaEtiqueta(lineas, /^(Ciudad|Localidad|Poblaci[oó]n)/i);
    if (campo !== null) {
        if (ciudad !== null && campo.toLowerCase().indexOf(ciudad.toLowerCase()) === -1) {
            campo += ', ' + ciudad;
        }
        if (campo === campo.toUpperCase()) {
            campo = actaNombre(campo);
        }
        datos.campo = campo.slice(0, 100);
    }
}

// Saca los datos de una página de la ficha. Lo que no encuentra se queda en null.
function actaInterpretar(lineas, tarjetas, ancho) {
    var datos = actaDatosVacios();
    var goles = actaTitulos(lineas, /^GOLES\W*$/i)[0];
    var arbitros = actaTitulos(lineas, /^.?RBITROS\W*$/i)[0];
    var titulares = actaTitulos(lineas, /^Titulares/i).slice(0, 2);
    var titulosTarjetas = actaTitulos(lineas, /^TARJETAS/i);
    actaDatosGenerales(lineas, ancho, datos);

    // Equipos: el texto que hay encima de cada "Titulares", centrado con él
    titulares.sort(function (a, b) {
        return Math.abs(a.y0 - b.y0) < 40 ? a.x0 - b.x0 : a.y0 - b.y0;
    });
    titulares.forEach(function (titulo, posicion) {
        var mejor = null;
        lineas.forEach(function (linea) {
            var letras = linea.texto.replace(/[^a-záéíóúüñ]/gi, '').length;
            if (letras >= 3 && linea.y1 <= titulo.y0 && Math.abs(actaCentro(linea) - actaCentro(titulo)) < ancho * 0.04
                    && !/ficha|temporada|fecha|jornada/i.test(linea.texto) && (mejor === null || linea.y0 > mejor.y0)) {
                mejor = linea;
            }
        });
        if (mejor !== null) {
            datos[posicion === 0 ? 'equipo_local' : 'equipo_visitante'] = actaNombre(mejor.texto).slice(0, 80);
        }
    });

    // Goles: debajo del título hay una línea por gol, con el marcador que deja y el minuto
    if (goles) {
        var final = null;
        // Los cambios y las tarjetas también llevan minuto: nos quedamos con lo que está cerca del
        // título y por encima del estadio
        var estadio = actaTitulos(lineas, /^ESTADIO/i)[0];
        lineas.forEach(function (linea) {
            if (linea.y0 < goles.y1 || Math.abs(linea.x0 - goles.x0) > (goles.y1 - goles.y0) * 25
                    || (estadio && linea.y0 >= estadio.y0)) {
                return;
            }
            if (/\(\s*\d{1,3}\W*$/.test(linea.texto)) {
                datos.golesContados++;
            }
            var parcial = linea.texto.match(/(?:^|\s)(\d{1,2})\s*[-–—]\s*(\d{1,2})(?:\s|$)/);
            if (parcial && (final === null || linea.y0 > final.y0)) {
                final = { y0: linea.y0, local: Number(parcial[1]), visitante: Number(parcial[2]) };
            }
        });
        datos.marcadorLista = final;
    }

    // Marcador: está en grande entre los escudos, encima de "ÁRBITROS" o de "GOLES"
    var debajo = arbitros || goles;
    if (debajo) {
        var letra = debajo.y1 - debajo.y0;
        datos.zonaMarcador = {
            x0: Math.max(0, actaCentro(debajo) - letra * 3), x1: Math.min(ancho, actaCentro(debajo) + letra * 3),
            y0: Math.max(0, debajo.y0 - letra * 8), y1: debajo.y0 - letra
        };
    }

    // Tarjetas: solo valen las manchas de color que estén debajo de un título "TARJETAS"
    tarjetas.forEach(function (tarjeta) {
        var vale = titulosTarjetas.length === 0 || titulosTarjetas.some(function (titulo) {
            return tarjeta.y0 > titulo.y0;
        });
        if (!vale) {
            return;
        }
        // La línea de texto que está a su derecha, a la misma altura
        var medio = (tarjeta.y0 + tarjeta.y1) / 2;
        var fila = null;
        lineas.forEach(function (linea) {
            if (linea.x0 > tarjeta.x0 && linea.y0 <= medio && linea.y1 >= medio && (fila === null || linea.x0 < fila.x0)) {
                fila = linea;
            }
        });
        var lectura = fila === null ? null : actaMinuto(fila.texto);
        datos.tarjetas.push({
            tipo: tarjeta.tipo, minuto: lectura === null ? null : lectura.minuto,
            lectura: lectura, zona: tarjeta, fila: fila
        });
    });
    return datos;
}

// "PEREZ, ELOY (34')" -> { minuto: 34, segura: true }. null si no hay un minuto entre paréntesis.
// En las imágenes, el apóstrofo se lee a veces como un 7: "(167)" es en realidad "(16')".
// Por eso un "(17)" sin apóstrofo no es de fiar: puede ser "(17')" o "(1')".
function actaMinuto(texto) {
    var encontrado = texto.match(/[(\[{]\s*(\d{1,3})(?:\s*\+\s*\d+)?([^\d)\]}]{0,3})[)\]}]?\s*$/);
    if (!encontrado) {
        return null;
    }
    var cifras = encontrado[1];
    var conApostrofo = encontrado[2].trim() !== '';
    if (cifras.length === 3 && cifras.charAt(2) === '7' && !conApostrofo) {
        return { minuto: Number(cifras.slice(0, 2)), segura: true };
    }
    if (Number(cifras) > 130) {
        return null;
    }
    return { minuto: Number(cifras), segura: conApostrofo || cifras.length === 1 || cifras.slice(-1) !== '7' };
}

// En un PDF con texto, el marcador es la línea "1 - 4" que hay en su zona
function actaMarcadorExacto(lineas, datos) {
    var zona = datos.zonaMarcador;
    lineas.forEach(function (linea) {
        var marcador = linea.texto.match(/^(\d{1,2})\s*[-–—]\s*(\d{1,2})$/);
        if (marcador && zona !== null && linea.y0 < zona.y1 && actaCentro(linea) > zona.x0 && actaCentro(linea) < zona.x1) {
            datos.goles_local = Number(marcador[1]);
            datos.goles_visitante = Number(marcador[2]);
        }
    });
}

// ---------- Segunda lectura, ampliada, de lo más importante ----------

function actaRepasarMarcador(lienzo, datos) {
    if (datos.zonaMarcador === null || datos.zonaMarcador.y1 <= datos.zonaMarcador.y0) {
        return Promise.resolve();
    }
    return actaLeerZona(lienzo, datos.zonaMarcador, 3, '11', '0123456789-').then(function (lineas) {
        lineas.forEach(function (linea) {
            var marcador = linea.texto.match(/^-?(\d{1,2})\s*-\s*(\d{1,2})-?$/);
            if (marcador) {
                datos.goles_local = Number(marcador[1]);
                datos.goles_visitante = Number(marcador[2]);
            }
        });
    });
}

// El 8, el 5 y el 3 se confunden con facilidad. Leemos el minuto de cada tarjeta varias veces y
// a distintos tamaños: si no coinciden, gana el más repetido y queda como dudoso.
function actaRepasarMinutos(lienzo, datos) {
    var pasos = Promise.resolve();
    datos.tarjetas.forEach(function (tarjeta) {
        var alto = tarjeta.zona.y1 - tarjeta.zona.y0;
        var medio = (tarjeta.zona.y0 + tarjeta.zona.y1) / 2;
        var zona = {
            x0: tarjeta.zona.x1 + 2,
            x1: Math.min(lienzo.width, tarjeta.fila === null ? tarjeta.zona.x1 + alto * 40 : tarjeta.fila.x1 + alto),
            y0: Math.max(0, medio - alto * 0.95),
            y1: Math.min(lienzo.height, medio + alto * 0.95)
        };
        var lecturas = [tarjeta.lectura];

        pasos = pasos.then(function () {
            return actaLeerZona(lienzo, zona, 4, '7', '');
        }).then(function (lineas) {
            if (lineas.length === 0) {
                return;
            }
            var ultima = lineas[lineas.length - 1];
            lecturas.push(actaMinuto(ultima.texto));
            // Y ahora solo el final de la línea, donde está el minuto, sin admitir letras
            var final = { x0: ultima.x1 - alto * 3.2, x1: Math.min(lienzo.width, ultima.x1 + alto * 0.8), y0: zona.y0, y1: zona.y1 };
            return actaLeerZona(lienzo, final, 4, '7', "0123456789()'").then(function (cifras) {
                lecturas.push(actaMinuto(cifras.length === 0 ? '' : cifras[0].texto));
                return actaLeerZona(lienzo, final, 6, '7', "0123456789()'");
            }).then(function (cifras) {
                lecturas.push(actaMinuto(cifras.length === 0 ? '' : cifras[0].texto));
            });
        }).then(function () {
            actaVotarMinuto(tarjeta, lecturas);
        });
    });
    return pasos;
}

// Cada lectura es lo que devuelve actaMinuto() (o null)
function actaVotarMinuto(tarjeta, lecturas) {
    var votos = {};
    var validas = 0;
    var ganador = null;
    lecturas.forEach(function (lectura) {
        if (lectura === null || !lectura.segura) {
            return;
        }
        validas++;
        votos[lectura.minuto] = (votos[lectura.minuto] || 0) + 1;
        if (ganador === null || votos[lectura.minuto] > votos[ganador]) {
            ganador = lectura.minuto;
        }
    });
    if (ganador === null || votos[ganador] < 2) {
        tarjeta.minuto = null;       // mejor vacío que inventado
        tarjeta.duda = true;
        return;
    }
    tarjeta.minuto = ganador;
    tarjeta.duda = tarjeta.duda === true || votos[ganador] < validas;
}

// ---------- Capturas con la letra muy pequeña ----------

// En la ficha ancha (la de ordenador) sabemos dónde está cada cosa: cabecera arriba, un equipo a
// cada lado y los goles en el centro. Leyendo cada zona aparte se entiende mejor la letra pequeña.
// Todo lo que sale de aquí queda como dudoso.
function actaLeerPorZonas(lienzo, datos) {
    var w = lienzo.width;
    var h = lienzo.height;
    datos.letraPequena = true;
    if (w < h * 1.5) {
        return Promise.resolve();
    }
    return actaLeerZona(lienzo, { x0: 0, x1: w, y0: 0, y1: h * 0.052 }, 3, '6', '').then(function (lineas) {
        lineas.forEach(function (linea) {
            if (datos.fecha === null) {
                // Con la letra pequeña se pierde algún guion: "1912-2026"
                datos.fecha = actaFecha(linea.texto.replace(/(\d{2})\D?(\d{2})\D?(20\d{2})/, '$1-$2-$3'));
            }
        });
        return actaLeerZona(lienzo, { x0: w * 0.36, x1: w * 0.63, y0: h * 0.055, y1: h * 0.55 }, 3, '6', '');
    }).then(function (lineas) {
        lineas.forEach(function (linea) {
            var marcador = linea.texto.match(/(?:^|\s)(\d{1,2})\s*-\s*(\d{1,2})(?:\s|$)/);
            var letras = linea.texto.replace(/[^a-záéíóúñ]/gi, '').length;
            if (marcador && letras < 5 && datos.goles_local === null) {
                datos.goles_local = Number(marcador[1]);
                datos.goles_visitante = Number(marcador[2]);
            } else if (marcador && letras >= 5) {
                datos.golesContados++;
                datos.marcadorLista = { local: Number(marcador[1]), visitante: Number(marcador[2]) };
            }
            var campo = linea.texto.match(/ESTADIO\s*[:.]\s*(.+)$/i);
            if (campo && datos.campo === null) {
                datos.campo = campo[1].trim().slice(0, 100);
            }
        });
        return actaLeerZona(lienzo, { x0: w * 0.08, x1: w * 0.27, y0: h * 0.058, y1: h * 0.092 }, 3, '7', '');
    }).then(function (lineas) {
        if (datos.equipo_local === null && lineas.length > 0) {
            datos.equipo_local = actaNombre(lineas[0].texto).slice(0, 80) || null;
        }
        return actaLeerZona(lienzo, { x0: w * 0.72, x1: w * 0.91, y0: h * 0.058, y1: h * 0.092 }, 3, '7', '');
    }).then(function (lineas) {
        if (datos.equipo_visitante === null && lineas.length > 0) {
            datos.equipo_visitante = actaNombre(lineas[0].texto).slice(0, 80) || null;
        }
    });
}

// Compara unos datos con otros y apunta lo que conviene que mire el usuario
function actaRevisar(datos) {
    var lista = datos.marcadorLista;
    if (datos.goles_local === null && lista !== null) {
        datos.goles_local = lista.local;
        datos.goles_visitante = lista.visitante;
    }
    if (datos.goles_local !== null && (lista !== null || datos.golesContados > 0 || datos.zonaMarcador !== null)) {
        // El marcador grande, el último de la lista de goles y el número de goles tienen que cuadrar
        var igualQueLista = lista === null || (lista.local === datos.goles_local && lista.visitante === datos.goles_visitante);
        if (!igualQueLista || datos.golesContados !== datos.goles_local + datos.goles_visitante) {
            datos.dudas.push('goles_local', 'goles_visitante');
        }
    }

    // Un acta es de un partido ya jugado. Si el año no cuadra, usamos el último en que esa fecha ya pasó.
    if (datos.fecha !== null) {
        var hoy = fechaHoy();
        var anioActual = Number(hoy.slice(0, 4));
        var anio = Number(datos.fecha.slice(0, 4));
        if (datos.fecha > hoy || anio < anioActual - 1) {
            var diaYMes = datos.fecha.slice(4);
            datos.fecha = (anioActual + diaYMes > hoy ? anioActual - 1 : anioActual) + diaYMes;
            datos.dudas.push('fecha');
        }
    }
    if (datos.letraPequena) {
        datos.categoria = null;      // es opcional: mejor vacía que con letras cambiadas
        ['fecha', 'equipo_local', 'equipo_visitante', 'campo'].forEach(function (campo) {
            if (datos[campo] !== null && datos.dudas.indexOf(campo) === -1) {
                datos.dudas.push(campo);
            }
        });
    }
    datos.tarjetas.sort(function (a, b) {
        return (a.minuto === null ? 999 : a.minuto) - (b.minuto === null ? 999 : b.minuto);
    });
}
