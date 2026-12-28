/*
 * Consejos de entrenamiento.
 *
 * La propia aplicación analiza tus entrenamientos, tus marcas, tus mínimos y la fecha de tus
 * pruebas, y genera consejos con reglas sencillas (if / else). No usa ningún servicio externo.
 *
 *   resumenEntrenos(entrenos)              -> números de esta semana y tu media semanal
 *   compararSesion(sesion, entrenos)       -> frases comparando una sesión con todas las demás
 *   generarConsejos(datos)                 -> lista de consejos ordenados por importancia
 *
 * Cada consejo es un objeto: { nivel: 'importante' | 'mejora' | 'bien', titulo: '...', texto: '...' }
 */

// ---------- Ayudas ----------

// Días que han pasado desde una fecha (0 = hoy)
function diasDesde(fecha) {
    return -diasHasta(fecha);
}

// Entrenamientos de los últimos "dias" días (incluido hoy)
function entrenosRecientes(entrenos, dias) {
    var lista = [];
    for (var i = 0; i < entrenos.length; i++) {
        var hace = diasDesde(entrenos[i].fecha);
        if (hace >= 0 && hace < dias) {
            lista.push(entrenos[i]);
        }
    }
    return lista;
}

// Ritmo en segundos por kilómetro (o null si no hay distancia)
function ritmoSesion(sesion) {
    if (sesion.distancia_km === null || Number(sesion.distancia_km) <= 0) {
        return null;
    }
    return Number(sesion.duracion_min) * 60 / Number(sesion.distancia_km);
}

// 285 segundos por km -> "4:45 /km"
function textoRitmo(segundosPorKm) {
    return formatearMarca(segundosPorKm, 'mm:ss') + ' /km';
}

// Media de una lista de números (0 si está vacía)
function media(numeros) {
    if (numeros.length === 0) {
        return 0;
    }
    var suma = 0;
    for (var i = 0; i < numeros.length; i++) {
        suma = suma + numeros[i];
    }
    return suma / numeros.length;
}

// Tipos de entrenamiento que más ayudan a cada prueba (según su unidad)
function tiposUtilesParaPrueba(prueba) {
    if (prueba.unidad === 's') {
        return ['Series', 'Fuerza'];               // velocidad: sprints y fuerza de piernas
    }
    if (prueba.unidad === 'mm:ss') {
        return ['Carrera continua', 'Series'];     // 2000 m: base aeróbica y ritmo
    }
    if (prueba.unidad === 'apto') {
        return ['Series'];                         // SDS: sprints repetidos
    }
    return ['Series', 'Carrera continua'];         // Yo-Yo: intervalos y resistencia
}


// ---------- 1. Resumen de tus entrenamientos ----------

function resumenEntrenos(entrenos) {
    var resumen = {
        total: entrenos.length,
        semanaSesiones: 0, semanaMinutos: 0, semanaKm: 0,
        mediaSesiones: 0, mediaMinutos: 0, mediaKm: 0
    };
    if (entrenos.length === 0) {
        return resumen;
    }

    var totalMinutos = 0;
    var totalKm = 0;
    var masAntiguo = 0;   // días desde el entrenamiento más antiguo
    for (var i = 0; i < entrenos.length; i++) {
        totalMinutos = totalMinutos + Number(entrenos[i].duracion_min);
        totalKm = totalKm + Number(entrenos[i].distancia_km || 0);
        if (diasDesde(entrenos[i].fecha) > masAntiguo) {
            masAntiguo = diasDesde(entrenos[i].fecha);
        }
    }

    // Semanas desde el primer entrenamiento (como mínimo 1)
    var semanas = Math.ceil((masAntiguo + 1) / 7);
    if (semanas < 1) {
        semanas = 1;
    }
    resumen.mediaSesiones = entrenos.length / semanas;
    resumen.mediaMinutos = totalMinutos / semanas;
    resumen.mediaKm = totalKm / semanas;

    var semana = entrenosRecientes(entrenos, 7);
    for (var j = 0; j < semana.length; j++) {
        resumen.semanaSesiones++;
        resumen.semanaMinutos = resumen.semanaMinutos + Number(semana[j].duracion_min);
        resumen.semanaKm = resumen.semanaKm + Number(semana[j].distancia_km || 0);
    }
    return resumen;
}


// ---------- 2. Una sesión comparada con todas las demás ----------

