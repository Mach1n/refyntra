/*
 * Pantalla: test de reglamento (#test).
 *
 * Paso 1: el usuario elige tema y número de preguntas. Pedimos las preguntas a la API.
 * Paso 2: se muestran una a una. Al pulsar "Comprobar" se marca la correcta y la explicación.
 * Al acabar, mandamos todas las respuestas a PHP, que vuelve a corregir y guarda la nota.
 *
 * Cada pregunta tiene: id, enunciado, regla, explicacion, referencia y pagina (dónde está en el
 * reglamento), correcta (id de la opción buena) y opciones (lista con id y texto).
 */
var testPreguntas = [];   // las preguntas del test
var testActual = 0;       // posición de la pregunta que se está viendo (empieza en 0)
var testRespuestas = {};  // aquí guardamos id_pregunta -> id_opcion elegida

// Tiempo límite (opcional): 1 minuto por pregunta
var SEGUNDOS_POR_PREGUNTA = 60;
var testIntervalo = null;         // el "temporizador" de setInterval (null = sin reloj)
var testSegundosRestantes = 0;

function paginaTest() {
    ponerContenido('Test de reglamento', `
        <!-- Paso 1: elegir tema y número de preguntas -->
        <div id="paso-inicio">
            <div class="cabecera-pagina">
                <div>
                    <h1>Test de reglamento</h1>
                    <p id="texto-limite">Cargando…</p>
                </div>
                <a class="btn btn-secundario" href="#test_historial">Ver mi historial</a>
            </div>
            <form id="form-empezar" class="formulario tarjeta" novalidate>
                <div class="campo">
                    <label for="id_tema">Tema</label>
                    <select id="id_tema" name="id_tema">
                        <option value="0">Todos los temas</option>
                    </select>
                </div>
                <div class="campo">
                    <label for="num">Número de preguntas</label>
                    <select id="num" name="num" aria-describedby="num-ayuda">
                        <option value="5">5 preguntas</option>
                        <option value="10" selected>10 preguntas</option>
                        <option value="15">15 preguntas</option>
                        <option value="20">20 preguntas</option>
                    </select>
                    <span class="ayuda" id="num-ayuda">Si el tema tiene menos preguntas, el test será más corto.</span>
                </div>
                <div class="campo">
                    <label class="opcion-test" for="con-tiempo">
                        <input type="checkbox" id="con-tiempo">
                        <span><strong>Con tiempo límite</strong><br><span class="apagado pequeno">1 minuto por pregunta, como en un examen. Si se acaba el tiempo, las que falten cuentan como falladas.</span></span>
                    </label>
                </div>
                <div class="acciones"><button type="submit" class="btn btn-primario" id="boton-empezar">Empezar test</button></div>
            </form>

            <section class="tarjeta" aria-labelledby="t-repaso" style="margin-top:1rem;max-width:760px">
                <h2 id="t-repaso">Repasa tus fallos</h2>
                <p id="texto-repaso" class="apagado">Cargando…</p>
                <div class="acciones" style="margin-top:0">
                    <button type="button" class="btn btn-secundario" id="boton-repaso" disabled>Repasar mis fallos</button>
                    <a class="btn btn-secundario" href="#estadisticas">Ver mis aciertos por regla</a>
                </div>
            </section>

            <section class="tarjeta" aria-labelledby="t-reglamento" style="margin-top:1rem;max-width:760px">
                <h2 id="t-reglamento">Reglamento oficial</h2>
                <p class="apagado">Las Reglas de Juego ${REGLAMENTO_EDICION} del IFAB, en español (PDF de 24 MB). Se abre desde su web y puedes guardarlo en tu dispositivo.</p>
                <div class="acciones" style="margin-top:0">
                    <a class="btn btn-secundario" href="${REGLAMENTO_PDF}" target="_blank" rel="noopener">${icono('libro')} Descargar reglamento</a>
                </div>
            </section>
        </div>

        <!-- Paso 2: las preguntas (se ve al empezar) -->
        <div id="paso-test" hidden>
            <div class="cabecera-pagina">
                <div>
                    <h1>Test de reglamento</h1>
                    <p id="texto-progreso"></p>
                </div>
                <p id="reloj" class="reloj" role="timer" aria-label="Tiempo que queda" hidden></p>
            </div>
            <div class="progreso-test" role="progressbar" aria-label="Progreso del test" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
                <span id="barra-progreso" style="width: 0%"></span>
            </div>
            <section class="tarjeta" aria-labelledby="enunciado">
                <h2 id="enunciado" class="enunciado-test" tabindex="-1"></h2>
                <div id="opciones" role="radiogroup" aria-labelledby="enunciado"></div>
                <div id="mensaje-pregunta" class="aviso" role="status" hidden></div>
                <div class="acciones">
                    <button type="button" id="boton-comprobar" class="btn btn-primario">Comprobar respuesta</button>
                    <button type="button" id="boton-saltar" class="btn btn-secundario">Dejar sin responder</button>
                    <button type="button" id="boton-siguiente" class="btn btn-primario" hidden>Siguiente pregunta</button>
                </div>
            </section>
            <button type="button" id="boton-cancelar" class="btn btn-peligro btn-pequeno" style="margin-top:1rem">Cancelar test</button>
        </div>`);

    // Lista de temas
    llamarApi('catalogos', 'todos', null, function (respuesta) {
        var lista = document.getElementById('id_tema');
        for (var i = 0; i < respuesta.temas.length; i++) {
            var tema = respuesta.temas[i];
            anadirOpcion(lista, tema.id_tema, 'Regla ' + tema.numero_regla + ' · ' + tema.nombre);
        }
    });

    // Cuántos tests llevo esta semana
    llamarApi('tests', 'historial', null, function (respuesta) {
        var texto = 'Plan Premium: tests sin límite.';
        if (respuesta.limite !== null) {
            texto = 'Esta semana: ' + respuesta.testsSemana + ' de ' + respuesta.limite + ' tests.';
            if (respuesta.testsSemana >= respuesta.limite) {
                document.getElementById('boton-empezar').disabled = true;
                mostrarAviso('info', 'Has hecho los ' + respuesta.limite + ' tests de esta semana. El contador se reinicia el lunes.');
            }
        }
        document.getElementById('texto-limite').textContent = respuesta.totalPreguntas + ' preguntas de las 17 reglas. ' + texto;

        // Preguntas pendientes de repasar
        var pendientes = respuesta.pendientesRepaso;
        var textoRepaso = document.getElementById('texto-repaso');
        if (pendientes === 0) {
            textoRepaso.textContent = 'No tienes preguntas pendientes de repasar. Las que falles en tus tests aparecerán aquí hasta que las aciertes.';
        } else {
            textoRepaso.textContent = 'Tienes ' + pendientes + ' pregunta(s) que fallaste la última vez que te salieron. Haz un test solo con ellas hasta acertarlas todas.';
            document.getElementById('boton-repaso').disabled = false;
        }
    });

    testPararReloj();   // por si venimos de un test con reloj que no terminó
    document.getElementById('form-empezar').addEventListener('submit', function (evento) {
        evento.preventDefault();
        testEmpezar('normal');
    });
    document.getElementById('boton-repaso').addEventListener('click', function () {
        testEmpezar('fallos');
    });
    document.getElementById('boton-comprobar').addEventListener('click', testPulsarComprobar);
    document.getElementById('boton-saltar').addEventListener('click', function () {
        testCorregir(null);
    });
    document.getElementById('boton-siguiente').addEventListener('click', testPulsarSiguiente);
    document.getElementById('boton-cancelar').addEventListener('click', function () {
        if (confirm('¿Cancelar el test? No se guardará.')) {
            testPararReloj();
            irA('test');   // volvemos al paso 1
        }
    });
}

