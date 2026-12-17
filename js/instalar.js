/*
 * Instalar Refyntra como aplicación (PWA).
 *
 *   1. Registra el service worker (sw.js), que es lo que pide el navegador para poder instalarla.
 *   2. Si el navegador permite instalarla (Chrome, Edge y Android), enseña el botón
 *      "Instalar Refyntra". Al pulsarlo sale la ventana del navegador para instalarla
 *      y queda un icono en el escritorio o en la pantalla de inicio.
 *
 * En iPhone (Safari) no existe este botón: se instala desde Compartir > Añadir a pantalla de inicio.
 */

var avisoInstalacion = null;   // aquí guardamos el aviso del navegador hasta que se pulse el botón

if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js');
    });
}

// El navegador avisa de que la aplicación se puede instalar
window.addEventListener('beforeinstallprompt', function (evento) {
    evento.preventDefault();          // no sale la ventana todavía: la sacamos con nuestro botón
    avisoInstalacion = evento;
    botonInstalar().hidden = false;
});

// Ya está instalada: quitamos el botón
window.addEventListener('appinstalled', function () {
    avisoInstalacion = null;
    botonInstalar().hidden = true;
});

// Crea el botón la primera vez y lo devuelve
function botonInstalar() {
    var boton = document.getElementById('boton-instalar');
    if (boton === null) {
        boton = document.createElement('button');
        boton.type = 'button';
        boton.id = 'boton-instalar';
        boton.className = 'btn btn-primario boton-instalar';
        boton.innerHTML = icono('flecha') + ' Instalar Refyntra';
        boton.hidden = true;
        boton.addEventListener('click', function () {
            if (avisoInstalacion === null) {
                return;
            }
            avisoInstalacion.prompt();
            avisoInstalacion.userChoice.then(function () {
                avisoInstalacion = null;
                boton.hidden = true;
            });
        });
        document.body.appendChild(boton);
    }
    return boton;
}
