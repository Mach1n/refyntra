/*
 * Pantalla: crear cuenta (#registro).
 */
function paginaRegistro() {
    dibujarPublica({ sobrePortada: true, entrar: true, registro: false, ancha: true });

    ponerContenido('Crear cuenta', `
        <section class="acceso">
            <div class="acceso-interior">
                <div class="acceso-tarjeta ancha">
                    <h1>Crear cuenta</h1>
                    <p class="apagado">Empieza con 30 días de Premium de prueba. No necesitas tarjeta.</p>
                    <div id="error-registro" class="aviso aviso-error" role="alert" hidden></div>
                    <form id="form-registro" class="formulario" novalidate>
                        <div class="fila-campos">
                            <div class="campo">
                                <label for="nombre">Nombre</label>
                                <input type="text" id="nombre" name="nombre" autocomplete="given-name" maxlength="60" required>
                            </div>
                            <div class="campo">
                                <label for="apellidos">Apellidos</label>
                                <input type="text" id="apellidos" name="apellidos" autocomplete="family-name" maxlength="100" required>
                            </div>
                        </div>
                        <div class="campo">
                            <label for="email">Correo electrónico</label>
                            <input type="email" id="email" name="email" autocomplete="email" maxlength="150" required>
                        </div>
                        <div class="fila-campos">
                            <div class="campo">
                                <label for="id_categoria">Categoría</label>
                                <select id="id_categoria" name="id_categoria" required>
                                    <option value="">Elige tu categoría</option>
                                </select>
                            </div>
                            <div class="campo">
                                <label for="sexo">Sexo</label>
                                <select id="sexo" name="sexo" aria-describedby="sexo-ayuda" required>
                                    <option value="">Elige</option>
                                    <option value="H">Hombre</option>
                                    <option value="M">Mujer</option>
                                </select>
                                <span class="ayuda" id="sexo-ayuda">Para aplicar tus mínimos físicos.</span>
                            </div>
                        </div>
                        <!-- Solo se enseña si hay colegios en la base de datos -->
                        <div class="campo" id="caja-colegio" hidden>
                            <label for="id_colegio">Colegio arbitral (opcional)</label>
                            <select id="id_colegio" name="id_colegio">
                                <option value="">Sin colegio</option>
                            </select>
                        </div>
                        <div class="fila-campos">
                            <div class="campo">
                                <label for="password">Contraseña</label>
                                <input type="password" id="password" name="password" autocomplete="new-password" minlength="8" aria-describedby="password-ayuda" required>
                                <span class="ayuda" id="password-ayuda">Mínimo 8 caracteres.</span>
                            </div>
                            <div class="campo">
                                <label for="password2">Repite la contraseña</label>
                                <input type="password" id="password2" name="password2" autocomplete="new-password" data-igual-que="password" required>
                            </div>
                        </div>
                        <label class="mostrar-clave" for="ver-clave">
                            <input type="checkbox" id="ver-clave" data-mostrar="password password2"> Mostrar contraseñas
                        </label>
                        <div class="campo">
                            <label class="opcion-test" for="acepto">
                                <input type="checkbox" id="acepto" name="acepto" value="1" required>
                                <span>He leído y acepto la <a href="#privacidad" target="_blank" rel="noopener">política de privacidad</a>.</span>
                            </label>
                        </div>
                        <button type="submit" class="btn btn-primario btn-bloque btn-grande" id="boton-crear">Crear cuenta</button>
                    </form>
                    <p class="acceso-separador"><span>¿Ya tienes cuenta?</span></p>
                    <a class="btn btn-secundario btn-bloque" href="#login">Iniciar sesión</a>
                </div>
            </div>
        </section>`);

    // Rellenamos las listas de categorías y colegios con los datos de la base de datos
    llamarApi('catalogos', 'todos', null, function (respuesta) {
        var listaCategorias = document.getElementById('id_categoria');
        for (var i = 0; i < respuesta.categorias.length; i++) {
            anadirOpcion(listaCategorias, respuesta.categorias[i].id_categoria, respuesta.categorias[i].nombre);
        }
        if (respuesta.colegios.length > 0) {
            var listaColegios = document.getElementById('id_colegio');
            for (var j = 0; j < respuesta.colegios.length; j++) {
                anadirOpcion(listaColegios, respuesta.colegios[j].id_colegio, respuesta.colegios[j].nombre);
            }
            document.getElementById('caja-colegio').hidden = false;
        }
    });

    document.getElementById('form-registro').addEventListener('submit', enviarRegistro);
}

function enviarRegistro(evento) {
    evento.preventDefault();
    var formulario = document.getElementById('form-registro');
    var boton = document.getElementById('boton-crear');
    document.getElementById('error-registro').hidden = true;

    if (validarFormulario(formulario) === false) {
        return;
    }
    boton.disabled = true;
    boton.textContent = 'Creando cuenta…';

    llamarApi('sesion', 'registro', datosDelFormulario(formulario), function (respuesta) {
        if (respuesta.ok) {
            guardarAvisoParaDespues('ok', '¡Bienvenido a Refyntra! Tienes ' + respuesta.dias_prueba + ' días de Premium de prueba.');
            irA('panel');
            return;
        }
        // PHP ha encontrado algún error: lo enseñamos debajo de cada campo
        var cajaError = document.getElementById('error-registro');
        cajaError.textContent = respuesta.mensaje;
        cajaError.hidden = false;
        mostrarErroresServidor(formulario, respuesta.errores);
        boton.disabled = false;
        boton.textContent = 'Crear cuenta';
    });
}
