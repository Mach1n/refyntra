/*
 * Pantalla: perfil (#perfil): mis datos, cambiar contraseña y eliminar la cuenta.
 */
function paginaPerfil(usuario) {
    var plan = 'Plan gratuito';
    if (usuario.premium) {
        plan = 'Plan Premium';
    }

    ponerContenido('Perfil', `
        <div class="cabecera-pagina"><div><h1>Perfil</h1><p>${escaparHtml(usuario.email)} · ${plan}</p></div></div>

        <div class="rejilla dos">
            <section class="tarjeta" aria-labelledby="t-datos">
                <h2 id="t-datos">Mis datos</h2>
                <form id="form-datos" class="formulario" novalidate>
                    <div class="campo">
                        <label for="nombre">Nombre</label>
                        <input type="text" id="nombre" name="nombre" maxlength="60" required>
                    </div>
                    <div class="campo">
                        <label for="apellidos">Apellidos</label>
                        <input type="text" id="apellidos" name="apellidos" maxlength="100" required>
                    </div>
                    <div class="campo">
                        <label for="id_categoria">Categoría</label>
                        <select id="id_categoria" name="id_categoria" required>
                            <option value="">Elige tu categoría</option>
                        </select>
                    </div>
                    <div class="campo">
                        <label for="sexo">Sexo</label>
                        <select id="sexo" name="sexo" aria-describedby="sexo-ayuda" required>
                            <option value="H">Hombre</option>
                            <option value="M">Mujer</option>
                        </select>
                        <span class="ayuda" id="sexo-ayuda">Para aplicar tus mínimos físicos.</span>
                    </div>
                    <div class="campo" id="caja-colegio" hidden>
                        <label for="id_colegio">Colegio arbitral</label>
                        <select id="id_colegio" name="id_colegio">
                            <option value="">Sin colegio</option>
                        </select>
                    </div>
                    <button type="submit" class="btn btn-primario">Guardar cambios</button>
                </form>
            </section>

            <section class="tarjeta" aria-labelledby="t-pass">
                <h2 id="t-pass">Cambiar contraseña</h2>
                <form id="form-clave" class="formulario" novalidate>
                    <div class="campo">
                        <label for="actual">Contraseña actual</label>
                        <input type="password" id="actual" name="actual" autocomplete="current-password" required>
                    </div>
                    <div class="campo">
                        <label for="nueva">Nueva contraseña</label>
                        <input type="password" id="nueva" name="nueva" autocomplete="new-password" minlength="8" aria-describedby="nueva-ayuda" required>
                        <span class="ayuda" id="nueva-ayuda">Mínimo 8 caracteres.</span>
                    </div>
                    <div class="campo">
                        <label for="nueva2">Repite la nueva contraseña</label>
                        <input type="password" id="nueva2" name="nueva2" autocomplete="new-password" data-igual-que="nueva" required>
                    </div>
                    <button type="submit" class="btn btn-primario">Cambiar contraseña</button>
                </form>
            </section>
        </div>

        <section class="tarjeta" aria-labelledby="t-borrar" style="margin-top:1rem;max-width:760px">
            <h2 id="t-borrar">Eliminar mi cuenta</h2>
            <p>Se borrarán de forma definitiva tu cuenta y todos tus partidos, incidencias, tests, marcas y entrenamientos. No se puede deshacer.</p>
            <form id="form-borrar" class="formulario" novalidate>
                <div class="campo">
                    <label for="clave_borrado">Tu contraseña</label>
                    <input type="password" id="clave_borrado" name="clave_borrado" autocomplete="current-password" required>
                </div>
                <div class="campo">
                    <label class="opcion-test" for="confirmo">
                        <input type="checkbox" id="confirmo" name="confirmo" required>
                        <span>Entiendo que se borrarán todos mis datos.</span>
                    </label>
                </div>
                <button type="submit" class="btn btn-peligro">Eliminar mi cuenta</button>
            </form>
        </section>`);

    // Primero rellenamos las listas y después ponemos los datos del usuario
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
        document.getElementById('nombre').value = usuario.nombre;
        document.getElementById('apellidos').value = usuario.apellidos;
        document.getElementById('id_categoria').value = usuario.id_categoria;
        document.getElementById('sexo').value = usuario.sexo;
        if (usuario.id_colegio !== null) {
            document.getElementById('id_colegio').value = usuario.id_colegio;
        }
    });

    document.getElementById('form-datos').addEventListener('submit', perfilGuardarDatos);
    if (usuario.ejemplo) {
        // La cuenta de ejemplo la usa todo el mundo: PHP no deja cambiar su contraseña ni borrarla
        document.getElementById('t-pass').textContent = 'Cuenta de ejemplo';
        document.getElementById('form-clave').outerHTML =
            '<p class="apagado">Esta es la cuenta de ejemplo y la puede usar cualquiera, así que no se puede cambiar su contraseña ni borrarla. No guardes aquí datos personales.</p>';
        document.getElementById('t-borrar').closest('section').remove();
    } else {
        document.getElementById('form-clave').addEventListener('submit', perfilCambiarClave);
        document.getElementById('form-borrar').addEventListener('submit', perfilBorrarCuenta);
    }
}

function perfilGuardarDatos(evento) {
    evento.preventDefault();
    var formulario = document.getElementById('form-datos');
    if (validarFormulario(formulario) === false) {
        return;
    }
    llamarApi('perfil', 'guardar_datos', datosDelFormulario(formulario), function (respuesta) {
        if (respuesta.ok) {
            // Volvemos a dibujar la pantalla para que el menú y el resto tengan los datos nuevos
            guardarAvisoParaDespues('ok', 'Datos actualizados.');
            irA('perfil');
        } else {
            mostrarErroresServidor(formulario, respuesta.errores);
        }
    });
}

function perfilCambiarClave(evento) {
    evento.preventDefault();
    var formulario = document.getElementById('form-clave');
    if (validarFormulario(formulario) === false) {
        return;
    }
    llamarApi('perfil', 'cambiar_clave', datosDelFormulario(formulario), function (respuesta) {
        if (respuesta.ok) {
            formulario.reset();
            mostrarAviso('ok', 'Contraseña cambiada.');
        } else {
            mostrarErroresServidor(formulario, respuesta.errores);
        }
    });
}

function perfilBorrarCuenta(evento) {
    evento.preventDefault();
    var formulario = document.getElementById('form-borrar');
    if (validarFormulario(formulario) === false) {
        return;
    }
    if (!confirm('¿Seguro? Se borrarán todos tus datos para siempre.')) {
        return;
    }
    llamarApi('perfil', 'borrar_cuenta', { clave: document.getElementById('clave_borrado').value }, function (respuesta) {
        if (respuesta.ok) {
            // También lo que quedaba de esta cuenta en el dispositivo
            var usuario = usuarioRecordado();
            if (usuario !== null) {
                pendientesDe(usuario.id_usuario).forEach(function (pendiente) {
                    quitarPendiente(pendiente.datos.clave_envio);
                });
            }
            olvidarUsuario();
            alert('Tu cuenta y todos tus datos se han eliminado.');
            irA('');
        } else {
            mostrarErroresServidor(formulario, respuesta.errores);
        }
    });
}
