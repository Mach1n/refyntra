/*
 * Parte del formulario de nuevo partido: rellenarlo con el acta (una captura o el PDF).
 *
 * js/acta.js lee el acta. Aquí se ponen los datos en el formulario, se marcan los que conviene
 * revisar y se enseñan las tarjetas en una lista que se puede corregir antes de guardar.
 */
var partidoActaNumero = 0;    // para que cada fila de tarjeta tenga ids distintos
var partidoActaEnlaces = [];  // direcciones de los archivos que se están enseñando
var partidoActaPuestos = {};  // campo -> valor que puso la última acta leída

// Lo que se ve encima del formulario
function partidoActaCaja() {
    return `
        <section class="tarjeta caja-acta" aria-labelledby="t-acta">
            <h2 id="t-acta">Rellenar con el acta</h2>
            <p>Sube el PDF del acta cerrada o una captura. Rellenamos lo que se pueda leer y tú lo revisas antes de guardar.</p>
            <input type="file" id="archivo-acta" class="solo-lectores" accept="application/pdf,image/*" multiple aria-describedby="acta-ayuda">
            <label class="btn btn-secundario" for="archivo-acta" id="boton-acta">Elegir PDF o captura</label>
            <p class="apagado pequeno" id="acta-ayuda">Con el PDF sale más exacto. Si son varias capturas, elígelas juntas; en el ordenador también puedes pegar una con Ctrl + V. El acta no sale de tu dispositivo ni se guarda.</p>
            <progress id="avance-acta" max="100" value="0" aria-label="Leyendo el acta" hidden></progress>
            <div id="estado-acta" role="status"></div>
            <details class="datos" id="vista-acta" hidden>
                <summary>Ver el acta para comparar</summary>
                <div id="paginas-acta"></div>
            </details>
        </section>`;
}

// La lista de tarjetas, dentro del formulario. Está escondida hasta que hay alguna.
function partidoActaTarjetas() {
    return `
        <fieldset class="tarjetas-acta" id="tarjetas-acta" hidden>
            <legend>Tarjetas y penaltis</legend>
            <p class="apagado pequeno">Se guardan como incidencias del partido. Si las valoras, cuentan en el análisis de tus decisiones.</p>
            <div id="lista-tarjetas"></div>
            <button type="button" class="btn btn-secundario btn-pequeno" id="boton-tarjeta">Añadir tarjeta</button>
        </fieldset>`;
}

function partidoActaPreparar() {
    partidoActaPuestos = {};
    document.getElementById('archivo-acta').addEventListener('change', function () {
        if (this.files.length > 0) {
            partidoActaLeer(Array.prototype.slice.call(this.files));
        }
        this.value = '';      // para poder elegir otra vez el mismo archivo
    });
    document.getElementById('boton-tarjeta').addEventListener('click', function () {
        partidoActaFila({ tipo: 'Amarilla', minuto: null, acierto: '' }).querySelector('select').focus();
    });
}

// Pegar una captura con Ctrl + V. Se escucha en todo el documento, pero solo hace algo
// si está abierto el formulario de un partido nuevo.
document.addEventListener('paste', function (evento) {
    if (document.getElementById('archivo-acta') === null || !evento.clipboardData) {
        return;
    }
    var archivos = evento.clipboardData.files;
    if (archivos.length > 0 && (archivos[0].type.indexOf('image/') === 0 || actaEsPdf(archivos[0]))) {
        evento.preventDefault();
        partidoActaLeer(Array.prototype.slice.call(archivos));
    }
});

function partidoActaLeer(archivos) {
    var pantalla = numeroDePantalla;
    var boton = document.getElementById('boton-acta');
    var avance = document.getElementById('avance-acta');
    if (avance.hidden === false) {
        return;               // ya se está leyendo una
    }
    boton.textContent = 'Leyendo…';
    avance.hidden = false;
    avance.removeAttribute('value');     // sin valor: "trabajando", mientras se descarga el lector
    partidoActaEstado('info', 'Leyendo el acta. La primera vez tarda un poco más, porque se descarga el lector.');

    function terminar() {
        boton.textContent = 'Elegir otra acta';
        avance.hidden = true;
    }

    leerActa(archivos, function (porcentaje) {
        avance.value = porcentaje;
    }).then(function (datos) {
        if (pantalla !== numeroDePantalla) {
            return;           // el usuario ya se ha ido a otra pantalla
        }
        terminar();
        partidoActaVer(archivos, datos.paginas);
        partidoActaRellenar(datos);
    }).catch(function (error) {
        if (pantalla !== numeroDePantalla) {
            return;
        }
        terminar();
        if (error && error.message === 'imagen') {
            partidoActaEstado('error', 'Ese archivo no se puede abrir. Prueba con el PDF del acta o con una captura en PNG o JPG.');
        } else if (error && error.message === 'pdf') {
            partidoActaEstado('error', 'No se ha podido abrir el PDF: puede estar dañado o tener contraseña. Prueba con una captura.');
        } else {
            partidoActaEstado('error', 'No se ha podido leer el acta. Hace falta conexión a Internet la primera vez. Inténtalo de nuevo o rellena el partido a mano.');
        }
    });
}

