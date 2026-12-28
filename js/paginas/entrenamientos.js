/*
 * Pantalla: entrenamientos (#entrenamientos).
 * - Formulario para añadir una sesión o editar una que ya está.
 * - Al guardar: la sesión comparada con todos tus entrenos.
 * - Esta semana frente a tu media semanal.
 * - Consejos para mejorar tus marcas (js/consejos.js).
 * - Lista de entrenamientos con botones de editar y borrar.
 */
var entrenosLista = [];        // todos mis entrenamientos (lo que devuelve la API)
var entrenosDatosFisico = null; // pruebas, marcas, mínimos y fecha de las pruebas
var entrenosEditado = null;     // id del entrenamiento que se está editando (null = nuevo)

function paginaEntrenamientos() {
    entrenosEditado = null;
    entrenosDatosFisico = null;

    ponerContenido('Entrenamientos', `
        <div class="cabecera-pagina">
            <div><h1>Entrenamientos</h1><p>Registra tus sesiones y recibe consejos para mejorar tus marcas.</p></div>
            <a class="btn btn-secundario" href="#fisico">Volver al seguimiento físico</a>
        </div>

        <!-- Aparece al guardar una sesión -->
        <section class="tarjeta sesion-comparada" id="caja-sesion" aria-labelledby="t-sesion" hidden>
            <h2 id="t-sesion">Tu sesión comparada con tus entrenos</h2>
            <ul id="lista-sesion" class="lista-comparacion"></ul>
        </section>

        <div class="cifras">
            <div class="cifra"><span class="etiqueta">Sesiones esta semana</span><span class="valor" id="cifra-sesiones">–</span><span class="pequeno apagado" id="media-sesiones"></span></div>
            <div class="cifra"><span class="etiqueta">Minutos esta semana</span><span class="valor" id="cifra-minutos">–</span><span class="pequeno apagado" id="media-minutos"></span></div>
            <div class="cifra"><span class="etiqueta">Km esta semana</span><span class="valor" id="cifra-km">–</span><span class="pequeno apagado" id="media-km"></span></div>
            <div class="cifra"><span class="etiqueta">Sesiones en total</span><span class="valor" id="cifra-total">–</span></div>
        </div>

        <div class="rejilla dos">
            <section class="tarjeta" aria-labelledby="t-consejos">
                <h2 id="t-consejos">Consejos para mejorar tus marcas</h2>
                <div id="caja-consejos"><p class="apagado">Cargando…</p></div>
            </section>

            <section class="tarjeta" aria-labelledby="t-nuevo">
                <h2 id="t-nuevo">Nuevo entrenamiento</h2>
                <form id="form-entrenamiento" class="formulario" novalidate>
                    <div class="campo">
                        <label for="fecha">Fecha</label>
                        <input type="date" id="fecha" name="fecha" required>
                    </div>
                    <div class="campo">
                        <label for="tipo">Tipo</label>
                        <select id="tipo" name="tipo" required>
                            <option value="">Elige un tipo</option>
                            <option value="Carrera continua">Carrera continua</option>
                            <option value="Series">Series</option>
                            <option value="Fuerza">Fuerza</option>
                            <option value="Movilidad">Movilidad</option>
                            <option value="Otro">Otro</option>
                        </select>
                    </div>
                    <div class="fila-campos">
                        <div class="campo">
                            <label for="duracion_min">Duración (min)</label>
                            <input type="number" id="duracion_min" name="duracion_min" min="1" max="600" inputmode="numeric" required>
                        </div>
                        <div class="campo">
                            <label for="distancia_km">Distancia (km)</label>
                            <input type="text" id="distancia_km" name="distancia_km" inputmode="decimal" aria-describedby="distancia_km-ayuda">
                            <span class="ayuda" id="distancia_km-ayuda">Opcional. Si la pones, calculamos tu ritmo.</span>
                        </div>
                    </div>
                    <div class="campo">
                        <label for="esfuerzo_rpe">Esfuerzo percibido (1 a 10)</label>
                        <div class="rango">
                            <input type="range" id="esfuerzo_rpe" name="esfuerzo_rpe" min="1" max="10" step="1" value="6" data-salida="salida-rpe">
                            <output id="salida-rpe" for="esfuerzo_rpe">6</output>
                        </div>
                    </div>
                    <div class="campo">
                        <label for="notas">Notas (opcional)</label>
                        <input type="text" id="notas" name="notas" maxlength="255">
                    </div>
                    <div class="acciones" style="margin-top:0">
                        <button type="submit" class="btn btn-primario">Guardar entrenamiento</button>
                        <button type="button" class="btn btn-secundario" id="boton-cancelar" hidden>Cancelar</button>
                    </div>
                </form>
            </section>
        </div>

        <section class="tarjeta" aria-labelledby="t-lista">
            <h2 id="t-lista">Mis entrenamientos</h2>
            <div id="caja-entrenamientos"><p class="apagado">Cargando…</p></div>
        </section>`);

    document.getElementById('fecha').value = fechaHoy();
    document.getElementById('fecha').max = fechaHoy();
    document.getElementById('form-entrenamiento').addEventListener('submit', entrenamientosGuardar);
    document.getElementById('boton-cancelar').addEventListener('click', entrenamientosLimpiar);

    // Primero los datos de las pruebas (para los consejos) y después los entrenamientos
    llamarApi('fisico', 'datos', null, function (respuesta) {
        entrenosDatosFisico = respuesta;
        entrenamientosCargar(null);
    });
}

