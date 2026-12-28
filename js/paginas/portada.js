/*
 * Pantalla: portada (index.html o index.html#).
 */
function paginaPortada() {
    dibujarPublica({ sobrePortada: true, entrar: true, registro: true, ancha: true });

    ponerContenido('Gestiona. Entrena. Pita.', `
        <section class="portada" id="portada" aria-labelledby="t-portada">
            <div class="portada-fija">
                <div class="portada-foto" aria-hidden="true"><img src="images/fondo-arbitro.jpg" alt=""></div>
                <div class="portada-interior">
                    <h1 id="t-portada">Gestiona. Entrena. Pita. <span>Evoluciona.</span></h1>
                    <p class="entradilla">Tu diario de partidos, los tests de reglamento y tu preparación física, todo en el mismo sitio.</p>
                    <div class="acciones">
                        <a class="btn btn-primario btn-grande" href="#registro">Crear cuenta gratis</a>
                        <a class="btn btn-fantasma btn-grande" href="#login">Ya tengo cuenta</a>
                    </div>
                    <p class="nota-portada">Al registrarte tienes <span data-dato="diasPrueba">30</span> días de Premium gratis, sin tarjeta.</p>
                </div>
                <div class="portada-tarjeta">
                    <p>Llega a las pruebas sabiendo si cumples los mínimos de tu categoría.</p>
                </div>
            </div>
        </section>

        <section class="seccion" aria-labelledby="t-funciones">
            <div class="seccion-interior">
                <h2 id="t-funciones" class="titulo-seccion">Qué puedes hacer</h2>
                <div class="funciones">
                    <article class="funcion">
                        <h3>Diario de partidos</h3>
                        <p>Apunta cada partido: resultado, tarjetas, penaltis, tu rol y tu nota. También las incidencias minuto a minuto.</p>
                        <ul class="muestra muestra-acta" aria-hidden="true">
                            <li><span class="minuto">23'</span> Amarilla <i class="carton"></i></li>
                            <li><span class="minuto">41'</span> Penalti</li>
                            <li><span class="minuto">67'</span> Gol anulado</li>
                            <li><span class="minuto">88'</span> Roja <i class="carton roja"></i></li>
                        </ul>
                    </article>
                    <article class="funcion">
                        <h3>Test de reglamento</h3>
                        <p>Practica las 17 reglas. Al responder ves si has acertado y la explicación. Prueba con esta:</p>
                        <div class="muestra muestra-test" id="muestra-test">
                            <p><strong>¿A qué distancia de la línea de meta se sitúa el punto de penalti?</strong></p>
                            <div class="muestra-opciones">
                                <button type="button">9,15 m</button>
                                <button type="button">10 m</button>
                                <button type="button" data-correcta>11 m</button>
                                <button type="button">12 m</button>
                            </div>
                            <p class="muestra-respuesta" role="status"></p>
                        </div>
                    </article>
                    <article class="funcion">
                        <h3>Preparación física</h3>
                        <p>Guarda tus marcas de velocidad, 2000 m, SDS y Yo-Yo y compáralas con los mínimos de tu categoría o con los que pida tu colegio.</p>
                        <div class="muestra" aria-hidden="true">
                            <div class="muestra-marca"><span>Velocidad 40 m</span><b>5,98 s</b><span class="pastilla ok">Mínimo 6,20</span></div>
                            <div class="muestra-marca"><span>2000 m</span><b>8:52</b><span class="pastilla no">Mínimo 8:30</span></div>
                        </div>
                    </article>
                    <article class="funcion">
                        <h3>Estadísticas</h3>
                        <p>Nota media, tarjetas por partido y cómo vas a lo largo de la temporada, en gráficas.</p>
                        <svg class="muestra muestra-grafica" viewBox="0 0 400 110" preserveAspectRatio="none" aria-hidden="true">
                            <path class="guia" d="M0 27H400M0 55H400M0 83H400"/>
                            <path class="linea" pathLength="1" d="M4 88L48 72L92 80L136 55L180 62L224 41L268 50L312 30L356 36L396 14"/>
                        </svg>
                    </article>
                </div>
                <p class="apagado pequeno nota-ejemplo">Los partidos y las marcas de estas tarjetas son de ejemplo.</p>
            </div>
        </section>

        <section class="seccion seccion-crema" aria-labelledby="t-pasos">
            <div class="seccion-interior">
                <h2 id="t-pasos" class="titulo-seccion">Cómo empezar</h2>
                <ol class="pasos">
                    <li><h3>Crea tu cuenta</h3><p>Elige tu categoría y tu sexo para que la aplicación sepa cuáles son tus mínimos.</p></li>
                    <li><h3>Apunta lo que haces</h3><p>Después de cada partido, test o entrenamiento, guárdalo.</p></li>
                    <li><h3>Mira cómo vas</h3><p>Revisa tus estadísticas y comprueba si llegas a los mínimos antes de las pruebas.</p></li>
                </ol>
            </div>
        </section>

        <section class="seccion" aria-labelledby="t-planes">
            <div class="seccion-interior">
                <h2 id="t-planes" class="titulo-seccion">Planes</h2>
                <div class="tabla-wrap tarjeta">
                    <table class="tabla-planes">
                        <thead>
                            <tr><th>Qué incluye</th><th>Gratuito</th><th>Premium</th></tr>
                        </thead>
                        <tbody>
                            <tr><td>Precio</td><td class="precio">0 €</td><td><span data-dato="diasPrueba">30</span> días gratis al registrarte</td></tr>
                            <tr><td>Partidos en el diario</td><td>Hasta <span data-dato="limitePartidos">20</span></td><td class="si">Sin límite</td></tr>
                            <tr><td>Tests de reglamento</td><td><span data-dato="limiteTests">10</span> por semana</td><td class="si">Sin límite</td></tr>
                            <tr><td>Marcas físicas y entrenamientos</td><td class="si">Sí</td><td class="si">Sí</td></tr>
                            <tr><td>Estadísticas e informe en PDF</td><td class="si">Sí</td><td class="si">Sí</td></tr>
                            <tr><td>Comparar con los mínimos que pongas tú</td><td class="si">Sí</td><td class="si">Sí</td></tr>
                            <tr><td>Mínimos oficiales de tu categoría</td><td>No</td><td class="si">Sí</td></tr>
                        </tbody>
                    </table>
                </div>
                <div class="acciones">
                    <a class="btn btn-primario" href="#registro">Probar Premium gratis</a>
                </div>
            </div>
        </section>

        <section class="llamada" aria-labelledby="t-llamada">
            <canvas id="fondo-llamada" aria-hidden="true"></canvas>
            <div class="seccion-interior llamada-interior">
                <div>
                    <h2 id="t-llamada">¿Empezamos la temporada?</h2>
                    <p>Crea tu cuenta y lleva el control de tus partidos, el reglamento y tu forma física.</p>
                </div>
                <a class="btn btn-primario btn-grande" href="#registro">Crear cuenta</a>
            </div>
        </section>`);

    moverPortada();
    activarMuestraTest();
    activarFondo(document.getElementById('fondo-llamada'));

    // Rellenamos los huecos del texto con los valores de la configuración (PHP)
    llamarApi('catalogos', 'todos', null, function (respuesta) {
        var huecos = document.querySelectorAll('[data-dato]');
        for (var i = 0; i < huecos.length; i++) {
            huecos[i].textContent = respuesta[huecos[i].getAttribute('data-dato')];
        }
    });

    // Si ya has iniciado sesión, el botón de arriba lleva al panel
    llamarApi('sesion', 'yo', null, function (respuesta) {
        if (respuesta.usuario !== null) {
            document.getElementById('nav-publica').innerHTML = '<a class="btn btn-secundario" href="#panel">Ir al panel</a>';
        }
    });
}