function partidoActaEstado(tipo, texto) {
    var caja = document.getElementById('estado-acta');
    caja.className = 'aviso aviso-' + tipo;
    caja.textContent = texto;
}

// Enseña las páginas leídas, con un enlace al archivo original para verlo a tamaño completo
function partidoActaVer(archivos, paginas) {
    var caja = document.getElementById('paginas-acta');
    partidoActaEnlaces.forEach(function (direccion) {
        URL.revokeObjectURL(direccion);
    });
    partidoActaEnlaces = archivos.map(function (archivo) {
        return URL.createObjectURL(archivo);
    });
    caja.innerHTML = '';
    partidoActaEnlaces.forEach(function (direccion, posicion) {
        var enlace = document.createElement('a');
        enlace.href = direccion;
        enlace.target = '_blank';
        enlace.className = 'enlace-tarjeta';
        enlace.textContent = archivos.length === 1 ? 'Abrir en grande' : 'Abrir en grande el archivo ' + (posicion + 1);
        caja.appendChild(enlace);
    });
    paginas.forEach(function (lienzo, posicion) {
        lienzo.setAttribute('role', 'img');
        lienzo.setAttribute('aria-label', 'Página ' + (posicion + 1) + ' del acta');
        caja.appendChild(lienzo);
    });
    document.getElementById('vista-acta').hidden = false;
}

// "3 tarjetas", "2 tarjetas y 1 penalti"
function partidoActaResumen(lista) {
    var penaltis = lista.filter(function (elemento) {
        return elemento.tipo === 'Penalti';
    }).length;
    var texto = contar(lista.length - penaltis, 'tarjeta', 'tarjetas');
    if (penaltis > 0) {
        texto += ' y ' + contar(penaltis, 'penalti', 'penaltis');
    }
    return texto;
}

// Pone en el formulario lo que se ha leído y dice qué falta
function partidoActaRellenar(datos) {
    var nombres = {
        fecha: 'la fecha', equipo_local: 'el equipo local', equipo_visitante: 'el equipo visitante',
        goles_local: 'el marcador', competicion: 'la competición'
    };
    if (datos.goles_local === null && datos.fecha === null && datos.equipo_local === null && datos.tarjetas.length === 0) {
        partidoActaEstado('error', 'No reconozco un acta en ese archivo. Prueba con el PDF, con una captura de la ficha completa o rellena el partido a mano.');
        return;
    }

    var faltan = [];
    var campos = ['fecha', 'competicion', 'categoria', 'equipo_local', 'equipo_visitante', 'campo', 'goles_local', 'goles_visitante'];
    campos.forEach(function (nombre) {
        var campo = document.getElementById(nombre);
        partidoActaQuitarDuda(campo);
        quitarError(campo);
        if (datos[nombre] !== null) {
            campo.value = datos[nombre];
            partidoActaPuestos[nombre] = campo.value;
        } else {
            // Si lo que hay lo puso otra acta, es de otro partido: fuera. Lo que escribió el usuario se queda.
            if (partidoActaPuestos[nombre] === campo.value) {
                campo.value = nombre === 'fecha' ? fechaHoy() : (campo.type === 'number' ? '0' : '');
            }
            delete partidoActaPuestos[nombre];
            if (nombres[nombre]) {
                faltan.push(nombres[nombre]);
            }
        }
        if (datos.dudas.indexOf(nombre) !== -1 || (datos[nombre] === null && nombre !== 'categoria' && nombre !== 'campo')) {
            partidoActaMarcarDuda(campo);
        }
    });

    // Las tarjetas pasan a ser incidencias, así que los totales se cuentan solos
    partidoActaPonerTarjetas(datos.tarjetas);
    document.getElementById('contar_incidencias').checked = true;
    partidoFormTarjetas();

    var texto = 'Formulario rellenado: ';
    if (datos.goles_local !== null) {
        texto += 'resultado ' + datos.goles_local + '-' + datos.goles_visitante + ', ';
    }
    texto += partidoActaResumen(datos.tarjetas) + '. Compruébalo antes de guardar.';
    if (faltan.length > 0) {
        texto += ' No he podido leer: ' + faltan.join(', ') + '.';
        if (datos.paginas.length === 1) {
            texto += ' Si está en otra página del acta, elígelas juntas.';
        }
    }
    if (datos.letraPequena) {
        texto += ' La letra de la captura es muy pequeña: si la haces con la página más ampliada, saldrá mejor.';
    }
    partidoActaEstado(faltan.length > 0 || datos.letraPequena ? 'info' : 'ok', texto);
}