// Carga los entrenamientos y vuelve a pintar todo.
// idNuevo: el id de la sesión recién guardada (para compararla) o null.
function entrenamientosCargar(idNuevo) {
    llamarApi('fisico', 'entrenamientos', null, function (respuesta) {
        entrenosLista = respuesta.entrenamientos;
        entrenamientosResumen();
        entrenamientosConsejos();
        entrenamientosPintarLista();
        if (idNuevo !== null) {
            entrenamientosCompararSesion(idNuevo);
        }
    });
}

// Cifras: esta semana frente a tu media semanal
function entrenamientosResumen() {
    var r = resumenEntrenos(entrenosLista);
    document.getElementById('cifra-sesiones').textContent = r.semanaSesiones;
    document.getElementById('cifra-minutos').textContent = r.semanaMinutos;
    document.getElementById('cifra-km').textContent = numeroES(r.semanaKm, 1);
    document.getElementById('cifra-total').textContent = r.total;
    if (r.total > 0) {
        document.getElementById('media-sesiones').textContent = 'Tu media: ' + numeroES(r.mediaSesiones, 1) + ' por semana';
        document.getElementById('media-minutos').textContent = 'Tu media: ' + Math.round(r.mediaMinutos) + ' min por semana';
        document.getElementById('media-km').textContent = 'Tu media: ' + numeroES(r.mediaKm, 1) + ' km por semana';
    }
}

// Lista de consejos generados por js/consejos.js
function entrenamientosConsejos() {
    var consejos = generarConsejos({
        entrenos: entrenosLista,
        pruebas: entrenosDatosFisico.pruebas,
        marcas: entrenosDatosFisico.marcas,
        minimos: entrenosDatosFisico.minimos,
        fechaPruebas: entrenosDatosFisico.fecha_pruebas
    });

    var etiquetas = { importante: 'Prioridad', mejora: 'Mejora', bien: 'Bien' };
    var html = '<ul class="lista-consejos">';
    for (var i = 0; i < consejos.length; i++) {
        var c = consejos[i];
        html += '<li class="consejo ' + c.nivel + '">'
            + '<span class="pastilla">' + etiquetas[c.nivel] + '</span>'
            + '<strong>' + escaparHtml(c.titulo) + '</strong>'
            + '<p>' + escaparHtml(c.texto) + '</p>'
            + '</li>';
    }
    html += '</ul>';
    document.getElementById('caja-consejos').innerHTML = html;
}

// Tarjeta de arriba con la sesión recién guardada comparada con las demás
function entrenamientosCompararSesion(idNuevo) {
    var sesion = null;
    for (var i = 0; i < entrenosLista.length; i++) {
        if (Number(entrenosLista[i].id_entrenamiento) === Number(idNuevo)) {
            sesion = entrenosLista[i];
        }
    }
    if (sesion === null) {
        return;
    }
    var frases = compararSesion(sesion, entrenosLista);
    var html = '';
    for (var j = 0; j < frases.length; j++) {
        html += '<li>' + escaparHtml(frases[j]) + '</li>';
    }
    document.getElementById('t-sesion').textContent = 'Tu sesión de ' + sesion.tipo.toLowerCase() + ' comparada con tus entrenos';
    document.getElementById('lista-sesion').innerHTML = html;
    document.getElementById('caja-sesion').hidden = false;
    window.scrollTo(0, 0);
}

