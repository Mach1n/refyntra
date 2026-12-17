/*
 * Validación de formularios en el navegador.
 *
 * Cada página llama a validarFormulario(formulario) antes de mandar los datos a la API.
 * Si hay errores, se muestra el mensaje debajo del campo y la función devuelve false.
 * PHP vuelve a comprobarlo todo; si encuentra algo, sus errores se pintan con mostrarErroresServidor().
 */

// Revisa un campo y devuelve el mensaje de error, o "" si está bien
function comprobarCampo(campo) {
    // Estos no se revisan
    if (campo.type === 'hidden' || campo.type === 'submit' || campo.type === 'button' || campo.disabled) {
        return '';
    }

    // Casilla de verificación obligatoria
    if (campo.type === 'checkbox') {
        if (campo.required && campo.checked === false) {
            return 'Tienes que marcar esta casilla.';
        }
        return '';
    }

    var valor = campo.value.trim();

    if (campo.required && valor === '') {
        if (campo.tagName === 'SELECT') {
            return 'Elige una opción de la lista.';
        }
        return 'Este campo es obligatorio.';
    }

    // Si está vacío y no es obligatorio, no hay nada más que mirar
    if (valor === '') {
        return '';
    }

    if (campo.type === 'email') {
        if (valor.indexOf('@') === -1 || valor.indexOf('.') === -1) {
            return 'Escribe un correo válido, por ejemplo nombre@correo.com.';
        }
    }

    if (campo.type === 'number') {
        var numero = Number(valor);
        if (isNaN(numero)) {
            return 'Escribe un número.';
        }
        if (campo.min !== '' && numero < Number(campo.min)) {
            return 'El valor mínimo es ' + campo.min + '.';
        }
        if (campo.max !== '' && numero > Number(campo.max)) {
            return 'El valor máximo es ' + campo.max + '.';
        }
    }

    if (campo.type === 'date') {
        // Las fechas vienen como "2026-10-05", así que se pueden comparar como texto
        if (campo.max !== '' && valor > campo.max) {
            return 'La fecha no puede ser futura.';
        }
    }

    if (campo.minLength > 0 && valor.length < campo.minLength) {
        return 'Necesita al menos ' + campo.minLength + ' caracteres.';
    }

    if (campo.maxLength > 0 && valor.length > campo.maxLength) {
        return 'Como máximo ' + campo.maxLength + ' caracteres.';
    }

    // Repetir contraseña: tiene que coincidir con el otro campo
    var idDelOtro = campo.getAttribute('data-igual-que');
    if (idDelOtro !== null) {
        var otroCampo = document.getElementById(idDelOtro);
        if (otroCampo !== null && otroCampo.value !== campo.value) {
            return 'Las contraseñas no coinciden.';
        }
    }

    return '';
}

// Pone el mensaje de error debajo del campo
function mostrarError(campo, mensaje) {
    var idError = campo.id + '-error';
    var spanError = document.getElementById(idError);

    // Si todavía no existe el <span> del error, lo creamos
    if (spanError === null) {
        spanError = document.createElement('span');
        spanError.className = 'error-campo';
        spanError.id = idError;
        var cajaCampo = campo.closest('.campo');
        if (cajaCampo !== null) {
            cajaCampo.appendChild(spanError);
        } else {
            campo.parentNode.appendChild(spanError);
        }
    }

    spanError.textContent = mensaje;
    campo.setAttribute('aria-invalid', 'true');

    // Enlazamos el mensaje de error con su campo
    var descripcion = campo.getAttribute('aria-describedby');
    if (descripcion === null) {
        campo.setAttribute('aria-describedby', idError);
    } else if (descripcion.indexOf(idError) === -1) {
        campo.setAttribute('aria-describedby', descripcion + ' ' + idError);
    }
}

// Quita el mensaje de error de un campo
function quitarError(campo) {
    var spanError = document.getElementById(campo.id + '-error');
    if (spanError !== null) {
        spanError.remove();
    }
    campo.removeAttribute('aria-invalid');
}

// Revisa todos los campos de un formulario. Devuelve true si está todo bien.
function validarFormulario(formulario) {
    var campos = formulario.querySelectorAll('input, select, textarea');
    var primerCampoMal = null;

    for (var i = 0; i < campos.length; i++) {
        var mensaje = comprobarCampo(campos[i]);
        if (mensaje !== '') {
            mostrarError(campos[i], mensaje);
            if (primerCampoMal === null) {
                primerCampoMal = campos[i];
            }
        } else {
            quitarError(campos[i]);
        }
    }

    // Llevamos al usuario al primer campo que está mal
    if (primerCampoMal !== null) {
        primerCampoMal.focus();
        return false;
    }
    return true;
}

// Pinta los errores que devuelve PHP: errores = { email: 'Ya existe una cuenta...', ... }
function mostrarErroresServidor(formulario, errores) {
    var primerCampo = null;
    for (var nombre in errores) {
        var campo = formulario.querySelector('[name="' + nombre + '"]');
        if (campo !== null) {
            mostrarError(campo, errores[nombre]);
            if (primerCampo === null) {
                primerCampo = campo;
            }
        }
    }
    if (primerCampo !== null) {
        primerCampo.focus();
    }
}

// Lee todos los campos de un formulario y los devuelve en un objeto: { nombre: 'Ana', ... }
// Las casillas devuelven true/false.
function datosDelFormulario(formulario) {
    var datos = {};
    var campos = formulario.querySelectorAll('input, select, textarea');
    for (var i = 0; i < campos.length; i++) {
        var campo = campos[i];
        if (campo.name === '') {
            continue;   // los campos sin nombre (como "mostrar contraseña") no se envían
        }
        if (campo.type === 'checkbox') {
            datos[campo.name] = campo.checked;
        } else {
            datos[campo.name] = campo.value.trim();
        }
    }
    return datos;
}

// Mientras el usuario corrige un campo que estaba mal, volvemos a mirarlo y quitamos el error
function revisarAlCorregir(evento) {
    var campo = evento.target;
    if (campo.getAttribute && campo.getAttribute('aria-invalid') === 'true' && comprobarCampo(campo) === '') {
        quitarError(campo);
    }
}

// Escuchamos en todo el documento porque los formularios se crean al cambiar de pantalla
document.addEventListener('input', revisarAlCorregir);
document.addEventListener('change', revisarAlCorregir);
