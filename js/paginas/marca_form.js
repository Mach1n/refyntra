/*
 * Pantalla: nueva marca física (#marca_form) o editar una (#marca_form?id=5).
 * - Al elegir la prueba, cambia la ayuda del campo "Marca" (cómo hay que escribirla).
 * - Enseña tu mínimo, si lo hay, y, mientras escribes, te dice si lo cumples.
 * - Al guardar, convierte lo escrito en número (9:30 -> 570) y lo manda a la API.
 */
var marcaPruebas = [];
var marcaMinimos = {};      // id_prueba -> mínimo
var marcaPremium = false;

function paginaMarcaForm(usuario) {
    var idEditar = parametroUrl('id');   // null si es una marca nueva
    var titulo = 'Nueva marca';
    if (idEditar !== null) {
        titulo = 'Editar marca';
    }

    ponerContenido(titulo, `
        <div class="cabecera-pagina"><div><h1>${titulo}</h1><p>Guarda el resultado de una prueba física.</p></div></div>

        <form id="form-marca" class="formulario tarjeta" novalidate>
            <div class="campo">
                <label for="id_prueba">Prueba</label>
                <select id="id_prueba" name="id_prueba" required>
                    <option value="">Elige una prueba</option>
                </select>
            </div>
            <div class="fila-campos">
                <div class="campo">
                    <label for="fecha">Fecha</label>
                    <input type="date" id="fecha" name="fecha" required>
                </div>
                <div class="campo">
                    <label for="valor">Marca</label>
                    <input type="text" id="valor" name="valor" aria-describedby="valor-ayuda" required>
                    <span class="ayuda" id="valor-ayuda">Primero elige la prueba.</span>
                </div>
            </div>
            <!-- Aquí se escribe tu mínimo y si lo cumples -->
            <p id="aviso-minimo" class="aviso-minimo" aria-live="polite" hidden></p>
            <div class="campo">
                <label for="observaciones">Observaciones (opcional)</label>
                <input type="text" id="observaciones" name="observaciones" maxlength="255">
            </div>
            <div class="acciones">
                <button type="submit" class="btn btn-primario">Guardar marca</button>
                <a class="btn btn-secundario" href="#fisico">Cancelar</a>
            </div>
        </form>`);

    marcaPremium = usuario.premium;
    document.getElementById('fecha').value = fechaHoy();
    document.getElementById('fecha').max = fechaHoy();

    llamarApi('fisico', 'datos', null, function (respuesta) {
        marcaPruebas = respuesta.pruebas;
        marcaMinimos = respuesta.minimos;
        var lista = document.getElementById('id_prueba');
        for (var i = 0; i < marcaPruebas.length; i++) {
            anadirOpcion(lista, marcaPruebas[i].id_prueba, marcaPruebas[i].nombre);
        }
        if (idEditar !== null) {
            marcaRellenar(respuesta.marcas, idEditar);
        }
    });

    document.getElementById('id_prueba').addEventListener('change', function () {
        marcaActualizarAyuda();
        marcaActualizarAviso();
    });
    document.getElementById('valor').addEventListener('input', marcaActualizarAviso);
    document.getElementById('form-marca').addEventListener('submit', marcaGuardar);
}

// Modo editar: rellenamos el formulario con los datos de la marca
function marcaRellenar(marcas, id) {
    for (var i = 0; i < marcas.length; i++) {
        if (String(marcas[i].id_marca) === id) {
            document.getElementById('id_prueba').value = marcas[i].id_prueba;
            document.getElementById('fecha').value = marcas[i].fecha;
            document.getElementById('valor').value = textoMarca(marcas[i].valor, marcas[i].unidad);
            document.getElementById('observaciones').value = marcas[i].observaciones || '';
            marcaActualizarAyuda();
            marcaActualizarAviso();
            return;
        }
    }
    guardarAvisoParaDespues('error', 'No se ha encontrado la marca.');
    irA('fisico');
}