// ---------- Paso 1 ----------
// modo: "normal" (tema y número elegidos) o "fallos" (repaso de las preguntas pendientes)
function testEmpezar(modo) {
    var boton = document.getElementById('boton-empezar');
    boton.disabled = true;
    boton.textContent = 'Preparando preguntas…';

    var datos = {
        id_tema: document.getElementById('id_tema').value,
        num: document.getElementById('num').value,
        modo: modo
    };
    if (modo === 'fallos') {
        datos.num = 15;   // en el repaso, hasta 15 preguntas pendientes
    }
    var conTiempo = document.getElementById('con-tiempo').checked;

    llamarApi('tests', 'empezar', datos, function (respuesta) {
        if (!respuesta.ok) {
            mostrarAviso('error', respuesta.mensaje);
            boton.disabled = false;
            boton.textContent = 'Empezar test';
            return;
        }
        testPreguntas = respuesta.preguntas;
        testActual = 0;
        testRespuestas = {};
        document.getElementById('paso-inicio').hidden = true;
        document.getElementById('paso-test').hidden = false;
        testMostrarPregunta();
        if (conTiempo) {
            testEmpezarReloj(testPreguntas.length * SEGUNDOS_POR_PREGUNTA);
        }
    });
}

// ---------- Reloj (tiempo límite) ----------

