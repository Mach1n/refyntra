<?php
/*
 * API del seguimiento físico:
 *   GET  fisico.php?accion=datos                  -> pruebas, mis marcas y mis mínimos (los oficiales, solo en Premium)
 *   POST fisico.php?accion=guardar_marca          -> {id_prueba, fecha, valor, observaciones}  nueva o editar (si llega id)
 *   POST fisico.php?accion=borrar_marca           -> {id}
 *   GET  fisico.php?accion=entrenamientos         -> mis entrenamientos
 *   POST fisico.php?accion=guardar_minimos        -> {minimos: {id_prueba: {modo, valor}}}
 *                                                    modo: "oficial", "propio" (con su valor) o "no" (no me la exigen)
 *   POST fisico.php?accion=guardar_prueba         -> {nombre, unidad, valor}  crea una prueba mía (valor = su mínimo, opcional)
 *   POST fisico.php?accion=borrar_prueba          -> {id}  borra una prueba mía y sus marcas
 *   POST fisico.php?accion=guardar_entrenamiento  -> {fecha, tipo, duracion_min, distancia_km, esfuerzo_rpe, notas}
 *                                                    nuevo o editar (si llega id)
 *   POST fisico.php?accion=borrar_entrenamiento   -> {id}
 *   POST fisico.php?accion=guardar_fecha_pruebas  -> {fecha}  (vacía = quitar la fecha)
 *
 * El valor de la marca llega ya convertido a número desde JavaScript:
 * segundos (6.2), segundos totales en el 2000 m (9:30 = 570), nivel (17.5) o 1/0 (apto / no apto).
 */
require 'conexion.php';
$usuario = exigirSesion();
$idUsuario = $usuario['id_usuario'];

// Una prueba que puedo usar: oficial o creada por mí (null si no existe o es de otra persona)
function buscarPrueba($idPrueba, $idUsuario)
{
    return fila('SELECT * FROM pruebas_fisicas WHERE id_prueba = ? AND (id_usuario IS NULL OR id_usuario = ?)', [$idPrueba, $idUsuario]);
}

// Comprueba el valor de una marca o de un mínimo. Devuelve el mensaje de error o ''
function errorValor($valor, $unidad)
{
    if (!is_numeric($valor) || $valor < 0 || $valor > 99999) {
        return 'La marca no es válida.';
    }
    if ($unidad == 'apto' && $valor != 0 && $valor != 1) {
        return 'Escribe «apto» o «no apto».';
    }
    if ($unidad != 'apto' && $valor == 0) {
        return 'La marca tiene que ser mayor que 0.';
    }
    return '';
}

