/*
 * Pantalla: mis pruebas y mínimos (#minimos).
 *
 * No en todas las categorías ni en todos los colegios se hacen las mismas pruebas, ni piden los
 * mismos tiempos. Aquí el usuario elige, prueba a prueba, con qué se compara:
 *   "oficial" -> el mínimo que trae la aplicación para su categoría (solo Premium)
 *   "propio"  -> el que escriba él
 *   "no"      -> esa prueba no se la exigen
 * También puede añadir pruebas que la aplicación no trae.
 */
var minimosDatos = null;     // lo que devuelve la API
var minimosPremium = false;

function paginaMinimos(usuario) {
    minimosPremium = usuario.premium;
    ponerContenido('Mis pruebas y mínimos', `
        <div class="cabecera-pagina">
            <div>
                <h1>Mis pruebas y mínimos</h1>
                <p>Pon lo que te exigen a ti y compararemos tus marcas con eso.</p>
            </div>
            <a class="btn btn-secundario" href="#fisico">Volver al seguimiento físico</a>
        </div>

        <div class="rejilla dos">
            <section class="tarjeta" aria-labelledby="t-exigen">
                <h2 id="t-exigen">Qué te exigen</h2>
                <form id="form-minimos" class="formulario" novalidate>
                    <div id="caja-minimos"><p class="apagado">Cargando…</p></div>
                    <div><button type="submit" class="btn btn-primario">Guardar mínimos</button></div>
                </form>
            </section>

            <section class="tarjeta" aria-labelledby="t-otra">
                <h2 id="t-otra">Añadir otra prueba</h2>
                <p class="apagado">Si en tu colegio hacéis una prueba que no está en la lista, créala aquí. Solo la verás tú.</p>
                <form id="form-prueba" class="formulario" novalidate>
                    <div class="campo">
                        <label for="nombre">Nombre</label>
                        <input type="text" id="nombre" name="nombre" maxlength="80" placeholder="Agilidad" required>
                    </div>
                    <div class="campo">
                        <label for="unidad">Cómo se mide</label>
                        <select id="unidad" name="unidad" required>
                            <option value="">Elige una opción</option>
                            <option value="s">Tiempo en segundos (6,20)</option>
                            <option value="mm:ss">Tiempo en minutos y segundos (9:30)</option>
                            <option value="nivel">Nivel alcanzado (17.5)</option>
                            <option value="apto">Apto o no apto</option>
                        </select>
                    </div>
                    <div class="campo" id="caja-valor-nueva" hidden>
                        <label for="valor">Mínimo para ser apto (opcional)</label>
                        <input type="text" id="valor" name="valor" aria-describedby="valor-ayuda">
                        <span class="ayuda" id="valor-ayuda"></span>
                    </div>
                    <div><button type="submit" class="btn btn-secundario">Añadir prueba</button></div>
                </form>
            </section>
        </div>`);

    document.getElementById('form-minimos').addEventListener('submit', minimosGuardar);
    document.getElementById('form-prueba').addEventListener('submit', minimosGuardarPrueba);
    document.getElementById('unidad').addEventListener('change', minimosAyudaNueva);
    minimosCargar({});
}

// "sinGuardar": lo que el usuario tenía elegido y aún no había guardado, para no perderlo
function minimosCargar(sinGuardar) {
    llamarApi('fisico', 'datos', null, function (respuesta) {
        minimosDatos = respuesta;
        var html = '';
        for (var i = 0; i < respuesta.pruebas.length; i++) {
            html += minimosHtmlPrueba(respuesta.pruebas[i], sinGuardar[respuesta.pruebas[i].id_prueba]);
        }
        var caja = document.getElementById('caja-minimos');
        caja.innerHTML = html;

        caja.querySelectorAll('select').forEach(function (lista) {
            lista.addEventListener('change', function () {
                minimosActualizarFila(this);
            });
        });
        caja.querySelectorAll('[data-borrar]').forEach(function (boton) {
            boton.addEventListener('click', function () {
                minimosBorrarPrueba(this.getAttribute('data-borrar'));
            });
        });
    });
}