// Arranca la cuenta atrás. setInterval ejecuta la función cada 1000 ms (1 segundo).
function testEmpezarReloj(segundos) {
    testSegundosRestantes = segundos;
    testPintarReloj();
    document.getElementById('reloj').hidden = false;
    var pantallaDelTest = numeroDePantalla;

    testIntervalo = setInterval(function () {
        // Si el usuario se ha ido a otra pantalla, paramos el reloj
        if (pantallaDelTest !== numeroDePantalla) {
            testPararReloj();
            return;
        }
        testSegundosRestantes = testSegundosRestantes - 1;
        testPintarReloj();
        if (testSegundosRestantes <= 0) {
            testPararReloj();
            guardarAvisoParaDespues('info', 'Se acabó el tiempo: las preguntas sin responder cuentan como falladas.');
            testTerminar();
        }
    }, 1000);
}

function testPararReloj() {
    if (testIntervalo !== null) {
        clearInterval(testIntervalo);
        testIntervalo = null;
    }
}

// Escribe el tiempo que queda, por ejemplo "4:05". En rojo si queda menos de medio minuto.
function testPintarReloj() {
    var reloj = document.getElementById('reloj');
    var minutos = Math.floor(testSegundosRestantes / 60);
    var segundos = testSegundosRestantes - minutos * 60;
    if (segundos < 10) {
        segundos = '0' + segundos;
    }
    reloj.innerHTML = icono('reloj') + ' ' + minutos + ':' + segundos;
    if (testSegundosRestantes < 30) {
        reloj.className = 'reloj poco';
    } else {
        reloj.className = 'reloj';
    }
}

// ---------- Paso 2 ----------

// Muestra la pregunta que toca
function testMostrarPregunta() {
    var pregunta = testPreguntas[testActual];
    var total = testPreguntas.length;

    document.getElementById('texto-progreso').textContent =
        'Pregunta ' + (testActual + 1) + ' de ' + total + ' · ' + pregunta.regla;
    testProgreso(testActual, total);
    document.getElementById('enunciado').textContent = pregunta.enunciado;

    // Vaciamos las opciones de la pregunta anterior y creamos las nuevas
    var cajaOpciones = document.getElementById('opciones');
    cajaOpciones.innerHTML = '';
    for (var i = 0; i < pregunta.opciones.length; i++) {
        var etiqueta = document.createElement('label');
        etiqueta.className = 'opcion-test';

        var radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'opcion';
        radio.value = pregunta.opciones[i].id;

        var texto = document.createElement('span');
        texto.textContent = pregunta.opciones[i].texto;

        etiqueta.appendChild(radio);
        etiqueta.appendChild(texto);
        cajaOpciones.appendChild(etiqueta);
    }

    // Botones y mensaje como al principio
    document.getElementById('mensaje-pregunta').hidden = true;
    document.getElementById('boton-comprobar').hidden = false;
    document.getElementById('boton-saltar').hidden = false;
    document.getElementById('boton-siguiente').hidden = true;
}

// Mueve la barra de progreso
function testProgreso(hechas, total) {
    var porcentaje = Math.round(hechas / total * 100);
    document.getElementById('barra-progreso').style.width = porcentaje + '%';
    document.querySelector('.progreso-test').setAttribute('aria-valuenow', porcentaje);
}

