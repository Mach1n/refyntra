<?php
/*
 * API del seguimiento físico:
 *   GET  fisico.php?accion=datos                  -> pruebas, mis marcas y mis mínimos (mínimos solo en Premium)
 *   POST fisico.php?accion=guardar_marca          -> {id_prueba, fecha, valor, observaciones}
 *   POST fisico.php?accion=borrar_marca           -> {id}
 *   GET  fisico.php?accion=entrenamientos         -> mis entrenamientos
 *   POST fisico.php?accion=guardar_entrenamiento  -> {fecha, tipo, duracion_min, distancia_km, esfuerzo_rpe, notas}
 *   POST fisico.php?accion=borrar_entrenamiento   -> {id}
 *   POST fisico.php?accion=guardar_fecha_pruebas  -> {fecha}  (vacía = quitar la fecha)
 *
 * El valor de la marca llega ya convertido a número desde JavaScript:
 * segundos (6.2), segundos totales en el 2000 m (9:30 = 570), nivel (17.5) o 1/0 (apto / no apto).
 */
require 'conexion.php';
$usuario = exigirSesion();
$idUsuario = $usuario['id_usuario'];

// ---------- Datos de la página de físico ----------
if ($accion == 'datos') {
    $pruebas = filas('SELECT * FROM pruebas_fisicas ORDER BY id_prueba');
    $marcas = filas('SELECT m.*, p.nombre AS prueba, p.unidad FROM marcas_fisicas m
                     JOIN pruebas_fisicas p ON p.id_prueba = m.id_prueba
                     WHERE m.id_usuario = ? ORDER BY m.fecha DESC, m.id_marca DESC', [$idUsuario]);

    // Mínimos de mi categoría y sexo. Si hay de varias temporadas, nos quedamos con la más reciente.
    $minimos = [];
    if (esPremium($usuario)) {
        $todos = filas('SELECT id_prueba, valor_minimo FROM minimos_federativos
                        WHERE id_categoria = ? AND sexo = ? ORDER BY temporada DESC',
            [$usuario['id_categoria'], $usuario['sexo']]);
        foreach ($todos as $m) {
            if (!isset($minimos[$m['id_prueba']])) {
                $minimos[$m['id_prueba']] = (float) $m['valor_minimo'];
            }
        }
    }
    responder(['ok' => true, 'pruebas' => $pruebas, 'marcas' => $marcas, 'minimos' => $minimos,
               'fecha_pruebas' => $usuario['fecha_pruebas']]);
}

// ---------- Fecha de las próximas pruebas físicas ----------
if ($accion == 'guardar_fecha_pruebas') {
    exigirPost();
    $datos = leerDatos();
    $fecha = trim($datos['fecha'] ?? '');
    if ($fecha == '') {
        $fecha = null;   // quitar la fecha
    } elseif (!fechaValida($fecha)) {
        responderError('Revisa los campos marcados.', 422, ['fecha_pruebas' => 'Indica una fecha válida.']);
    } elseif ($fecha < date('Y-m-d')) {
        responderError('Revisa los campos marcados.', 422, ['fecha_pruebas' => 'La fecha de las pruebas no puede haber pasado ya.']);
    }
    consulta('UPDATE usuarios SET fecha_pruebas = ? WHERE id_usuario = ?', [$fecha, $idUsuario]);
    responder(['ok' => true]);
}

// ---------- Guardar marca ----------
if ($accion == 'guardar_marca') {
    exigirPost();
    $datos = leerDatos();
    $errores = [];

    $prueba = fila('SELECT * FROM pruebas_fisicas WHERE id_prueba = ?', [(int) ($datos['id_prueba'] ?? 0)]);
    if ($prueba === null) {
        $errores['id_prueba'] = 'Elige una prueba de la lista.';
    }
    $fecha = trim($datos['fecha'] ?? '');
    if (!fechaValida($fecha)) {
        $errores['fecha'] = 'Indica una fecha válida.';
    } elseif ($fecha > date('Y-m-d')) {
        $errores['fecha'] = 'La fecha no puede ser futura.';
    }
    $valor = $datos['valor'] ?? '';
    if (!is_numeric($valor) || $valor < 0 || $valor > 99999) {
        $errores['valor'] = 'La marca no es válida.';
    } elseif ($prueba !== null && $prueba['unidad'] == 'apto' && $valor != 0 && $valor != 1) {
        $errores['valor'] = 'Escribe «apto» o «no apto».';
    } elseif ($prueba !== null && $prueba['unidad'] != 'apto' && $valor == 0) {
        $errores['valor'] = 'La marca tiene que ser mayor que 0.';
    }
    $observaciones = trim($datos['observaciones'] ?? '');
    if (mb_strlen($observaciones) > 255) {
        $errores['observaciones'] = 'Las observaciones no pueden superar 255 caracteres.';
    }
    if ($observaciones == '') {
        $observaciones = null;
    }

    if (count($errores) > 0) {
        responderError('Revisa los campos marcados.', 422, $errores);
    }
    consulta('INSERT INTO marcas_fisicas (id_usuario, id_prueba, fecha, valor, observaciones) VALUES (?, ?, ?, ?, ?)',
        [$idUsuario, $prueba['id_prueba'], $fecha, round($valor, 2), $observaciones]);
    responder(['ok' => true]);
}

// ---------- Borrar marca ----------
if ($accion == 'borrar_marca') {
    exigirPost();
    $datos = leerDatos();
    consulta('DELETE FROM marcas_fisicas WHERE id_marca = ? AND id_usuario = ?', [(int) ($datos['id'] ?? 0), $idUsuario]);
    responder(['ok' => true]);
}

// ---------- Entrenamientos ----------
if ($accion == 'entrenamientos') {
    $lista = filas('SELECT * FROM entrenamientos WHERE id_usuario = ? ORDER BY fecha DESC, id_entrenamiento DESC', [$idUsuario]);
    responder(['ok' => true, 'entrenamientos' => $lista]);
}

if ($accion == 'guardar_entrenamiento') {
    exigirPost();
    $datos = leerDatos();
    $errores = [];

    $fecha = trim($datos['fecha'] ?? '');
    if (!fechaValida($fecha)) {
        $errores['fecha'] = 'Indica una fecha válida.';
    } elseif ($fecha > date('Y-m-d')) {
        $errores['fecha'] = 'La fecha no puede ser futura.';
    }
    $tipo = $datos['tipo'] ?? '';
    if (!in_array($tipo, listaTiposEntrenamiento())) {
        $errores['tipo'] = 'Elige un tipo de entrenamiento.';
    }
    $duracion = (int) ($datos['duracion_min'] ?? 0);
    if ($duracion < 1 || $duracion > 600) {
        $errores['duracion_min'] = 'La duración va de 1 a 600 minutos.';
    }
    $distancia = $datos['distancia_km'] ?? '';
    if ($distancia === '' || $distancia === null) {
        $distancia = null;
    } elseif (!is_numeric($distancia) || $distancia < 0 || $distancia > 200) {
        $errores['distancia_km'] = 'La distancia va de 0 a 200 km.';
    }
    $rpe = (int) ($datos['esfuerzo_rpe'] ?? 0);
    if ($rpe < 1 || $rpe > 10) {
        $errores['esfuerzo_rpe'] = 'El esfuerzo percibido va de 1 a 10.';
    }
    $notas = trim($datos['notas'] ?? '');
    if (mb_strlen($notas) > 255) {
        $errores['notas'] = 'Las notas no pueden superar 255 caracteres.';
    }
    if ($notas == '') {
        $notas = null;
    }

    if (count($errores) > 0) {
        responderError('Revisa los campos marcados.', 422, $errores);
    }
    consulta('INSERT INTO entrenamientos (id_usuario, fecha, tipo, duracion_min, distancia_km, esfuerzo_rpe, notas) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [$idUsuario, $fecha, $tipo, $duracion, $distancia, $rpe, $notas]);
    // Devolvemos el id para que JavaScript compare esta sesión con las demás
    responder(['ok' => true, 'id' => (int) $db->lastInsertId()]);
}

if ($accion == 'borrar_entrenamiento') {
    exigirPost();
    $datos = leerDatos();
    consulta('DELETE FROM entrenamientos WHERE id_entrenamiento = ? AND id_usuario = ?', [(int) ($datos['id'] ?? 0), $idUsuario]);
    responder(['ok' => true]);
}

responderError('Acción desconocida.');