// ---------- Datos dudosos ----------

function partidoActaMarcarDuda(campo) {
    if (document.getElementById(campo.id + '-duda') !== null) {
        return;
    }
    var nota = document.createElement('span');
    nota.className = 'nota-duda';
    nota.id = campo.id + '-duda';
    nota.textContent = 'Revisa este dato';
    campo.closest('.campo').appendChild(nota);
    campo.classList.add('dudoso');
    campo.setAttribute('aria-describedby', nota.id);
    // Al tocarlo damos por hecho que ya lo ha revisado
    campo.addEventListener('input', function () {
        partidoActaQuitarDuda(campo);
    }, { once: true });
}

function partidoActaQuitarDuda(campo) {
    var nota = document.getElementById(campo.id + '-duda');
    if (nota !== null) {
        nota.remove();
        campo.classList.remove('dudoso');
        campo.removeAttribute('aria-describedby');
    }
}

// ---------- Lista de tarjetas ----------

// Cambia la lista entera. tarjetas: [{ tipo, minuto, acierto, duda }, ...]
function partidoActaPonerTarjetas(tarjetas) {
    document.getElementById('lista-tarjetas').innerHTML = '';
    document.getElementById('tarjetas-acta').hidden = false;
    tarjetas.forEach(partidoActaFila);
}

function partidoActaFila(tarjeta) {
    partidoActaNumero++;
    var n = partidoActaNumero;
    var fila = document.createElement('div');
    fila.className = 'fila-tarjeta';
    fila.innerHTML = `
        <div class="campo">
            <label for="tarjeta-tipo-${n}">Tipo</label>
            <select id="tarjeta-tipo-${n}" data-dato="tipo">
                <option value="Amarilla">Amarilla</option>
                <option value="Roja">Roja</option>
                <option value="Penalti">Penalti</option>
            </select>
        </div>
        <div class="campo">
            <label for="tarjeta-minuto-${n}">Minuto</label>
            <input type="number" id="tarjeta-minuto-${n}" data-dato="minuto" min="0" max="130" inputmode="numeric" required>
        </div>
        <div class="campo">
            <label for="tarjeta-acierto-${n}">Tu decisión</label>
            <select id="tarjeta-acierto-${n}" data-dato="acierto">
                <option value="">Sin valorar</option>
                <option value="1">Acertada</option>
                <option value="0">Mejorable</option>
            </select>
        </div>
        <div class="campo motivo">
            <label for="tarjeta-motivo-${n}">Motivo (opcional)</label>
            <input type="text" id="tarjeta-motivo-${n}" data-dato="descripcion" maxlength="255">
        </div>
        <button type="button" class="btn btn-peligro btn-pequeno">Quitar<span class="solo-lectores"> esta línea</span></button>`;
    fila.querySelector('[data-dato="tipo"]').value = tarjeta.tipo;
    fila.querySelector('[data-dato="acierto"]').value = tarjeta.acierto || '';
    fila.querySelector('[data-dato="descripcion"]').value = tarjeta.descripcion || '';
    var minuto = fila.querySelector('[data-dato="minuto"]');
    minuto.value = tarjeta.minuto === null ? '' : tarjeta.minuto;
    fila.querySelector('button').addEventListener('click', function () {
        fila.remove();
        document.getElementById('boton-tarjeta').focus();
    });
    document.getElementById('lista-tarjetas').appendChild(fila);
    if (tarjeta.duda) {
        partidoActaMarcarDuda(minuto);
    }
    return fila;
}

// Las tarjetas de la lista, listas para mandarlas a la API
function partidoActaLeerTarjetas() {
    var lista = [];
    document.querySelectorAll('.fila-tarjeta').forEach(function (fila) {
        lista.push({
            tipo: fila.querySelector('[data-dato="tipo"]').value,
            minuto: fila.querySelector('[data-dato="minuto"]').value,
            acierto: fila.querySelector('[data-dato="acierto"]').value,
            descripcion: fila.querySelector('[data-dato="descripcion"]').value.trim()
        });
    });
    return lista;
}
