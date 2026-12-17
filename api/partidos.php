<?php
/*
 * API del diario de partidos:
 *   GET  partidos.php?accion=listar                  -> todos mis partidos
 *   GET  partidos.php?accion=ver&id=5                -> un partido con sus incidencias
 *   POST partidos.php?accion=guardar                 -> nuevo o editar (si llega id)
 *   POST partidos.php?accion=borrar                  -> {id}
 *   POST partidos.php?accion=guardar_incidencia      -> {id_partido, minuto, id_tipo, descripcion, acierto}
 *   POST partidos.php?accion=borrar_incidencia       -> {id}
 */
require 'conexion.php';
$usuario = exigirSesion();
$idUsuario = $usuario['id_usuario'];

// Límite del plan gratuito (null = sin límite)
$limite = null;
if (!esPremium($usuario)) {
    $limite = $config['app']['limite_partidos'];
}

// ---------- Listar ----------
if ($accion == 'listar') {
    $partidos = filas('SELECT * FROM partidos WHERE id_usuario = ? ORDER BY fecha DESC, id_partido DESC', [$idUsuario]);
    responder(['ok' => true, 'partidos' => $partidos, 'limite' => $limite]);
}

// ---------- Ver uno ----------
if ($accion == 'ver') {
    $id = (int) ($_GET['id'] ?? 0);
    // "AND id_usuario = ?" impide ver partidos de otros cambiando el id en la URL
    $partido = fila('SELECT * FROM partidos WHERE id_partido = ? AND id_usuario = ?', [$id, $idUsuario]);
    if ($partido === null) {
        responderError('No se ha encontrado el partido.', 404);
    }
    $incidencias = filas('SELECT i.*, t.nombre AS tipo FROM incidencias i
                          JOIN tipos_incidencia t ON t.id_tipo = i.id_tipo
                          WHERE i.id_partido = ? ORDER BY i.minuto, i.id_incidencia', [$id]);
    responder(['ok' => true, 'partido' => $partido, 'incidencias' => $incidencias]);
}

// ---------- Guardar (nuevo o editar) ----------
if ($accion == 'guardar') {
    exigirPost();
    $datos = leerDatos();
    $id = (int) ($datos['id'] ?? 0);

    if ($id > 0) {
        // Editar: tiene que ser un partido mío
        if (valor('SELECT COUNT(*) FROM partidos WHERE id_partido = ? AND id_usuario = ?', [$id, $idUsuario]) == 0) {
            responderError('No se ha encontrado el partido.', 404);
        }
    } elseif ($limite !== null && valor('SELECT COUNT(*) FROM partidos WHERE id_usuario = ?', [$idUsuario]) >= $limite) {
        responderError('Has llegado al límite de ' . $limite . ' partidos del plan gratuito.', 403);
    }

    // Comprobamos los datos
    $errores = [];
    $fecha = trim($datos['fecha'] ?? '');
    if (!fechaValida($fecha)) {
        $errores['fecha'] = 'Indica una fecha válida.';
    } elseif ($fecha > date('Y-m-d')) {
        $errores['fecha'] = 'La fecha no puede ser futura.';
    }
    $competicion = $datos['competicion'] ?? '';
    if (!in_array($competicion, listaCompeticiones())) {
        $errores['competicion'] = 'Elige una competición de la lista.';
    }
    $local = trim($datos['equipo_local'] ?? '');
    if ($local == '' || mb_strlen($local) > 80) {
        $errores['equipo_local'] = 'Escribe el equipo local (máximo 80 caracteres).';
    }
    $visitante = trim($datos['equipo_visitante'] ?? '');
    if ($visitante == '' || mb_strlen($visitante) > 80) {
        $errores['equipo_visitante'] = 'Escribe el equipo visitante (máximo 80 caracteres).';
    }
    $rol = $datos['rol_arbitral'] ?? '';
    if (!isset(listaRoles()[$rol])) {
        $errores['rol_arbitral'] = 'Elige tu rol en el partido.';
    }
    // Números entre 0 y 99
    $numeros = [];
    foreach (['goles_local', 'goles_visitante', 'amarillas', 'rojas', 'penaltis'] as $campo) {
        $numero = (int) ($datos[$campo] ?? 0);
        if ($numero < 0 || $numero > 99) {
            $errores[$campo] = 'Escribe un número entre 0 y 99.';
        }
        $numeros[$campo] = $numero;
    }
    $nota = (int) ($datos['autoevaluacion'] ?? 0);
    if ($nota < 1 || $nota > 10) {
        $errores['autoevaluacion'] = 'La autoevaluación va de 1 a 10.';
    }
    $notas = trim($datos['notas'] ?? '');
    if (mb_strlen($notas) > 2000) {
        $errores['notas'] = 'Las notas no pueden superar 2000 caracteres.';
    }
    if ($notas == '') {
        $notas = null;
    }

    if (count($errores) > 0) {
        responderError('Revisa los campos marcados.', 422, $errores);
    }

    $valores = [$fecha, $competicion, $local, $visitante, $rol,
                $numeros['goles_local'], $numeros['goles_visitante'], $numeros['amarillas'],
                $numeros['rojas'], $numeros['penaltis'], $nota, $notas];

    if ($id > 0) {
        $valores[] = $id;
        consulta('UPDATE partidos SET fecha = ?, competicion = ?, equipo_local = ?, equipo_visitante = ?, rol_arbitral = ?,
                  goles_local = ?, goles_visitante = ?, amarillas = ?, rojas = ?, penaltis = ?, autoevaluacion = ?, notas = ?
                  WHERE id_partido = ?', $valores);
    } else {
        $valores[] = $idUsuario;
        consulta('INSERT INTO partidos (fecha, competicion, equipo_local, equipo_visitante, rol_arbitral,
                  goles_local, goles_visitante, amarillas, rojas, penaltis, autoevaluacion, notas, id_usuario)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', $valores);
        $id = (int) $db->lastInsertId();
    }
    responder(['ok' => true, 'id' => $id]);
}

// ---------- Borrar ----------
if ($accion == 'borrar') {
    exigirPost();
    $datos = leerDatos();
    // Las incidencias se borran solas (ON DELETE CASCADE en la base de datos)
    consulta('DELETE FROM partidos WHERE id_partido = ? AND id_usuario = ?', [(int) ($datos['id'] ?? 0), $idUsuario]);
    responder(['ok' => true]);
}

// ---------- Añadir incidencia ----------
if ($accion == 'guardar_incidencia') {
    exigirPost();
    $datos = leerDatos();
    $idPartido = (int) ($datos['id_partido'] ?? 0);
    if (valor('SELECT COUNT(*) FROM partidos WHERE id_partido = ? AND id_usuario = ?', [$idPartido, $idUsuario]) == 0) {
        responderError('No se ha encontrado el partido.', 404);
    }

    $errores = [];
    $minuto = $datos['minuto'] ?? '';
    if (!is_numeric($minuto) || $minuto < 0 || $minuto > 130) {
        $errores['minuto'] = 'El minuto va de 0 a 130.';
    }
    $idTipo = (int) ($datos['id_tipo'] ?? 0);
    if (valor('SELECT COUNT(*) FROM tipos_incidencia WHERE id_tipo = ?', [$idTipo]) == 0) {
        $errores['id_tipo'] = 'Elige un tipo de incidencia.';
    }
    $descripcion = trim($datos['descripcion'] ?? '');
    if (mb_strlen($descripcion) > 255) {
        $errores['descripcion'] = 'La descripción no puede superar 255 caracteres.';
    }
    if ($descripcion == '') {
        $descripcion = null;
    }
    // Valoración: "1" acertada, "0" mejorable, "" sin valorar
    $acierto = null;
    if (($datos['acierto'] ?? '') === '1') {
        $acierto = 1;
    }
    if (($datos['acierto'] ?? '') === '0') {
        $acierto = 0;
    }

    if (count($errores) > 0) {
        responderError('Revisa los campos marcados.', 422, $errores);
    }
    consulta('INSERT INTO incidencias (id_partido, id_tipo, minuto, descripcion, acierto) VALUES (?, ?, ?, ?, ?)',
        [$idPartido, $idTipo, (int) $minuto, $descripcion, $acierto]);
    responder(['ok' => true]);
}

// ---------- Borrar incidencia ----------
if ($accion == 'borrar_incidencia') {
    exigirPost();
    $datos = leerDatos();
    // Solo si la incidencia es de un partido mío
    consulta('DELETE i FROM incidencias i JOIN partidos p ON p.id_partido = i.id_partido
              WHERE i.id_incidencia = ? AND p.id_usuario = ?', [(int) ($datos['id'] ?? 0), $idUsuario]);
    responder(['ok' => true]);
}

responderError('Acción desconocida.');
