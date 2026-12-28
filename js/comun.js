/*
 * Funciones que usan todas las pantallas:
 *   - iconos, fechas y números en formato español
 *   - avisos (mensajes de "Guardado", errores...)
 *   - cambiar de pantalla (irA) y leer datos de la dirección (parametroUrl)
 *   - el menú de las pantallas privadas
 *   - pequeños comportamientos: casilla "mostrar contraseña", deslizadores, filtros plegables
 */

// ---------- Iconos (dibujos SVG de 24x24) ----------
var TRAZOS_ICONOS = {
    panel: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    diario: '<path d="M6 3h12a1 1 0 011 1v16a1 1 0 01-1 1H6a1 1 0 01-1-1V4a1 1 0 011-1zM9 8h6M9 12h6M9 16h4"/>',
    estadisticas: '<path d="M5 20V11M12 20V4M19 20v-6"/>',
    test: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>',
    fisico: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6L13 3z"/>',
    perfil: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0115 0"/>',
    salir: '<path d="M14 4h4a1 1 0 011 1v14a1 1 0 01-1 1h-4M10 16l-4-4 4-4M6 12h9"/>',
    pizarra: '<rect x="5" y="5" width="14" height="16" rx="1.5"/><path d="M9 5V3.5h6V5M8 11l2 2M10 11l-2 2M8 16l2 2M10 16l-2 2M14 17c2.5-1 3-3.5 2.5-6.5M15 11.5l1.5-1.5 1.5 1.5"/>',
    documento: '<path d="M6 3h8l4 4v13a1 1 0 01-1 1H6a1 1 0 01-1-1V4a1 1 0 011-1zM14 3v4h4M8.5 11l2 2 3.5-3.5M8.5 16.5h7"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    luna: '<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>',
    sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    reloj: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
    flecha: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    libro: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 21H20v-3"/>'
};

// Devuelve el HTML del icono que se llama "nombre"
function icono(nombre) {
    return '<svg class="icono" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'
        + TRAZOS_ICONOS[nombre] + '</svg>';
}


// Nombre de cada rol arbitral
var ROLES = {
    principal: 'Árbitro principal',
    asistente1: 'Asistente 1',
    asistente2: 'Asistente 2',
    cuarto: 'Cuarto árbitro'
};


// ---------- Textos ----------

// Evita que un texto escrito por el usuario se convierta en HTML (protección contra XSS).
// Siempre que metamos datos del usuario con innerHTML hay que pasarlos por aquí.
function escaparHtml(texto) {
    if (texto === null || texto === undefined) {
        return '';
    }
    texto = String(texto);
    texto = texto.split('&').join('&amp;');
    texto = texto.split('<').join('&lt;');
    texto = texto.split('>').join('&gt;');
    texto = texto.split('"').join('&quot;');
    texto = texto.split("'").join('&#39;');
    return texto;
}

// "2026-10-05" (o "2026-10-05 18:30:00") -> "05/10/2026"
function fechaES(fecha) {
    if (!fecha) {
        return '';
    }
    var partes = fecha.substring(0, 10).split('-');
    return partes[2] + '/' + partes[1] + '/' + partes[0];
}

// 7.25 -> "7,3" (con los decimales que digamos y coma española)
function numeroES(numero, decimales) {
    return Number(numero).toFixed(decimales).replace('.', ',');
}

// contar(1, 'partido', 'partidos') -> "1 partido" · contar(3, ...) -> "3 partidos"
function contar(cuantos, singular, plural) {
    if (cuantos === 1) {
        return '1 ' + singular;
    }
    return cuantos + ' ' + plural;
}

// Fecha de hoy en formato "2026-10-05" (para los campos de fecha)
function fechaHoy() {
    var hoy = new Date();
    var mes = hoy.getMonth() + 1;
    var dia = hoy.getDate();
    if (mes < 10) { mes = '0' + mes; }
    if (dia < 10) { dia = '0' + dia; }
    return hoy.getFullYear() + '-' + mes + '-' + dia;
}

// Días que faltan desde hoy hasta una fecha "2026-11-15" (0 = hoy, negativo = ya pasó)
function diasHasta(fecha) {
    var partes = fecha.split('-');
    var objetivo = new Date(Number(partes[0]), Number(partes[1]) - 1, Number(partes[2]));
    var hoy = new Date();
    hoy.setHours(0, 0, 0, 0);   // contamos desde las 00:00 de hoy
    var milisegundosPorDia = 24 * 60 * 60 * 1000;
    return Math.round((objetivo - hoy) / milisegundosPorDia);
}

// Temporada de una fecha, por ejemplo "2026-10-05" -> "2026/27". Empieza el 1 de julio.
function temporadaDe(fecha) {
    var anio = Number(fecha.substring(0, 4));
    if (Number(fecha.substring(5, 7)) < 7) {
        anio = anio - 1;
    }
    return anio + '/' + String(anio + 1).substring(2);
}

