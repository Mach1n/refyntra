/*
 * Esqueletos de las pantallas (lo que antes se repetía en cada archivo HTML).
 *
 *   dibujarPublica(opciones) -> cabecera pública + <main id="contenido"> + pie
 *   dibujarPrivada()         -> menú lateral + <main id="contenido">
 *
 * Después, cada pantalla escribe lo suyo dentro de <main id="contenido">.
 * Las comillas invertidas ` ` permiten escribir un texto en varias líneas.
 */

// Pantallas públicas (portada, login, registro, privacidad).
// opciones: { sobrePortada: true/false, entrar: true/false, registro: true/false, ancha: true/false }
function dibujarPublica(opciones) {
    document.body.className = 'publica';

    var claseCabecera = 'cabecera-publica';
    if (opciones.sobrePortada) {
        claseCabecera = 'cabecera-publica sobre-portada';   // transparente, encima de la foto
    }
    var enlaces = '';
    if (opciones.entrar) {
        enlaces += '<a href="#login"><span class="largo">Iniciar sesión</span><span class="corto">Entrar</span></a>';
    }
    if (opciones.registro) {
        enlaces += '<a class="btn btn-primario" href="#registro"><span class="largo">Crear cuenta</span><span class="corto">Regístrate</span></a>';
    }
    var claseMain = 'contenido';
    if (opciones.ancha) {
        claseMain = 'contenido ancha';                       // sin márgenes, ocupa toda la pantalla
    }

    document.getElementById('app').innerHTML = `
        <header class="${claseCabecera}">
            <a class="logo" href="#" aria-label="Refyntra, inicio"><img src="images/logo.svg" alt="Refyntra" width="158" height="36"></a>
            <nav aria-label="Principal" id="nav-publica">${enlaces}</nav>
        </header>

        <main id="contenido" tabindex="-1" class="${claseMain}"></main>

        <footer class="pie-publico">
            <div class="pie-interior">
                <div class="pie-marca">
                    <a class="logo" href="#" aria-label="Refyntra, inicio"><img src="images/logo.svg" alt="Refyntra" width="158" height="36"></a>
                    <p>Diario de partidos, reglamento y preparación física para árbitros de fútbol.</p>
                </div>
                <nav aria-label="Pie de página">
                    <a href="#registro">Crear cuenta</a>
                    <a href="#login">Iniciar sesión</a>
                    <a href="#privacidad">Política de privacidad</a>
                </nav>
            </div>
            <div class="pie-copy">
                <p>© 2026 Refyntra · Proyecto FCT (DAW)</p>
                <button type="button" class="enlace-boton" data-cambiar-tema></button>
            </div>
        </footer>`;
}

// Pantallas privadas: el menú lo rellena pintarMenu() (comun.js) cuando sabemos quién es el usuario
function dibujarPrivada() {
    document.body.className = 'privada';
    document.getElementById('app').innerHTML = `
        <div class="app">
            <aside class="lateral" id="lateral"></aside>
            <div class="zona">
                <main id="contenido" tabindex="-1" class="contenido">
                    <p class="apagado">Cargando…</p>
                </main>
            </div>
        </div>`;
}

// Escribe el HTML de la pantalla dentro de <main id="contenido"> y le pone título a la pestaña
function ponerContenido(titulo, html) {
    if (titulo === '') {
        document.title = 'Refyntra';
    } else {
        document.title = titulo + ' · Refyntra';
    }
    document.getElementById('contenido').innerHTML = html;
}