// Devuelve el id de la opción marcada, o null si no hay ninguna
function testOpcionMarcada() {
    var radios = document.querySelectorAll('#opciones input[type="radio"]');
    for (var i = 0; i < radios.length; i++) {
        if (radios[i].checked) {
            return Number(radios[i].value);
        }
    }
    return null;
}

function testPulsarComprobar() {
    var elegida = testOpcionMarcada();
    if (elegida === null) {
        var mensaje = document.getElementById('mensaje-pregunta');
        mensaje.className = 'aviso aviso-info';
        mensaje.textContent = 'Elige una opción o pulsa «Dejar sin responder».';
        mensaje.hidden = false;
        return;
    }
    testCorregir(elegida);
}

// Corrige la pregunta actual. "elegida" es el id de la opción o null (sin responder)
function testCorregir(elegida) {
    var pregunta = testPreguntas[testActual];
    testRespuestas[pregunta.id] = elegida;

    // Pintamos de verde la correcta y de rojo la elegida si está mal
    var etiquetas = document.querySelectorAll('#opciones .opcion-test');
    for (var i = 0; i < etiquetas.length; i++) {
        var radio = etiquetas[i].querySelector('input');
        var idOpcion = Number(radio.value);
        radio.disabled = true;
        if (idOpcion === pregunta.correcta) {
            etiquetas[i].className = 'opcion-test correcta';
            testPonerNota(etiquetas[i], ' · Respuesta correcta', 'estado-ok');
        } else if (idOpcion === elegida) {
            etiquetas[i].className = 'opcion-test incorrecta';
            testPonerNota(etiquetas[i], ' · Tu respuesta', 'estado-no');
        }
    }

    // Mensaje con la explicación
    var mensaje = document.getElementById('mensaje-pregunta');
    var titulo;
    if (elegida === null) {
        titulo = 'Sin responder.';
        mensaje.className = 'aviso aviso-error';
    } else if (elegida === pregunta.correcta) {
        titulo = '¡Correcto!';
        mensaje.className = 'aviso aviso-ok';
    } else {
        titulo = 'Incorrecto.';
        mensaje.className = 'aviso aviso-error';
    }
    mensaje.innerHTML = '';
    var negrita = document.createElement('strong');
    negrita.textContent = titulo + ' ';
    mensaje.appendChild(negrita);
    mensaje.appendChild(document.createTextNode(pregunta.explicacion));
    mensaje.insertAdjacentHTML('beforeend', citaReglamento(pregunta.referencia, pregunta.pagina));
    mensaje.hidden = false;

    // Cambiamos los botones
    document.getElementById('boton-comprobar').hidden = true;
    document.getElementById('boton-saltar').hidden = true;
    var botonSiguiente = document.getElementById('boton-siguiente');
    if (testActual === testPreguntas.length - 1) {
        botonSiguiente.textContent = 'Terminar y ver resultado';
    } else {
        botonSiguiente.textContent = 'Siguiente pregunta';
    }
    botonSiguiente.hidden = false;
    botonSiguiente.focus();

    testProgreso(testActual + 1, testPreguntas.length);
}

// Pone un texto en negrita al lado de una opción ("Respuesta correcta" / "Tu respuesta")
function testPonerNota(etiqueta, texto, clase) {
    var nota = document.createElement('strong');
    nota.className = clase;
    nota.textContent = texto;
    etiqueta.querySelector('span').appendChild(nota);
}

function testPulsarSiguiente() {
    if (testActual === testPreguntas.length - 1) {
        testTerminar();
        return;
    }
    testActual = testActual + 1;
    testMostrarPregunta();
    document.getElementById('enunciado').focus();
}

// Mandamos todas las respuestas a PHP; él corrige, guarda y nos dice el id del test
function testTerminar() {
    testPararReloj();
    var boton = document.getElementById('boton-siguiente');
    boton.disabled = true;           // para no enviarlo dos veces
    boton.textContent = 'Guardando…';

    llamarApi('tests', 'terminar', { respuestas: testRespuestas }, function (respuesta) {
        if (respuesta.ok) {
            irA('test_resultado?id=' + respuesta.id);
        } else {
            mostrarAviso('error', respuesta.mensaje);
            boton.disabled = false;
            boton.textContent = 'Terminar y ver resultado';
        }
    });
}