function temporadaActual() {
    return temporadaDe(fechaHoy());
}

// Primer día de la temporada actual: "2026-07-01"
function inicioTemporada() {
    return temporadaActual().substring(0, 4) + '-07-01';
}

// Lee un dato de la dirección: en "index.html#partido?id=5", parametroUrl('id') devuelve "5"
function parametroUrl(nombre) {
    var partes = window.location.hash.split('?');
    if (partes.length < 2) {
        return null;
    }
    var parametros = new URLSearchParams(partes[1]);
    return parametros.get(nombre);
}

// Cambia de pantalla: irA('panel') lleva a index.html#panel (rutas.js se encarga del resto)
function irA(ruta) {
    if (window.location.hash === '#' + ruta) {
        mostrarPantalla();             // ya estamos ahí: la volvemos a dibujar
    } else {
        window.location.hash = ruta;   // al cambiar la #, rutas.js dibuja la pantalla nueva
    }
}

// Añade una opción a una lista desplegable <select>
function anadirOpcion(lista, valor, texto) {
    var opcion = document.createElement('option');
    opcion.value = valor;
    opcion.textContent = texto;
    lista.appendChild(opcion);
}


// ---------- Avisos ----------

// Muestra un aviso arriba del contenido. tipo: "ok", "error" o "info"
function mostrarAviso(tipo, texto) {
    var contenido = document.getElementById('contenido');
    if (contenido === null) {
        alert(texto);
        return;
    }
    // Quitamos el aviso anterior, si había
    var anterior = document.getElementById('aviso-pagina');
    if (anterior !== null) {
        anterior.remove();
    }
    var aviso = document.createElement('div');
    aviso.id = 'aviso-pagina';
    aviso.className = 'aviso aviso-' + tipo;
    if (tipo === 'error') {
        aviso.setAttribute('role', 'alert');
    } else {
        aviso.setAttribute('role', 'status');
    }
    aviso.textContent = texto;
    // En las pantallas de acceso va dentro de la tarjeta: arriba del todo lo taparía la cabecera
    var caja = contenido.querySelector('.acceso-tarjeta') || contenido;
    caja.insertBefore(aviso, caja.firstChild);
    window.scrollTo(0, 0);
}

// Guarda un aviso para enseñarlo en la siguiente pantalla
function guardarAvisoParaDespues(tipo, texto) {
    sessionStorage.setItem('aviso', JSON.stringify({ tipo: tipo, texto: texto }));
}

// Si hay un aviso guardado, lo enseña y lo borra
function mostrarAvisoPendiente() {
    var guardado = sessionStorage.getItem('aviso');
    if (guardado !== null) {
        sessionStorage.removeItem('aviso');
        var aviso = JSON.parse(guardado);
        mostrarAviso(aviso.tipo, aviso.texto);
    }
}


// ---------- Pantallas privadas ----------

// Dibuja el menú lateral (en el móvil es la barra de abajo)
function pintarMenu(activo, usuario) {
    var secciones = [
        ['panel', '#panel', 'Panel', 'Panel', 'panel'],
        ['diario', '#partidos', 'Diario de partidos', 'Diario', 'diario'],
        ['estadisticas', '#estadisticas', 'Estadísticas', 'Estad.', 'estadisticas'],
        ['tests', '#test', 'Test de reglamento', 'Tests', 'test'],
        ['fisico', '#fisico', 'Seguimiento físico', 'Físico', 'fisico']
    ];

    var html = '<a class="logo" href="#panel" aria-label="Refyntra, panel"><img src="images/logo.svg" alt="Refyntra" width="158" height="36"></a>';

    html += '<nav class="principal" aria-label="Principal">';
    for (var i = 0; i < secciones.length; i++) {
        var s = secciones[i];
        var marcado = '';
        if (s[0] === activo) {
            marcado = ' aria-current="page" class="activo"';
        }
        html += '<a href="' + s[1] + '"' + marcado + '>' + icono(s[4])
            + '<span class="largo">' + s[2] + '</span><span class="corto">' + s[3] + '</span></a>';
    }
    html += '</nav>';

    var marcadoPerfil = '';
    if (activo === 'perfil') {
        marcadoPerfil = ' aria-current="page" class="activo"';
    }
    var textoPlan = 'Plan gratuito';
    if (usuario.premium) {
        textoPlan = 'Premium';
        if (usuario.premium_hasta) {
            textoPlan = 'Premium hasta ' + fechaES(usuario.premium_hasta);
        }
    }
    html += '<div class="cuenta">'
        + '<a href="#perfil" title="Perfil"' + marcadoPerfil + '>' + icono('perfil') + '<span>Perfil</span></a>'
        + '<button type="button" class="enlace-boton" data-cambiar-tema></button>'
        + '<button type="button" class="enlace-boton" id="boton-salir" title="Cerrar sesión">' + icono('salir') + '<span>Cerrar sesión</span></button>'
        + '<p class="plan">' + escaparHtml(textoPlan) + '</p>'
        + '</div>';

    document.getElementById('lateral').innerHTML = html;
    document.getElementById('boton-salir').addEventListener('click', cerrarSesion);
}