// Devuelve una lista de frases. "entrenos" ya incluye la sesión nueva.
function compararSesion(sesion, entrenos) {
    var frases = [];

    // Las otras sesiones del mismo tipo
    var mismas = [];
    for (var i = 0; i < entrenos.length; i++) {
        if (entrenos[i].tipo === sesion.tipo && entrenos[i].id_entrenamiento !== sesion.id_entrenamiento) {
            mismas.push(entrenos[i]);
        }
    }

    if (mismas.length === 0) {
        frases.push('Es tu primera sesión de ' + sesion.tipo.toLowerCase() + '. Cuando registres más, podrás compararlas.');
    } else {
        // Duración
        var duraciones = [];
        var esfuerzos = [];
        var ritmos = [];
        for (var j = 0; j < mismas.length; j++) {
            duraciones.push(Number(mismas[j].duracion_min));
            esfuerzos.push(Number(mismas[j].esfuerzo_rpe));
            if (ritmoSesion(mismas[j]) !== null) {
                ritmos.push(ritmoSesion(mismas[j]));
            }
        }
        var mediaDuracion = media(duraciones);
        var diferencia = Number(sesion.duracion_min) - mediaDuracion;
        if (Math.abs(diferencia) < 3) {
            frases.push('Duración: ' + sesion.duracion_min + ' min, parecida a tu media de ' + sesion.tipo.toLowerCase() + ' (' + Math.round(mediaDuracion) + ' min).');
        } else if (diferencia > 0) {
            frases.push('Duración: ' + sesion.duracion_min + ' min, ' + Math.round(diferencia) + ' min más que tu media de ' + sesion.tipo.toLowerCase() + ' (' + Math.round(mediaDuracion) + ' min).');
        } else {
            frases.push('Duración: ' + sesion.duracion_min + ' min, ' + Math.round(-diferencia) + ' min menos que tu media de ' + sesion.tipo.toLowerCase() + ' (' + Math.round(mediaDuracion) + ' min).');
        }

        // Esfuerzo percibido
        var mediaEsfuerzo = media(esfuerzos);
        var textoEsfuerzo = 'Esfuerzo: ' + sesion.esfuerzo_rpe + '/10 (tu media en este tipo es ' + numeroES(mediaEsfuerzo, 1) + ').';
        if (Number(sesion.esfuerzo_rpe) >= mediaEsfuerzo + 2) {
            textoEsfuerzo = textoEsfuerzo + ' Te ha costado bastante más de lo normal: si estás cansado, mañana haz algo suave.';
        }
        frases.push(textoEsfuerzo);

        // Ritmo (solo si hay distancia)
        var ritmo = ritmoSesion(sesion);
        if (ritmo !== null && ritmos.length > 0) {
            var mejorRitmo = ritmos[0];
            for (var k = 1; k < ritmos.length; k++) {
                if (ritmos[k] < mejorRitmo) {
                    mejorRitmo = ritmos[k];
                }
            }
            var mediaRitmo = media(ritmos);
            if (ritmo < mejorRitmo) {
                frases.push('Ritmo: ' + textoRitmo(ritmo) + '. ¡Es tu mejor ritmo en ' + sesion.tipo.toLowerCase() + '! (antes ' + textoRitmo(mejorRitmo) + ')');
            } else if (ritmo < mediaRitmo) {
                frases.push('Ritmo: ' + textoRitmo(ritmo) + ', más rápido que tu media (' + textoRitmo(mediaRitmo) + ').');
            } else {
                frases.push('Ritmo: ' + textoRitmo(ritmo) + ', más lento que tu media (' + textoRitmo(mediaRitmo) + ').');
            }
        }
    }

    // La semana
    var resumen = resumenEntrenos(entrenos);
    frases.push('Llevas ' + contar(resumen.semanaSesiones, 'sesión', 'sesiones') + ' en los últimos 7 días; tu media es de '
        + numeroES(resumen.mediaSesiones, 1) + ' por semana.');
    return frases;
}


// ---------- 3. Consejos ----------