// Prueba elegida en la lista (o null si no hay ninguna)
function marcaPruebaElegida() {
    var id = document.getElementById('id_prueba').value;
    for (var i = 0; i < marcaPruebas.length; i++) {
        if (String(marcaPruebas[i].id_prueba) === id) {
            return marcaPruebas[i];
        }
    }
    return null;
}

// Cambia la ayuda y el ejemplo del campo "Marca"
function marcaActualizarAyuda() {
    var prueba = marcaPruebaElegida();
    var ayuda = document.getElementById('valor-ayuda');
    var campoMarca = document.getElementById('valor');
    if (prueba === null) {
        ayuda.textContent = 'Primero elige la prueba.';
        campoMarca.placeholder = '';
        return;
    }
    ayuda.textContent = textoAyuda(prueba.unidad);
    campoMarca.placeholder = textoEjemplo(prueba.unidad);
}

// Escribe en el aviso tu mínimo y si lo cumples
function marcaActualizarAviso() {
    var aviso = document.getElementById('aviso-minimo');
    var prueba = marcaPruebaElegida();
    if (prueba === null) {
        aviso.hidden = true;
        return;
    }
    aviso.hidden = false;
    aviso.className = 'aviso-minimo';

    var minimo = marcaMinimos[prueba.id_prueba];
    if (minimo === undefined) {
        if (marcaPremium) {
            aviso.innerHTML = 'No te exigen esta prueba. Si te la piden, <a href="#minimos">pon tu mínimo</a>.';
        } else {
            aviso.innerHTML = '<a href="#minimos">Pon tu mínimo</a> y verás aquí si lo cumples. El oficial es del plan Premium.';
        }
        return;
    }

    var textoMinimo = 'Tu mínimo: ' + formatearMarca(minimo, prueba.unidad) + '.';
    var valor = leerMarca(document.getElementById('valor').value, prueba.unidad);
    if (valor === null) {
        aviso.textContent = textoMinimo;   // todavía no ha escrito nada (o está a medias)
        return;
    }

    var menorEsMejor = Number(prueba.menor_es_mejor) === 1;
    if (cumpleMinimo(valor, minimo, menorEsMejor)) {
        aviso.textContent = textoMinimo + ' ¡Lo cumples!';
        aviso.className = 'aviso-minimo ok';
        return;
    }
    var mensaje = textoMinimo + ' Todavía no lo cumples';
    // En las pruebas de tiempo decimos cuánto sobra
    if (prueba.unidad === 's') {
        mensaje = mensaje + ': te sobran ' + numeroES(valor - minimo, 2) + ' s';
    }
    if (prueba.unidad === 'mm:ss') {
        mensaje = mensaje + ': te sobran ' + Math.round(valor - minimo) + ' segundos';
    }
    aviso.textContent = mensaje + '.';
    aviso.className = 'aviso-minimo no';
}

function marcaGuardar(evento) {
    evento.preventDefault();
    var formulario = document.getElementById('form-marca');
    if (validarFormulario(formulario) === false) {
        return;
    }
    // Convertimos lo escrito en número según la prueba
    var prueba = marcaPruebaElegida();
    var campoMarca = document.getElementById('valor');
    var valor = leerMarca(campoMarca.value, prueba.unidad);
    if (valor === null) {
        mostrarError(campoMarca, textoAyuda(prueba.unidad));
        campoMarca.focus();
        return;
    }
    var datos = datosDelFormulario(formulario);
    datos.valor = valor;
    var idEditar = parametroUrl('id');
    var mensaje = 'Marca guardada.';
    if (idEditar !== null) {
        datos.id = idEditar;
        mensaje = 'Marca actualizada.';
    }

    llamarApi('fisico', 'guardar_marca', datos, function (respuesta) {
        if (respuesta.ok) {
            guardarAvisoParaDespues('ok', mensaje);
            irA('fisico?prueba=' + prueba.id_prueba);
            return;
        }
        mostrarErroresServidor(formulario, respuesta.errores);
    });
}
