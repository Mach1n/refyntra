/*
 * Entender el acta oficial: la que tiene los apartados "SUSTITUCIONES EFECTUADAS", "GOLES MARCADOS"
 * y "TARJETAS", con el equipo local a la izquierda y el visitante a la derecha. Lo usa js/acta.js.
 *
 * Aquí todo está escrito con palabras ("Amarilla", "Gol en propia meta"), así que no hace falta
 * mirar los colores. Recibe las líneas de texto de todas las páginas, una detrás de otra.
 */
function actaEsOficial(lineas) {
    return actaTitulos(lineas, /^(GOLES MARCADOS|SUSTITUCIONES EFECTUADAS)/i).length > 0;
}

function actaInterpretarOficial(lineas, ancho) {
    var datos = actaDatosVacios();
    actaDatosGenerales(lineas, ancho, datos);
    actaFechaYLugar(lineas, datos);

    // Equipos: 'Equipo C.D. ROBLEDA "B"', una vez en cada columna
    var goles = actaApartado(lineas, /^GOLES MARCADOS/i, ancho);
    var tarjetas = actaApartado(lineas, /^TARJETAS/i, ancho);
    var cambios = actaApartado(lineas, /^SUSTITUCIONES/i, ancho);
    [goles, tarjetas, cambios].forEach(function (apartado) {
        apartado.lineas.forEach(function (linea) {
            var equipo = linea.texto.match(/^Equipo\s*:?\s+(.{3,})$/i);
            var campo = linea.local ? 'equipo_local' : 'equipo_visitante';
            if (equipo && datos[campo] === null) {
                datos[campo] = actaNombre(equipo[1]).slice(0, 80) || null;
            }
        });
    });

    // Goles: uno en propia meta sube al marcador del otro equipo
    if (goles.existe) {
        datos.goles_local = 0;
        datos.goles_visitante = 0;
        var filasDeGoles = actaFilas(goles.lineas);
        filasDeGoles.forEach(function (fila) {
            var paraLocal = /propia/i.test(fila.detalle) ? !fila.local : fila.local;
            datos[paraLocal ? 'goles_local' : 'goles_visitante']++;
            if (/penal/i.test(fila.detalle)) {
                datos.tarjetas.push({
                    tipo: 'Penalti', minuto: fila.minuto, duda: false,
                    lectura: fila.lectura, origen: fila.origen, local: fila.local
                });
            }
        });
        // Cada gol tiene que tener su minuto. Si no cuadra, falta alguno por leer.
        var palabrasGol = goles.lineas.filter(function (linea) {
            return /(^|\s)gol(\s|$)/i.test(linea.texto);
        }).length;
        var resultado = actaResultadoFinal(lineas);
        if (filasDeGoles.length === 0 || palabrasGol !== filasDeGoles.length
                || (resultado !== null && (resultado[0] !== datos.goles_local || resultado[1] !== datos.goles_visitante))) {
            datos.dudas.push('goles_local', 'goles_visitante');
        }
    }

    actaFilas(tarjetas.lineas, /amarilla|roja/i).forEach(function (fila) {
        var esRoja = /roja|expuls|doble|segunda|2ª/i.test(fila.detalle);
        datos.tarjetas.push({
            tipo: esRoja ? 'Roja' : 'Amarilla',
            minuto: fila.minuto,
            lectura: fila.lectura,
            origen: fila.origen,
            local: fila.local,
            // Una segunda amarilla sale como roja: que lo mire el usuario
            duda: fila.minuto === null || !/amarilla|roja/i.test(fila.detalle) || (esRoja && /amarilla/i.test(fila.detalle))
        });
    });
    datos.motivos = actaMotivos(lineas);
    return datos;
}

// "ACTA del partido celebrado el 19 de diciembre de 2026, en Arzúa"
function actaFechaYLugar(lineas, datos) {
    var meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
                 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    var inicio = actaTitulos(lineas, /partido celebrado/i)[0];
    if (inicio) {
        // En el PDF esa frase viene partida en trozos: los juntamos
        var frase = lineas.filter(function (linea) {
            return linea.x0 >= inicio.x0 && Math.abs(linea.y1 - inicio.y1) < (inicio.y1 - inicio.y0) * 0.6;
        }).sort(function (a, b) {
            return a.x0 - b.x0;
        }).map(function (linea) {
            return linea.texto;
        }).join(' ');
        var partes = frase.match(/(\d{1,2})\s+de\s+([a-z]+)\s+de\s+(20\d{2})(?:\s*,?\s*en\s+(.+))?/i);
        var mes = partes ? meses.indexOf(partes[2].toLowerCase()) + 1 : 0;
        if (mes > 0) {
            datos.fecha = partes[3] + '-' + ('0' + mes).slice(-2) + '-' + ('0' + partes[1]).slice(-2);
        }
        if (partes && partes[4] && datos.campo !== null && datos.campo.toLowerCase().indexOf(partes[4].trim().toLowerCase()) === -1) {
            datos.campo = (datos.campo + ', ' + partes[4].trim()).slice(0, 100);
        }
    }
    if (datos.fecha === null) {
        // Como último recurso, el día en que se cerró el acta. Casi siempre es el mismo.
        var cierre = actaTitulos(lineas, /fecha cierre/i)[0];
        datos.fecha = cierre ? actaFecha(cierre.texto) : null;
        if (datos.fecha !== null) {
            datos.dudas.push('fecha');
        }
    }
}