// datos = { entrenos, pruebas, marcas, minimos, fechaPruebas }
function generarConsejos(datos) {
    var consejos = [];
    var entrenos = datos.entrenos;

    if (entrenos.length === 0) {
        consejos.push({ nivel: 'mejora', titulo: 'Empieza a registrar tus entrenamientos',
            texto: 'Cuando guardes tus sesiones, aquí verás consejos para mejorar tus marcas según tu categoría.' });
        return consejos;
    }

    var ultimas2Semanas = entrenosRecientes(entrenos, 14);
    var ultimaSemana = entrenosRecientes(entrenos, 7);

    // --- Frecuencia ---
    var porSemana = ultimas2Semanas.length / 2;
    if (porSemana < 2) {
        consejos.push({ nivel: 'importante', titulo: 'Entrenas poco',
            texto: 'En las últimas 2 semanas has hecho ' + contar(ultimas2Semanas.length, 'sesión', 'sesiones') + '. Para mejorar tus marcas necesitas al menos 3 sesiones por semana.' });
    } else if (porSemana >= 3) {
        consejos.push({ nivel: 'bien', titulo: 'Buena constancia',
            texto: 'Llevas una media de ' + numeroES(porSemana, 1) + ' sesiones por semana en las últimas 2 semanas. ¡Sigue así!' });
    }

    // --- Carga: mucha intensidad o muy poca ---
    var esfuerzosSemana = [];
    for (var i = 0; i < ultimaSemana.length; i++) {
        esfuerzosSemana.push(Number(ultimaSemana[i].esfuerzo_rpe));
    }
    if (ultimaSemana.length >= 3 && media(esfuerzosSemana) >= 8) {
        consejos.push({ nivel: 'importante', titulo: 'Mucha intensidad seguida',
            texto: 'Tu esfuerzo medio esta semana es ' + numeroES(media(esfuerzosSemana), 1) + '/10. Mete un día de descanso o una sesión suave (movilidad o carrera muy tranquila) para recuperar.' });
    }
    var esfuerzos2Semanas = [];
    for (var j = 0; j < ultimas2Semanas.length; j++) {
        esfuerzos2Semanas.push(Number(ultimas2Semanas[j].esfuerzo_rpe));
    }
    if (ultimas2Semanas.length >= 3 && media(esfuerzos2Semanas) <= 4) {
        consejos.push({ nivel: 'mejora', titulo: 'Sube la intensidad',
            texto: 'Tus sesiones de las últimas 2 semanas son muy suaves (esfuerzo medio ' + numeroES(media(esfuerzos2Semanas), 1) + '/10). Para bajar tiempos necesitas alguna sesión exigente a la semana.' });
    }

    // --- Fuerza ---
    var hayFuerza = false;
    for (var f = 0; f < ultimas2Semanas.length; f++) {
        if (ultimas2Semanas[f].tipo === 'Fuerza') {
            hayFuerza = true;
        }
    }
    if (!hayFuerza) {
        consejos.push({ nivel: 'mejora', titulo: 'Añade trabajo de fuerza',
            texto: 'No has hecho fuerza en 2 semanas. Una sesión semanal (sentadillas, zancadas, gemelos, core) mejora tu velocidad y previene lesiones.' });
    }

    // --- Cada prueba que te exigen ---
    if (!hayMinimos(datos.minimos)) {
        consejos.push({ nivel: 'mejora', titulo: 'Consejos según tus mínimos',
            texto: 'Pon en «Mis pruebas y mínimos» lo que te exigen y tendrás un plan para cada prueba. Con Premium ya vienen puestos los oficiales de tu categoría.' });
    } else {
        for (var p = 0; p < datos.pruebas.length; p++) {
            var consejo = consejoDePrueba(datos.pruebas[p], datos.marcas, datos.minimos, ultimas2Semanas);
            if (consejo !== null) {
                consejos.push(consejo);
            }
        }
    }

    // --- Fecha de las pruebas ---
    if (datos.fechaPruebas === null) {
        consejos.push({ nivel: 'mejora', titulo: 'Pon la fecha de tus pruebas',
            texto: 'Indica en Seguimiento físico cuándo son tus pruebas y los consejos se adaptarán a los días que te quedan.' });
    } else {
        var dias = diasHasta(datos.fechaPruebas);
        if (dias >= 0 && dias <= 7) {
            consejos.push({ nivel: 'importante', titulo: 'Semana de las pruebas: descarga',
                texto: 'Días que faltan: ' + dias + '. Reduce el volumen a la mitad, mantén algún sprint corto para estar activo y descansa los 2 días antes. Ahora no vas a ganar forma, pero sí puedes llegar cansado.' });
        } else if (dias > 7 && dias <= 28) {
            consejos.push({ nivel: 'mejora', titulo: 'Faltan ' + dias + ' días: entrenamiento específico',
                texto: 'Es el momento de practicar las pruebas tal y como serán. Prioriza las que todavía no cumples y haz una simulación completa una semana antes.' });
        } else if (dias > 28) {
            consejos.push({ nivel: 'bien', titulo: 'Tienes margen (' + dias + ' días)',
                texto: 'Aprovecha para construir base: carrera continua, fuerza y series progresivas. A 4 semanas de las pruebas, pasa a entrenamiento específico.' });
        }
    }

    // Ordenamos: primero los importantes, luego las mejoras y al final lo que va bien
    var ordenados = [];
    var niveles = ['importante', 'mejora', 'bien'];
    for (var n = 0; n < niveles.length; n++) {
        for (var c = 0; c < consejos.length; c++) {
            if (consejos[c].nivel === niveles[n]) {
                ordenados.push(consejos[c]);
            }
        }
    }
    return ordenados;
}

