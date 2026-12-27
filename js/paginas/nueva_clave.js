/*
 * Pantalla: elegir una contraseña nueva (#nueva_clave?token=...). Se llega desde el enlace del correo.
 */
function paginaNuevaClave() {
    dibujarPublica({ sobrePortada: true, entrar: true, registro: true, ancha: true });

    ponerContenido('Nueva contraseña', `
        <section class="acceso">
            <div class="acceso-interior">
                <div class="acceso-tarjeta">
                    <h1>Nueva contraseña</h1>
                    <p class="apagado">Al cambiarla se cerrará tu sesión en todos los dispositivos.</p>
                    <div id="error-clave" class="aviso aviso-error" role="alert" hidden></div>
                    <form id="form-nueva-clave" class="formulario" novalidate>
                        <div class="campo">
                            <label for="password">Nueva contraseña</label>
                            <input type="password" id="password" name="password" autocomplete="new-password" minlength="8" aria-describedby="password-ayuda" required>
                            <span class="ayuda" id="password-ayuda">Mínimo 8 caracteres.</span>
                        </div>
                        <div class="campo">
                            <label for="password2">Repite la contraseña</label>
                            <input type="password" id="password2" autocomplete="new-password" data-igual-que="password" required>
                        </div>
                        <label class="mostrar-clave" for="ver-clave">
                            <input type="checkbox" id="ver-clave" data-mostrar="password password2"> Mostrar contraseñas
                        </label>
                        <button type="submit" class="btn btn-primario btn-bloque btn-grande" id="boton-clave">Cambiar contraseña</button>
                    </form>
                    <p class="enlace-olvido"><a href="#recuperar">Pedir otro enlace</a></p>
                </div>
            </div>
        </section>`);

    document.getElementById('form-nueva-clave').addEventListener('submit', enviarNuevaClave);
}

function enviarNuevaClave(evento) {
    evento.preventDefault();
    var formulario = document.getElementById('form-nueva-clave');
    var cajaError = document.getElementById('error-clave');
    var boton = document.getElementById('boton-clave');
    cajaError.hidden = true;

    if (validarFormulario(formulario) === false) {
        return;
    }
    boton.disabled = true;
    boton.textContent = 'Cambiando…';

    var datos = datosDelFormulario(formulario);
    datos.token = parametroUrl('token');   // el código que viene en el enlace del correo

    llamarApi('sesion', 'nueva_clave', datos, function (respuesta) {
        if (respuesta.ok) {
            guardarAvisoParaDespues('ok', 'Contraseña cambiada. Ya puedes entrar con la nueva.');
            irA('login');
            return;
        }
        cajaError.textContent = respuesta.mensaje;
        cajaError.hidden = false;
        mostrarErroresServidor(formulario, respuesta.errores);
        boton.disabled = false;
        boton.textContent = 'Cambiar contraseña';
    });
}
