/*
 * Pantalla: portada (index.html o index.html#).
 */
function paginaPortada() {
    dibujarPublica({ sobrePortada: true, entrar: true, registro: true, ancha: true });

    ponerContenido('Gestiona. Entrena. Pita.', `
        <section class="portada" aria-labelledby="t-portada">
            <div class="portada-interior">
                <h1 id="t-portada">Gestiona. Entrena. Pita. <span>Evoluciona.</span></h1>
                <p class="entradilla">Tu diario de partidos, los tests de reglamento y tu preparación física, todo en el mismo sitio. Así llegas a las pruebas sabiendo si cumples los mínimos de tu categoría.</p>
                <div class="acciones">
                    <a class="btn btn-primario btn-grande" href="#registro">Crear cuenta gratis</a>
                    <a class="btn btn-fantasma btn-grande" href="#login">Ya tengo cuenta</a>
                </div>
                <p class="nota-portada">Al registrarte tienes <span data-dato="diasPrueba">30</span> días de Premium gratis, sin tarjeta.</p>
            </div>
        </section>

        <section class="seccion" aria-labelledby="t-funciones">
            <div class="seccion-interior">
                <h2 id="t-funciones" class="titulo-seccion">Qué puedes hacer</h2>
                <div class="funciones">
                    <article class="funcion">
                        <span class="numero">01</span>
                        <h3>Diario de partidos</h3>
                        <p>Apunta cada partido: resultado, tarjetas, penaltis, tu rol y tu nota. También las incidencias minuto a minuto.</p>
                    </article>
                    <article class="funcion">
                        <span class="numero">02</span>
                        <h3>Test de reglamento</h3>
                        <p>Practica las 17 reglas. Al responder ves si has acertado y la explicación de la respuesta.</p>
                    </article>
                    <article class="funcion">
                        <span class="numero">03</span>
                        <h3>Preparación física</h3>
                        <p>Guarda tus marcas de velocidad, 2000 m, SDS y Yo-Yo y compáralas con los mínimos de tu categoría.</p>
                    </article>
                    <article class="funcion">
                        <span class="numero">04</span>
                        <h3>Estadísticas</h3>
                        <p>Nota media, tarjetas por partido y cómo vas a lo largo de la temporada, en gráficas.</p>
                    </article>
                </div>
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
                <div class="tabla-wrap">
                    <table class="tabla-planes">
                        <thead>
                            <tr><th>Qué incluye</th><th>Gratuito</th><th>Premium</th></tr>
                        </thead>
                        <tbody>
                            <tr><td>Precio</td><td class="precio">0 €</td><td><span data-dato="diasPrueba">30</span> días gratis al registrarte</td></tr>
                            <tr><td>Partidos en el diario</td><td>Hasta <span data-dato="limitePartidos">20</span></td><td class="si">Sin límite</td></tr>
                            <tr><td>Tests de reglamento</td><td><span data-dato="limiteTests">10</span> por semana</td><td class="si">Sin límite</td></tr>
                            <tr><td>Marcas físicas y entrenamientos</td><td class="si">Sí</td><td class="si">Sí</td></tr>
                            <tr><td>Estadísticas de la temporada</td><td class="si">Sí</td><td class="si">Sí</td></tr>
                            <tr><td>Comparar con los mínimos de tu categoría</td><td>No</td><td class="si">Sí</td></tr>
                        </tbody>
                    </table>
                </div>
                <div class="acciones">
                    <a class="btn btn-primario" href="#registro">Probar Premium gratis</a>
                </div>
            </div>
        </section>

        <section class="llamada" aria-labelledby="t-llamada">
            <div class="seccion-interior llamada-interior">
                <div>
                    <h2 id="t-llamada">¿Empezamos la temporada?</h2>
                    <p>Crea tu cuenta y lleva el control de tus partidos, el reglamento y tu forma física.</p>
                </div>
                <a class="btn btn-primario btn-grande" href="#registro">Crear cuenta</a>
            </div>
        </section>`);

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