// Consejo para una prueba concreta (o null si no te la exigen)
function consejoDePrueba(prueba, marcas, minimos, ultimas2Semanas) {
    var minimo = minimos[prueba.id_prueba];
    if (minimo === undefined) {
        return null;
    }
    var menorEsMejor = Number(prueba.menor_es_mejor) === 1;
    var nombre = prueba.nombre;

    // Última marca y la anterior (las marcas vienen de la más nueva a la más antigua)
    var ultima = null;
    var anterior = null;
    for (var i = 0; i < marcas.length; i++) {
        if (Number(marcas[i].id_prueba) === Number(prueba.id_prueba)) {
            if (ultima === null) {
                ultima = marcas[i];
            } else if (anterior === null) {
                anterior = marcas[i];
            }
        }
    }

    if (ultima === null) {
        return { nivel: 'mejora', titulo: nombre + ': sin marca',
            texto: 'Haz la prueba y registra tu marca para saber dónde estás frente al mínimo (' + formatearMarca(minimo, prueba.unidad) + ').' };
    }

    var valor = Number(ultima.valor);

    // ¿Vas mejorando?
    var tendencia = '';
    if (anterior !== null && prueba.unidad !== 'apto') {
        var valorAnterior = Number(anterior.valor);
        var mejora = valor < valorAnterior;
        if (!menorEsMejor) {
            mejora = valor > valorAnterior;
        }
        if (valor === valorAnterior) {
            tendencia = ' Tu marca está igual que la anterior.';
        } else if (mejora) {
            tendencia = ' Vas mejorando: de ' + formatearMarca(valorAnterior, prueba.unidad) + ' a ' + formatearMarca(valor, prueba.unidad) + '.';
        } else {
            tendencia = ' Ojo: tu última marca es peor que la anterior (' + formatearMarca(valorAnterior, prueba.unidad) + ').';
        }
    }

    // Si la cumple: mantener
    if (cumpleMinimo(valor, minimo, menorEsMejor)) {
        return { nivel: 'bien', titulo: nombre + ': cumples el mínimo',
            texto: 'Tu marca (' + formatearMarca(valor, prueba.unidad) + ') cumple el mínimo (' + formatearMarca(minimo, prueba.unidad) + ').' + tendencia
                + ' Mantén al menos una sesión de ' + tiposUtilesParaPrueba(prueba).join(' o ').toLowerCase() + ' por semana para no perderlo.' };
    }

    // Si no la cumple: plan concreto según la prueba
    var plan = '';
    if (prueba.id_usuario !== null) {
        // Una prueba creada por el usuario: no sabemos en qué consiste, así que el plan es general
        plan = 'Practica la prueba tal y como te la van a hacer una vez por semana, descansando bien entre intentos, y apunta cada marca para ver si avanzas.';
    } else if (prueba.unidad === 's') {
        plan = 'Haz 1 o 2 sesiones de series cortas a la semana: 6 a 8 sprints de 40 m saliendo parado, recuperando 2 minutos entre cada uno. Añade fuerza de piernas (sentadilla y zancadas).';
    } else if (prueba.unidad === 'mm:ss') {
        // Ritmos sacados del propio mínimo: 2000 m = 2 km y 5 vueltas de 400 m
        var ritmoKm = minimo / 2;
        var tiempo400 = minimo / 5;
        plan = 'Tu ritmo objetivo es ' + textoRitmo(ritmoKm) + '. Haz series de 5 a 6 × 400 m en ' + formatearMarca(tiempo400 - 3, 'mm:ss')
            + ' (un poco más rápido que el ritmo de la prueba, ' + formatearMarca(tiempo400, 'mm:ss') + ') recuperando 1 minuto, y una carrera continua de 30 a 40 minutos a ritmo cómodo.';
    } else if (prueba.unidad === 'apto') {
        plan = 'Simula la prueba: bloques de 5 sprints de 60 m (51 m en mujeres) con poca recuperación entre sprints y 2-3 minutos entre bloques. Empieza con 2 bloques y sube a 3.';
    } else {
        plan = 'Entrena intervalos de ida y vuelta: tramos de 2 × 20 m con 10 segundos de pausa, subiendo el ritmo poco a poco, como en el propio test.';
    }

    // ¿Ha hecho el tipo de entrenamiento que necesita esta prueba?
    var tipos = tiposUtilesParaPrueba(prueba);
    var hechos = 0;
    for (var t = 0; t < ultimas2Semanas.length; t++) {
        if (tipos.indexOf(ultimas2Semanas[t].tipo) !== -1) {
            hechos++;
        }
    }
    var aviso = '';
    if (hechos === 0) {
        aviso = ' En las últimas 2 semanas no has hecho ninguna sesión de ' + tipos.join(' ni ').toLowerCase() + ', que es lo que más te ayuda aquí.';
    }

    return { nivel: 'importante', titulo: nombre + ': ' + textoLoQueFalta(valor, minimo, prueba).toLowerCase(),
        texto: 'Tu marca: ' + formatearMarca(valor, prueba.unidad) + ' · mínimo: ' + formatearMarca(minimo, prueba.unidad) + '.' + tendencia + aviso + ' ' + plan };
}