// Lo que el árbitro escribió en "INCIDENCIAS" sobre cada tarjeta:
//   "- C.D. ROBLEDA : En el minuto 34 el jugador (5) ... fue amonestado por el siguiente motivo: ..."
// Devuelve [{ equipo, minuto, roja, motivo }]. Nos quedamos solo con el motivo, sin el nombre.
function actaMotivos(lineas) {
    var titulo = actaTitulos(lineas, /^INCIDENCIAS$/i)[0];
    if (!titulo) {
        return [];
    }
    var texto = '';
    var terminado = false;
    lineas.filter(function (linea) {
        return linea.y0 > titulo.y0 && !/^P[áa]gina\s*:|fecha cierre/i.test(linea.texto);
    }).sort(function (a, b) {
        return Math.abs(a.y1 - b.y1) < (a.y1 - a.y0) * 0.5 ? a.x0 - b.x0 : a.y1 - b.y1;
    }).forEach(function (linea) {
        // Los del apartado 2 son del cuerpo técnico: no salen en la lista de tarjetas
        terminado = terminado || /^2\s*\.\s*-/.test(linea.texto);
        if (terminado) {
            return;
        }
        // Cada tarjeta empieza por un guion, y cada subapartado por una letra
        var nueva = /^[-–—]\s*\S/.test(linea.texto) || /^([A-C]|\d)\s*\.\s*-/.test(linea.texto);
        texto += (nueva ? '\n' : ' ') + linea.texto;
    });
    var motivos = [];
    texto.split('\n').forEach(function (parrafo) {
        var partes = parrafo.match(/^[-–—]\s*(.+?)\s*:\s*En el minuto\s+(\d{1,3})(.*)$/i);
        var motivo = partes ? partes[3].match(/motivo\s*:\s*(.+)$/i) || partes[3].match(/expulsad[oa]\s+(por\s+.+)$/i) : null;
        if (motivo) {
            motivos.push({
                equipo: actaNombre(partes[1]),
                minuto: Number(partes[2]),
                roja: /expulsad/i.test(partes[3]),
                motivo: actaSinNombres(motivo[1]).slice(0, 255)
            });
        }
    });
    return motivos;
}

// Quita del motivo los nombres escritos como en el acta: "PEREZ MODELO, ELOY" -> "un jugador"
function actaSinNombres(texto) {
    var limpio = texto.replace(/[A-ZÁÉÍÓÚÜÑ'-]{2,}(?:\s+[A-ZÁÉÍÓÚÜÑ'-]{2,})*\s*,\s*[A-ZÁÉÍÓÚÜÑ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ'-]+(?:\s+[A-ZÁÉÍÓÚÜÑ]{2,})*/g, 'un jugador')
        .replace(/\s+/g, ' ').trim();
    return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

// Pone a cada tarjeta su motivo: mismo minuto, mismo color y, si se puede, mismo equipo
function actaPonerMotivos(datos) {
    var libres = datos.motivos.slice();
    datos.tarjetas.forEach(function (tarjeta) {
        var equipo = tarjeta.local ? datos.equipo_local : datos.equipo_visitante;
        var elegido = -1;
        libres.forEach(function (motivo, posicion) {
            var encaja = tarjeta.tipo !== 'Penalti' && motivo.minuto === tarjeta.minuto && motivo.roja === (tarjeta.tipo === 'Roja');
            if (encaja && (elegido === -1 || motivo.equipo === equipo)) {
                elegido = posicion;
            }
        });
        if (elegido !== -1) {
            tarjeta.descripcion = libres.splice(elegido, 1)[0].motivo;
        }
    });
}

// Las líneas que hay entre un título y el siguiente. "local" dice si están en la columna izquierda.
// Los títulos van centrados, así que su centro separa las dos columnas.
function actaApartado(lineas, expresion, ancho) {
    var titulo = actaTitulos(lineas, expresion)[0];
    if (!titulo) {
        return { existe: false, lineas: [] };
    }
    var centro = actaCentro(titulo);
    var final = Infinity;
    lineas.forEach(function (linea) {
        if (linea.y0 > titulo.y1 && linea.y0 < final && /^[A-ZÁÉÍÓÚÑ ]{6,}$/.test(linea.texto)
                && Math.abs(actaCentro(linea) - centro) < ancho * 0.03) {
            final = linea.y0;
        }
    });
    return {
        existe: true,
        lineas: lineas.filter(function (linea) {
            return linea.y0 > titulo.y1 && linea.y0 < final;
        }).map(function (linea) {
            return { texto: linea.texto, y0: linea.y0, y1: linea.y1, local: linea.x0 < centro, origen: linea.origen };
        })
    };
}

// Las filas de un apartado: cada una empieza por el minuto, "(34') APELLIDOS, NOMBRE    Amarilla".
// "detalle" es lo que pone además del minuto. Puede ocupar varias líneas ("Gol en / propia / meta"),
// por eso cada trozo suelto va con la fila más cercana de su columna.
// Si aparece la palabra "clave" (Amarilla, Roja...) sin ningún minuto cerca, es que ese minuto no se
// ha podido leer: añadimos la fila igualmente, con el minuto vacío.
function actaFilas(lineas, clave) {
    var filas = [];
    var sueltas = [];
    lineas.forEach(function (linea) {
        var partes = linea.texto.match(/^([(\[{]\s*\d{1,3}(?:\s*\+\s*\d+)?[^\d)\]}]{0,3}[)\]}])\s*(.*)$/);
        var lectura = partes ? actaMinuto(partes[1]) : null;
        if (lectura !== null) {
            filas.push({
                minuto: lectura.minuto, lectura: lectura, detalle: partes[2],
                local: linea.local, y1: linea.y1, origen: linea.origen
            });
        } else if (!/^Equipo\s/i.test(linea.texto)) {
            sueltas.push(linea);
        }
    });
    sueltas.forEach(function (linea) {
        var cercana = null;
        filas.forEach(function (fila) {
            if (fila.local === linea.local && (cercana === null || Math.abs(fila.y1 - linea.y1) < Math.abs(cercana.y1 - linea.y1))) {
                cercana = fila;
            }
        });
        var lejos = cercana === null || Math.abs(cercana.y1 - linea.y1) > (linea.y1 - linea.y0) * 2;
        if (clave && clave.test(linea.texto) && lejos) {
            filas.push({ minuto: null, lectura: null, detalle: linea.texto, local: linea.local, y1: linea.y1, origen: null });
        } else if (cercana !== null) {
            cercana.detalle += ' ' + linea.texto;
        }
    });
    return filas;
}