function entrenamientosPintarLista() {
    var caja = document.getElementById('caja-entrenamientos');
    if (entrenosLista.length === 0) {
        caja.innerHTML = '<p class="apagado">Todavía no has registrado entrenamientos.</p>';
        return;
    }
    var filas = '';
    for (var i = 0; i < entrenosLista.length; i++) {
        var x = entrenosLista[i];
        var notas = '';
        if (x.notas) {
            notas = '<div class="pequeno apagado">' + escaparHtml(x.notas) + '</div>';
        }
        var distancia = '–';
        var ritmo = '–';
        if (x.distancia_km !== null) {
            distancia = numeroES(x.distancia_km, 1);
            ritmo = textoRitmo(ritmoSesion(x));
        }
        filas += '<tr>'
            + '<td data-label="Fecha">' + fechaES(x.fecha) + '</td>'
            + '<td class="titulo">' + escaparHtml(x.tipo) + notas + '</td>'
            + '<td class="num" data-label="Minutos">' + x.duracion_min + '</td>'
            + '<td class="num" data-label="Km">' + distancia + '</td>'
            + '<td class="num" data-label="Ritmo">' + ritmo + '</td>'
            + '<td class="num" data-label="RPE">' + x.esfuerzo_rpe + '</td>'
            + '<td><div class="acciones"><button type="button" class="btn btn-secundario btn-pequeno" data-editar="' + x.id_entrenamiento + '">Editar'
            + '<span class="solo-lectores"> entrenamiento del ' + fechaES(x.fecha) + '</span></button>'
            + '<button type="button" class="btn btn-peligro btn-pequeno" data-borrar="' + x.id_entrenamiento + '">Borrar'
            + '<span class="solo-lectores"> entrenamiento del ' + fechaES(x.fecha) + '</span></button></div></td>'
            + '</tr>';
    }
    caja.innerHTML = '<div class="tabla-wrap"><table class="tabla-tarjetas">'
        + '<thead><tr><th>Fecha</th><th>Tipo</th><th class="num">Min</th><th class="num">Km</th><th class="num">Ritmo</th><th class="num">RPE</th><th>Acciones</th></tr></thead>'
        + '<tbody>' + filas + '</tbody></table></div>';

    var botones = caja.querySelectorAll('[data-borrar]');
    for (var j = 0; j < botones.length; j++) {
        botones[j].addEventListener('click', function () {
            entrenamientosBorrar(this.getAttribute('data-borrar'));
        });
    }
    var editar = caja.querySelectorAll('[data-editar]');
    for (var k = 0; k < editar.length; k++) {
        editar[k].addEventListener('click', function () {
            entrenamientosEditar(this.getAttribute('data-editar'));
        });
    }
}

// Lleva un entrenamiento al formulario para corregirlo
function entrenamientosEditar(id) {
    for (var i = 0; i < entrenosLista.length; i++) {
        var x = entrenosLista[i];
        if (String(x.id_entrenamiento) === id) {
            entrenamientosLimpiar();
            entrenosEditado = id;
            document.getElementById('fecha').value = x.fecha;
            document.getElementById('tipo').value = x.tipo;
            document.getElementById('duracion_min').value = x.duracion_min;
            document.getElementById('distancia_km').value = '';
            if (x.distancia_km !== null) {
                document.getElementById('distancia_km').value = String(Number(x.distancia_km)).replace('.', ',');
            }
            document.getElementById('esfuerzo_rpe').value = x.esfuerzo_rpe;
            document.getElementById('salida-rpe').textContent = x.esfuerzo_rpe;
            document.getElementById('notas').value = x.notas || '';
            document.getElementById('t-nuevo').textContent = 'Editar entrenamiento';
            document.getElementById('boton-cancelar').hidden = false;
            document.getElementById('t-nuevo').scrollIntoView({ block: 'center' });
            document.getElementById('fecha').focus();
        }
    }
}

// Deja el formulario listo para un entrenamiento nuevo
function entrenamientosLimpiar() {
    var formulario = document.getElementById('form-entrenamiento');
    entrenosEditado = null;
    formulario.reset();
    formulario.querySelectorAll('input, select').forEach(quitarError);
    document.getElementById('fecha').value = fechaHoy();
    document.getElementById('salida-rpe').textContent = '6';
    document.getElementById('t-nuevo').textContent = 'Nuevo entrenamiento';
    document.getElementById('boton-cancelar').hidden = true;
}

function entrenamientosGuardar(evento) {
    evento.preventDefault();
    var formulario = document.getElementById('form-entrenamiento');
    if (validarFormulario(formulario) === false) {
        return;
    }
    var datos = datosDelFormulario(formulario);
    datos.distancia_km = datos.distancia_km.replace(',', '.');   // aceptamos coma decimal
    var mensaje = 'Entrenamiento guardado.';
    if (entrenosEditado !== null) {
        datos.id = entrenosEditado;
        mensaje = 'Entrenamiento actualizado.';
    }

    llamarApi('fisico', 'guardar_entrenamiento', datos, function (respuesta) {
        if (respuesta.ok) {
            entrenamientosLimpiar();
            mostrarAviso('ok', mensaje);
            entrenamientosCargar(respuesta.id);   // recargamos y comparamos la sesión nueva
        } else {
            mostrarErroresServidor(formulario, respuesta.errores);
        }
    });
}

function entrenamientosBorrar(id) {
    if (!confirm('¿Borrar este entrenamiento?')) {
        return;
    }
    llamarApi('fisico', 'borrar_entrenamiento', { id: id }, function () {
        mostrarAviso('ok', 'Entrenamiento borrado.');
        if (entrenosEditado === id) {
            entrenamientosLimpiar();
        }
        document.getElementById('caja-sesion').hidden = true;
        entrenamientosCargar(null);
    });
}
