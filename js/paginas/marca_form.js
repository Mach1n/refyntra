/*
 * Pantalla: nueva marca física (#marca_form).
 * - Al elegir la prueba, cambia la ayuda del campo "Marca" (cómo hay que escribirla).
 * - Si eres Premium, enseña tu mínimo y, mientras escribes, te dice si lo cumples.
 * - Al guardar, convierte lo escrito en número (9:30 -> 570) y lo manda a la API.
 */
var marcaPruebas = [];
var marcaMinimos = {};      // id_prueba -> mínimo (vacío si no eres Premium)
var marcaPremium = false;

function paginaMarcaForm(usuario) {
    ponerContenido('Nueva marca', `
        <div class="cabecera-pagina"><div><h1>Nueva marca</h1><p>Guarda el resultado de una prueba física.</p></div></div>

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
    });

    document.getElementById('id_prueba').addEventListener('change', function () {
        marcaActualizarAyuda();
        marcaActualizarAviso();
    });
    document.getElementById('valor').addEventListener('input', marcaActualizarAviso);
    document.getElementById('form-marca').addEventListener('submit', marcaGuardar);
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

    if (!marcaPremium) {
        aviso.textContent = 'Con Premium verás aquí tu mínimo y si lo cumples.';
        return;
    }
    var minimo = marcaMinimos[prueba.id_prueba];
    if (minimo === undefined) {
        aviso.textContent = 'Esta prueba no se exige en tu categoría.';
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

    llamarApi('fisico', 'guardar_marca', datos, function (respuesta) {
        if (respuesta.ok) {
            guardarAvisoParaDespues('ok', 'Marca guardada.');
            irA('fisico?prueba=' + prueba.id_prueba);
            return;
        }
        mostrarErroresServidor(formulario, respuesta.errores);
    });
}