// En una captura volvemos a leer el minuto de cada fila, ampliado y a dos tamaños
function actaRepasarOficial(datos) {
    var pasos = Promise.resolve();
    datos.tarjetas.forEach(function (tarjeta) {
        if (!tarjeta.origen) {
            return;
        }
        var linea = tarjeta.origen.linea;
        var alto = linea.y1 - linea.y0;
        var largo = alto * (linea.texto.indexOf('+') === -1 ? 3 : 4.5);     // "(90+3')" ocupa más
        var zona = {
            x0: Math.max(0, linea.x0 - alto * 0.5), x1: Math.min(tarjeta.origen.lienzo.width, linea.x0 + largo),
            y0: Math.max(0, linea.y0 - alto * 0.3), y1: Math.min(tarjeta.origen.lienzo.height, linea.y1 + alto * 0.3)
        };
        var lecturas = [tarjeta.lectura];
        [48, 72].forEach(function (altura) {
            pasos = pasos.then(function () {
                return actaLeerZona(tarjeta.origen.lienzo, zona, altura / (zona.y1 - zona.y0), '7', "0123456789+()'");
            }).then(function (cifras) {
                // Solo interesa el primer paréntesis; detrás puede asomar el nombre
                var primero = cifras.length === 0 ? null : cifras[0].texto.match(/[(\[{][^)\]}]*[)\]}]/);
                lecturas.push(primero === null ? null : actaMinuto(primero[0]));
            });
        });
        pasos = pasos.then(function () {
            actaVotarMinuto(tarjeta, lecturas);
        });
    });
    return pasos.then(function () {
        actaPonerMotivos(datos);     // ahora que los minutos ya son seguros
        return datos;
    });
}

// El resultado de la primera página, para compararlo con los goles. Debajo de "FINAL" hay una fila
// por equipo, primero el local: "UNO ( 1 )" y "CUATRO ( 4 )" -> [1, 4]. null si no está.
function actaResultadoFinal(lineas) {
    var titulo = actaTitulos(lineas, /^FINAL$/)[0];
    if (!titulo) {
        return null;
    }
    var alto = titulo.y1 - titulo.y0;
    var goles = [];
    lineas.filter(function (linea) {
        return linea.y0 > titulo.y1 && linea.y0 < titulo.y1 + alto * 8 && linea.x0 >= titulo.x0 - alto
            && linea.x0 < titulo.x0 + alto * 11;
    }).sort(function (a, b) {
        return a.y0 - b.y0;
    }).forEach(function (linea) {
        var numero = linea.texto.match(/\(\s*(\d{1,2})(?!\d)/);
        if (numero) {
            goles.push(Number(numero[1]));
        }
    });
    return goles.length === 2 ? goles : null;
}
