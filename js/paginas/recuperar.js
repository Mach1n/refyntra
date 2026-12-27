/*
 * Pantalla: he olvidado mi contraseña (#recuperar). Pide el correo y manda un enlace.
 */
function paginaRecuperar() {
    dibujarPublica({ sobrePortada: true, entrar: true, registro: true, ancha: true });

    ponerContenido('Recuperar contraseña', `
        <section class="acceso">
            <div class="acceso-interior">
                <div class="acceso-tarjeta">
                    <h1>Recuperar contraseña</h1>
                    <p class="apagado">Escribe el correo de tu cuenta y te mandaremos un enlace para elegir una nueva.</p>
                    <div id="aviso-recuperar" class="aviso" role="status" hidden></div>
                    <form id="form-recuperar" class="formulario" novalidate>
                        <div class="campo">
                            <label for="email">Correo electrónico</label>
                            <input type="email" id="email" name="email" autocomplete="email" placeholder="tucorreo@ejemplo.com" required>
                        </div>
                        <button type="submit" class="btn btn-primario btn-bloque btn-grande" id="boton-recuperar">Enviar enlace</button>
                    </form>
                    <p class="enlace-olvido"><a href="#login">Volver a iniciar sesión</a></p>
                </div>
            </div>
        </section>`);

    document.getElementById('form-recuperar').addEventListener('submit', enviarRecuperar);
}

function enviarRecuperar(evento) {
    evento.preventDefault();
    var formulario = document.getElementById('form-recuperar');
    var aviso = document.getElementById('aviso-recuperar');
    var boton = document.getElementById('boton-recuperar');
    aviso.hidden = true;

    if (validarFormulario(formulario) === false) {
        return;
    }
    boton.disabled = true;
    boton.textContent = 'Enviando…';

    llamarApi('sesion', 'pedir_clave', datosDelFormulario(formulario), function (respuesta) {
        if (respuesta.ok) {
            aviso.className = 'aviso aviso-ok';
            aviso.textContent = 'Si hay una cuenta con ese correo, te llegará un enlace en unos minutos. Dura '
                + respuesta.minutos + ' minutos. Mira también en la carpeta de spam.';
            formulario.hidden = true;
        } else {
            aviso.className = 'aviso aviso-error';
            aviso.textContent = respuesta.mensaje;
        }
        aviso.hidden = false;
        boton.disabled = false;
        boton.textContent = 'Enviar enlace';
    });
}