function cerrarSesion() {
    var usuario = usuarioRecordado();
    if (usuario !== null && pendientesDe(usuario.id_usuario).length > 0
        && !confirm('Tienes partidos sin enviar. Se quedan en este dispositivo y se enviarán cuando vuelvas a entrar. ¿Cerrar sesión?')) {
        return;
    }
    llamarApi('sesion', 'logout', {}, function () {
        olvidarUsuario();
        irA('');   // a la portada
    });
}


// ---------- Pequeños comportamientos de toda la web ----------

// Casilla "Mostrar contraseña": al marcarla se ve lo escrito en los campos de contraseña
function activarMostrarClave() {
    var casillas = document.querySelectorAll('input[data-mostrar]');
    for (var i = 0; i < casillas.length; i++) {
        casillas[i].addEventListener('change', function () {
            var ids = this.getAttribute('data-mostrar').split(' ');
            for (var j = 0; j < ids.length; j++) {
                var campo = document.getElementById(ids[j]);
                if (this.checked) {
                    campo.type = 'text';       // se ve lo escrito
                } else {
                    campo.type = 'password';   // vuelven los puntos
                }
            }
        });
    }
}

// Deslizadores: escriben su número al lado mientras se mueven
function activarDeslizadores() {
    var deslizadores = document.querySelectorAll('input[type="range"][data-salida]');
    for (var i = 0; i < deslizadores.length; i++) {
        var salida = document.getElementById(deslizadores[i].getAttribute('data-salida'));
        salida.textContent = deslizadores[i].value;
        deslizadores[i].addEventListener('input', function () {
            document.getElementById(this.getAttribute('data-salida')).textContent = this.value;
        });
    }
}

// Filtros plegables: en pantallas grandes empiezan abiertos
function activarFiltros() {
    if (window.innerWidth >= 768) {
        var filtros = document.querySelectorAll('details.filtros');
        for (var i = 0; i < filtros.length; i++) {
            filtros[i].open = true;
        }
    }
}

// Cambia cada hueco de icono del HTML por su dibujo
function pintarIconos() {
    var huecos = document.querySelectorAll('[data-icono]');
    for (var i = 0; i < huecos.length; i++) {
        huecos[i].outerHTML = icono(huecos[i].getAttribute('data-icono'));
    }
}

// ---------- Modo claro / oscuro ----------
// El tema se apunta en la etiqueta <html> y el CSS cambia los colores según él

function temaActual() {
    if (document.documentElement.getAttribute('data-tema') === 'oscuro') {
        return 'oscuro';
    }
    return 'claro';
}

// Tema con el que empezamos: el que eligió el usuario la última vez o, si no eligió, el de su sistema
function temaInicial() {
    var guardado = null;
    try {
        guardado = localStorage.getItem('tema');   // try por si el navegador no deja usar localStorage
    } catch (error) {
        guardado = null;
    }
    if (guardado === 'oscuro' || guardado === 'claro') {
        return guardado;
    }
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'oscuro';
    }
    return 'claro';
}

function cambiarTema() {
    var nuevo = 'oscuro';
    if (temaActual() === 'oscuro') {
        nuevo = 'claro';
    }
    document.documentElement.setAttribute('data-tema', nuevo);
    try {
        localStorage.setItem('tema', nuevo);
    } catch (error) {
        // si no se puede guardar, solo dura hasta recargar
    }
    activarBotonesTema();
    // Las gráficas se dibujan con los colores del momento: si hay alguna, redibujamos la pantalla
    if (document.querySelector('canvas') !== null) {
        mostrarPantalla();
    }
}

// Pone texto e icono a los botones de cambiar el tema y les da su función
function activarBotonesTema() {
    var botones = document.querySelectorAll('[data-cambiar-tema]');
    for (var i = 0; i < botones.length; i++) {
        if (temaActual() === 'oscuro') {
            botones[i].innerHTML = icono('sol') + '<span>Modo claro</span>';
            botones[i].title = 'Modo claro';
        } else {
            botones[i].innerHTML = icono('luna') + '<span>Modo oscuro</span>';
            botones[i].title = 'Modo oscuro';
        }
        botones[i].onclick = cambiarTema;
    }
}

// Aplicamos el tema nada más cargar, antes de dibujar nada (así no se ve un parpadeo)
document.documentElement.setAttribute('data-tema', temaInicial());


// rutas.js llama a esta función cada vez que dibuja una pantalla nueva,
// para que funcionen los iconos, los deslizadores, etc. de esa pantalla
function prepararPantalla() {
    pintarIconos();
    activarMostrarClave();
    activarDeslizadores();
    activarFiltros();
    activarBotonesTema();
}