// Al bajar por la portada, la tarjeta roja de la foto crece hasta llenar la pantalla.
// Aquí solo calculamos cuánto se ha bajado (de 0 a 1); el movimiento lo hace el CSS con --avance.
function moverPortada() {
    var portada = document.getElementById('portada');
    if (portada === null) {
        return;   // estamos en otra pantalla
    }
    var recorrido = portada.offsetHeight - window.innerHeight;
    var avance = 0;
    if (recorrido > 0) {
        avance = Math.min(1, Math.max(0, window.scrollY / recorrido));
    }
    portada.style.setProperty('--avance', avance.toFixed(4));
    // Con la tarjeta ya encima, los botones de debajo no se ven: tampoco deben recibir clics ni el foco
    portada.querySelector('.portada-interior').inert = avance > 0.5;
}
window.addEventListener('scroll', moverPortada, { passive: true });
window.addEventListener('resize', moverPortada);

// Pregunta de muestra: al pulsar una opción se corrige, igual que en los tests de verdad
function activarMuestraTest() {
    var caja = document.getElementById('muestra-test');
    var botones = caja.querySelectorAll('button');
    for (var i = 0; i < botones.length; i++) {
        botones[i].addEventListener('click', function () {
            var acierto = this.hasAttribute('data-correcta');
            for (var j = 0; j < botones.length; j++) {
                botones[j].classList.remove('correcta', 'incorrecta');
            }
            caja.querySelector('[data-correcta]').classList.add('correcta');
            var texto = '¡Correcto! ';
            if (!acierto) {
                this.classList.add('incorrecta');
                texto = 'No es esa. ';
            }
            caja.querySelector('.muestra-respuesta').textContent = texto + 'El punto de penalti está a 11 m de la línea de meta.';
        });
    }
}