// Lo que hay guardado de una prueba: { modo, texto }
function minimosGuardado(prueba) {
    var propio = minimosDatos.propios[prueba.id_prueba];
    if (propio === undefined) {
        return { modo: 'oficial', texto: '' };
    }
    if (propio === null) {
        return { modo: 'no', texto: '' };
    }
    return { modo: 'propio', texto: textoMarca(propio, prueba.unidad) };
}

function minimosHtmlPrueba(prueba, estado) {
    var id = prueba.id_prueba;
    var esMia = prueba.id_usuario !== null;
    var oficial = minimosDatos.oficiales[id];
    if (estado === undefined) {
        estado = minimosGuardado(prueba);
    }

    // Texto de la opción "oficial", según lo que sepamos
    var textoOficial = 'No me la exigen';
    if (!esMia && oficial !== undefined) {
        textoOficial = 'El oficial: ' + formatearMarca(oficial, prueba.unidad);
    } else if (!esMia && !minimosPremium) {
        textoOficial = 'El oficial (Premium)';
    }
    var opciones = [['oficial', textoOficial], ['propio', prueba.unidad === 'apto' ? 'Me piden ser apto' : 'Me piden otro mínimo']];
    if (textoOficial !== 'No me la exigen') {
        opciones.push(['no', 'No me la exigen']);
    }

    var htmlOpciones = '';
    for (var i = 0; i < opciones.length; i++) {
        var elegida = '';
        if (opciones[i][0] === estado.modo) {
            elegida = ' selected';
        }
        htmlOpciones += '<option value="' + opciones[i][0] + '"' + elegida + '>' + escaparHtml(opciones[i][1]) + '</option>';
    }

    var borrar = '';
    if (esMia) {
        borrar = '<button type="button" class="btn btn-peligro btn-pequeno" data-borrar="' + id + '">Borrar<span class="solo-lectores"> la prueba ' + escaparHtml(prueba.nombre) + '</span></button>';
    }
    var oculto = '';
    if (estado.modo !== 'propio' || prueba.unidad === 'apto') {
        oculto = ' hidden';
    }
    return '<div class="prueba-exigida" data-prueba="' + id + '">'
        + '<div class="fila"><h3>' + escaparHtml(prueba.nombre) + '</h3>' + borrar + '</div>'
        + '<div class="fila-campos">'
        + '<div class="campo"><label for="modo_' + id + '">Qué te piden<span class="solo-lectores"> en ' + escaparHtml(prueba.nombre) + '</span></label>'
        + '<select id="modo_' + id + '" name="modo_' + id + '">' + htmlOpciones + '</select></div>'
        + '<div class="campo caja-valor"' + oculto + '><label for="valor_' + id + '">Mínimo para ser apto<span class="solo-lectores"> en ' + escaparHtml(prueba.nombre) + '</span></label>'
        + '<input type="text" id="valor_' + id + '" name="valor_' + id + '" value="' + escaparHtml(estado.texto) + '" placeholder="' + textoEjemplo(prueba.unidad) + '" aria-describedby="valor_' + id + '-ayuda">'
        + '<span class="ayuda" id="valor_' + id + '-ayuda">' + textoAyuda(prueba.unidad) + '</span></div>'
        + '</div></div>';
}

function minimosBuscar(idPrueba) {
    for (var i = 0; i < minimosDatos.pruebas.length; i++) {
        if (String(minimosDatos.pruebas[i].id_prueba) === String(idPrueba)) {
            return minimosDatos.pruebas[i];
        }
    }
    return null;
}

// Enseña el campo del mínimo solo si ha elegido poner el suyo
function minimosActualizarFila(lista) {
    var fila = lista.closest('.prueba-exigida');
    var prueba = minimosBuscar(fila.getAttribute('data-prueba'));
    fila.querySelector('.caja-valor').hidden = lista.value !== 'propio' || prueba.unidad === 'apto';
}