// ---------- Datos de la página de físico ----------
if ($accion == 'datos') {
    $pruebas = filas('SELECT * FROM pruebas_fisicas WHERE id_usuario IS NULL OR id_usuario = ? ORDER BY id_prueba', [$idUsuario]);
    $marcas = filas('SELECT m.*, p.nombre AS prueba, p.unidad FROM marcas_fisicas m
                     JOIN pruebas_fisicas p ON p.id_prueba = m.id_prueba
                     WHERE m.id_usuario = ? ORDER BY m.fecha DESC, m.id_marca DESC', [$idUsuario]);

    // Mínimos oficiales de mi categoría y sexo. Si hay de varias temporadas, nos quedamos con la más reciente.
    $oficiales = [];
    if (esPremium($usuario)) {
        $todos = filas('SELECT id_prueba, valor_minimo FROM minimos_federativos
                        WHERE id_categoria = ? AND sexo = ? ORDER BY temporada DESC',
            [$usuario['id_categoria'], $usuario['sexo']]);
        foreach ($todos as $m) {
            if (!isset($oficiales[$m['id_prueba']])) {
                $oficiales[$m['id_prueba']] = (float) $m['valor_minimo'];
            }
        }
    }

    // Lo que he puesto yo manda sobre lo oficial: otro mínimo, o que esa prueba no me la exigen
    $minimos = $oficiales;
    $propios = [];
    foreach (filas('SELECT id_prueba, valor_minimo FROM minimos_usuario WHERE id_usuario = ?', [$idUsuario]) as $m) {
        if ($m['valor_minimo'] === null) {
            $propios[$m['id_prueba']] = null;
            unset($minimos[$m['id_prueba']]);
        } else {
            $propios[$m['id_prueba']] = (float) $m['valor_minimo'];
            $minimos[$m['id_prueba']] = (float) $m['valor_minimo'];
        }
    }
    responder(['ok' => true, 'pruebas' => $pruebas, 'marcas' => $marcas, 'minimos' => $minimos,
               'oficiales' => $oficiales, 'propios' => $propios,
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

    $id = (int) ($datos['id'] ?? 0);
    if ($id > 0 && valor('SELECT COUNT(*) FROM marcas_fisicas WHERE id_marca = ? AND id_usuario = ?', [$id, $idUsuario]) == 0) {
        responderError('No se ha encontrado la marca.', 404);
    }
    $prueba = buscarPrueba((int) ($datos['id_prueba'] ?? 0), $idUsuario);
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
    if ($prueba !== null && errorValor($valor, $prueba['unidad']) != '') {
        $errores['valor'] = errorValor($valor, $prueba['unidad']);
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
    if ($id > 0) {
        consulta('UPDATE marcas_fisicas SET id_prueba = ?, fecha = ?, valor = ?, observaciones = ? WHERE id_marca = ?',
            [$prueba['id_prueba'], $fecha, round($valor, 2), $observaciones, $id]);
    } else {
        consulta('INSERT INTO marcas_fisicas (id_usuario, id_prueba, fecha, valor, observaciones) VALUES (?, ?, ?, ?, ?)',
            [$idUsuario, $prueba['id_prueba'], $fecha, round($valor, 2), $observaciones]);
    }
    responder(['ok' => true]);
}

// ---------- Borrar marca ----------
if ($accion == 'borrar_marca') {
    exigirPost();
    $datos = leerDatos();
    consulta('DELETE FROM marcas_fisicas WHERE id_marca = ? AND id_usuario = ?', [(int) ($datos['id'] ?? 0), $idUsuario]);
    responder(['ok' => true]);
}

// ---------- Mis mínimos ----------
if ($accion == 'guardar_minimos') {
    exigirPost();
    $datos = leerDatos();
    $minimos = $datos['minimos'] ?? null;
    if (!is_array($minimos)) {
        responderError('Petición no válida.');
    }
    $errores = [];
    $guardar = [];   // id_prueba => valor (null = no me la exigen)
    $quitar = [];    // vuelven al mínimo oficial
    foreach ($minimos as $idPrueba => $m) {
        $prueba = buscarPrueba((int) $idPrueba, $idUsuario);
        $modo = $m['modo'] ?? '';
        if ($prueba === null) {
            responderError('No se ha encontrado la prueba.', 404);
        }
        if ($modo == 'oficial') {
            $quitar[] = $prueba['id_prueba'];
        } elseif ($modo == 'no') {
            $guardar[$prueba['id_prueba']] = null;
        } elseif ($modo == 'propio') {
            $valor = $m['valor'] ?? '';
            if ($prueba['unidad'] == 'apto') {
                $valor = 1;   // en estas pruebas lo único que se puede exigir es ser apto
            }
            $error = errorValor($valor, $prueba['unidad']);
            if ($error != '') {
                $errores['valor_' . $prueba['id_prueba']] = $error;
            } else {
                $guardar[$prueba['id_prueba']] = round($valor, 2);
            }
        } else {
            $errores['modo_' . $prueba['id_prueba']] = 'Elige una opción de la lista.';
        }
    }
    if (count($errores) > 0) {
        responderError('Revisa los campos marcados.', 422, $errores);
    }
    $db->beginTransaction();
    foreach ($quitar as $idPrueba) {
        consulta('DELETE FROM minimos_usuario WHERE id_usuario = ? AND id_prueba = ?', [$idUsuario, $idPrueba]);
    }
    foreach ($guardar as $idPrueba => $valor) {
        consulta('REPLACE INTO minimos_usuario (id_usuario, id_prueba, valor_minimo) VALUES (?, ?, ?)', [$idUsuario, $idPrueba, $valor]);
    }
    $db->commit();
    responder(['ok' => true]);
}

// ---------- Mis pruebas ----------
if ($accion == 'guardar_prueba') {
    exigirPost();
    $datos = leerDatos();
    $errores = [];
    $nombre = trim($datos['nombre'] ?? '');
    if ($nombre == '' || mb_strlen($nombre) > 80) {
        $errores['nombre'] = 'Escribe el nombre de la prueba (máximo 80 caracteres).';
    } elseif (valor('SELECT COUNT(*) FROM pruebas_fisicas WHERE nombre = ? AND (id_usuario IS NULL OR id_usuario = ?)', [$nombre, $idUsuario]) > 0) {
        $errores['nombre'] = 'Ya tienes una prueba con ese nombre.';
    }
    $unidad = $datos['unidad'] ?? '';
    $valor = $datos['valor'] ?? '';
    if (!in_array($unidad, ['s', 'mm:ss', 'nivel', 'apto'])) {
        $errores['unidad'] = 'Elige cómo se mide.';
    } elseif ($unidad == 'apto') {
        $valor = 1;
    } elseif ($valor !== '' && $valor !== null && errorValor($valor, $unidad) != '') {
        $errores['valor'] = errorValor($valor, $unidad);
    }
    if (count($errores) > 0) {
        responderError('Revisa los campos marcados.', 422, $errores);
    }
    if (valor('SELECT COUNT(*) FROM pruebas_fisicas WHERE id_usuario = ?', [$idUsuario]) >= 20) {
        responderError('Puedes crear 20 pruebas como máximo.', 403);
    }
    // En las pruebas de tiempo gana el número más bajo
    $menorEsMejor = 0;
    if ($unidad == 's' || $unidad == 'mm:ss') {
        $menorEsMejor = 1;
    }
    $db->beginTransaction();
    consulta('INSERT INTO pruebas_fisicas (nombre, unidad, menor_es_mejor, id_usuario) VALUES (?, ?, ?, ?)',
        [$nombre, $unidad, $menorEsMejor, $idUsuario]);
    $id = (int) $db->lastInsertId();
    if ($valor !== '' && $valor !== null) {
        consulta('INSERT INTO minimos_usuario (id_usuario, id_prueba, valor_minimo) VALUES (?, ?, ?)', [$idUsuario, $id, round($valor, 2)]);
    }
    $db->commit();
    responder(['ok' => true, 'id' => $id]);
}

if ($accion == 'borrar_prueba') {
    exigirPost();
    $datos = leerDatos();
    $id = (int) ($datos['id'] ?? 0);
    if (valor('SELECT COUNT(*) FROM pruebas_fisicas WHERE id_prueba = ? AND id_usuario = ?', [$id, $idUsuario]) == 0) {
        responderError('No se ha encontrado la prueba.', 404);
    }
    $db->beginTransaction();
    consulta('DELETE FROM marcas_fisicas WHERE id_prueba = ? AND id_usuario = ?', [$id, $idUsuario]);
    consulta('DELETE FROM pruebas_fisicas WHERE id_prueba = ? AND id_usuario = ?', [$id, $idUsuario]);
    $db->commit();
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

    $id = (int) ($datos['id'] ?? 0);
    if ($id > 0 && valor('SELECT COUNT(*) FROM entrenamientos WHERE id_entrenamiento = ? AND id_usuario = ?', [$id, $idUsuario]) == 0) {
        responderError('No se ha encontrado el entrenamiento.', 404);
    }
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
    if ($id > 0) {
        consulta('UPDATE entrenamientos SET fecha = ?, tipo = ?, duracion_min = ?, distancia_km = ?, esfuerzo_rpe = ?, notas = ? WHERE id_entrenamiento = ?',
            [$fecha, $tipo, $duracion, $distancia, $rpe, $notas, $id]);
    } else {
        consulta('INSERT INTO entrenamientos (id_usuario, fecha, tipo, duracion_min, distancia_km, esfuerzo_rpe, notas) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [$idUsuario, $fecha, $tipo, $duracion, $distancia, $rpe, $notas]);
        $id = (int) $db->lastInsertId();
    }
    // Devolvemos el id para que JavaScript compare esta sesión con las demás
    responder(['ok' => true, 'id' => $id]);
}

if ($accion == 'borrar_entrenamiento') {
    exigirPost();
    $datos = leerDatos();
    consulta('DELETE FROM entrenamientos WHERE id_entrenamiento = ? AND id_usuario = ?', [(int) ($datos['id'] ?? 0), $idUsuario]);
    responder(['ok' => true]);
}

responderError('Acción desconocida.');
