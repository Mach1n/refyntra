/*
 * Pantalla: iniciar sesión (#login).
 */
function paginaLogin() {
    dibujarPublica({ sobrePortada: true, entrar: false, registro: true, ancha: true });

    ponerContenido('Iniciar sesión', `
        <section class="acceso">
            <div class="acceso-interior">
                <div class="acceso-tarjeta">
                    <h1>Iniciar sesión</h1>
                    <p class="apagado">Entra con tu correo y tu contraseña.</p>
                    <div id="error-login" class="aviso aviso-error" role="alert" hidden></div>
                    <form id="form-login" class="formulario" novalidate>
                        <div class="campo">
                            <label for="email">Correo electrónico</label>
                            <input type="email" id="email" name="email" autocomplete="email" placeholder="tucorreo@ejemplo.com" required>
                        </div>
                        <div class="campo">
                            <label for="password">Contraseña</label>
                            <input type="password" id="password" name="password" autocomplete="current-password" required>
                        </div>
                        <label class="mostrar-clave" for="ver-clave">
                            <input type="checkbox" id="ver-clave" data-mostrar="password"> Mostrar contraseña
                        </label>
                        <button type="submit" class="btn btn-primario btn-bloque btn-grande" id="boton-entrar">Entrar</button>
                    </form>
                    <p class="enlace-olvido"><a href="#recuperar">¿Has olvidado tu contraseña?</a></p>
                    <p class="acceso-separador"><span>¿Aún no tienes cuenta?</span></p>
                    <a class="btn btn-secundario btn-bloque" href="#registro">Crear cuenta gratis</a>
                </div>
            </div>
        </section>`);

    // Si ya tienes la sesión iniciada, no tiene sentido estar aquí: vamos al panel
    llamarApi('sesion', 'yo', null, function (respuesta) {
        if (respuesta.usuario !== null) {
            irA('panel');
        }
    });

    document.getElementById('form-login').addEventListener('submit', enviarLogin);
}

function enviarLogin(evento) {
    evento.preventDefault();   // el formulario no se envía solo: lo mandamos nosotros con llamarApi
    var formulario = document.getElementById('form-login');
    var cajaError = document.getElementById('error-login');
    var boton = document.getElementById('boton-entrar');
    cajaError.hidden = true;

    if (validarFormulario(formulario) === false) {
        return;
    }
    boton.disabled = true;
    boton.textContent = 'Entrando…';

    llamarApi('sesion', 'login', datosDelFormulario(formulario), function (respuesta) {
        if (respuesta.ok) {
            irA('panel');
            return;
        }
        cajaError.textContent = respuesta.mensaje;
        cajaError.hidden = false;
        boton.disabled = false;
        boton.textContent = 'Entrar';
    });
}