// Lo que hay elegido ahora en pantalla: { id_prueba: { modo, texto } }
function minimosEnPantalla() {
    var estado = {};
    document.querySelectorAll('.prueba-exigida').forEach(function (fila) {
        var id = fila.getAttribute('data-prueba');
        estado[id] = {
            modo: document.getElementById('modo_' + id).value,
            texto: document.getElementById('valor_' + id).value
        };
    });
    return estado;
}

function minimosGuardar(evento) {
    evento.preventDefault();
    if (minimosDatos === null) {
        return;
    }
    var estado = minimosEnPantalla();
    var envio = {};
    var primerError = null;
    for (var id in estado) {
        var prueba = minimosBuscar(id);
        var campo = document.getElementById('valor_' + id);
        quitarError(campo);
        envio[id] = { modo: estado[id].modo };
        if (estado[id].modo === 'propio' && prueba.unidad !== 'apto') {
            envio[id].valor = leerMarca(estado[id].texto, prueba.unidad);
            if (envio[id].valor === null) {
                mostrarError(campo, textoAyuda(prueba.unidad));
                primerError = primerError || campo;
            }
        }
    }
    if (primerError !== null) {
        primerError.focus();
        return;
    }
    llamarApi('fisico', 'guardar_minimos', { minimos: envio }, function (respuesta) {
        if (respuesta.ok) {
            guardarAvisoParaDespues('ok', 'Mínimos guardados. Ya comparamos tus marcas con ellos.');
            irA('comparativa');
        } else {
            mostrarErroresServidor(document.getElementById('form-minimos'), respuesta.errores);
            mostrarAviso('error', respuesta.mensaje);
        }
    });
}

// ---------- Pruebas creadas por el usuario ----------

function minimosAyudaNueva() {
    var unidad = document.getElementById('unidad').value;
    document.getElementById('caja-valor-nueva').hidden = unidad === '' || unidad === 'apto';
    document.getElementById('valor').placeholder = textoEjemplo(unidad);
    document.getElementById('valor-ayuda').textContent = textoAyuda(unidad);
}

function minimosGuardarPrueba(evento) {
    evento.preventDefault();
    var formulario = document.getElementById('form-prueba');
    if (validarFormulario(formulario) === false) {
        return;
    }
    var datos = datosDelFormulario(formulario);
    if (datos.unidad === 'apto') {
        datos.valor = '';
    }
    if (datos.valor !== '') {
        datos.valor = leerMarca(datos.valor, datos.unidad);
        if (datos.valor === null) {
            mostrarError(document.getElementById('valor'), textoAyuda(datos.unidad));
            document.getElementById('valor').focus();
            return;
        }
    }
    llamarApi('fisico', 'guardar_prueba', datos, function (respuesta) {
        if (respuesta.ok) {
            var sinGuardar = minimosEnPantalla();
            formulario.reset();
            minimosAyudaNueva();
            mostrarAviso('ok', 'Prueba añadida. Ya puedes registrar marcas.');
            minimosCargar(sinGuardar);
        } else if (respuesta.codigo === 422) {
            mostrarErroresServidor(formulario, respuesta.errores);
        } else {
            mostrarAviso('error', respuesta.mensaje);
        }
    });
}

function minimosBorrarPrueba(id) {
    if (!confirm('¿Borrar la prueba «' + minimosBuscar(id).nombre + '» y todas sus marcas?')) {
        return;
    }
    llamarApi('fisico', 'borrar_prueba', { id: id }, function (respuesta) {
        if (respuesta.ok) {
            mostrarAviso('ok', 'Prueba borrada.');
            minimosCargar(minimosEnPantalla());
        } else {
            mostrarAviso('error', respuesta.mensaje);
        }
    });
}
