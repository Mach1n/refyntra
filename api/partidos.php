<?php
/*
 * API del diario de partidos:
 *   GET  partidos.php?accion=listar                  -> todos mis partidos
 *   GET  partidos.php?accion=ver&id=5                -> un partido con sus incidencias
 *   POST partidos.php?accion=guardar                 -> nuevo o editar (si llega id). Uno nuevo puede traer
 *                                                       incidencias: [{tipo, minuto, acierto, descripcion}, ...]
 *   POST partidos.php?accion=borrar                  -> {id}
 *   GET  partidos.php?accion=decisiones              -> todas mis incidencias (para analizar los aciertos)
 *   POST partidos.php?accion=guardar_incidencia      -> {id_partido, minuto, id_tipo, descripcion, acierto}
 *                                                       nueva o editar (si llega id)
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

// Si el partido cuenta las tarjetas y los penaltis con sus incidencias, los vuelve a sumar
function recontarIncidencias($idPartido)
{
    $cuenta = "(SELECT LEAST(COUNT(*), 99) FROM incidencias i JOIN tipos_incidencia t ON t.id_tipo = i.id_tipo
                WHERE i.id_partido = partidos.id_partido AND t.nombre = ?)";
    consulta("UPDATE partidos SET amarillas = $cuenta, rojas = $cuenta, penaltis = $cuenta
              WHERE id_partido = ? AND contar_incidencias = 1", ['Amarilla', 'Roja', 'Penalti', $idPartido]);
}

// Comprueba las incidencias que llegan con un partido nuevo: [{tipo, minuto, acierto, descripcion}, ...]
function leerIncidencias($lista, &$errores)
{
    if (!is_array($lista) || count($lista) > 60) {
        $errores['incidencias'] = 'Las tarjetas no son válidas.';
        return [];
    }
    $correctas = [];
    foreach ($lista as $i) {
        $tipo = is_array($i) ? ($i['tipo'] ?? '') : '';
        $minuto = is_array($i) ? ($i['minuto'] ?? '') : '';
        $descripcion = is_array($i) ? ($i['descripcion'] ?? '') : '';
        if (!is_string($descripcion) || mb_strlen(trim($descripcion)) > 255) {
            $errores['incidencias'] = 'Revisa las tarjetas: el motivo no puede superar 255 caracteres.';
            return [];
        }
        $idTipo = is_string($tipo) ? valor('SELECT id_tipo FROM tipos_incidencia WHERE nombre = ?', [$tipo]) : false;
        if ($idTipo === false || !is_numeric($minuto) || $minuto < 0 || $minuto > 130) {
            $errores['incidencias'] = 'Revisa las tarjetas: el minuto va de 0 a 130.';
            return [];
        }
        $correctas[] = ['id_tipo' => $idTipo, 'minuto' => (int) $minuto, 'acierto' => leerAcierto($i['acierto'] ?? ''),
                        'descripcion' => trim($descripcion) == '' ? null : trim($descripcion)];
    }
    return $correctas;
}

// Valoración de una decisión: "1" acertada, "0" mejorable, "" sin valorar
function leerAcierto($valor)
{
    if ($valor === '1') {
        return 1;
    }
    if ($valor === '0') {
        return 0;
    }
    return null;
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

// ---------- Decisiones ----------
if ($accion == 'decisiones') {
    $decisiones = filas('SELECT i.id_partido, i.minuto, i.acierto, i.descripcion, t.nombre AS tipo,
                                p.fecha, p.equipo_local, p.equipo_visitante
                         FROM incidencias i
                         JOIN partidos p ON p.id_partido = i.id_partido
                         JOIN tipos_incidencia t ON t.id_tipo = i.id_tipo
                         WHERE p.id_usuario = ? ORDER BY p.fecha DESC, p.id_partido DESC, i.minuto', [$idUsuario]);
    responder(['ok' => true, 'decisiones' => $decisiones]);
}

// ---------- Guardar (nuevo o editar) ----------
if ($accion == 'guardar') {
    exigirPost();
    $datos = leerDatos();
    $id = (int) ($datos['id'] ?? 0);

    // Cada partido nuevo llega con una clave al azar. Si se envía dos veces (por ejemplo, porque
    // se cortó la conexión antes de recibir la respuesta), no se guarda repetido.
    $claveEnvio = $datos['clave_envio'] ?? null;
    if (!is_string($claveEnvio) || !preg_match('/^[0-9a-f]{32}$/', $claveEnvio)) {
        $claveEnvio = null;
    }
    if ($id == 0 && $claveEnvio !== null) {
        $yaGuardado = valor('SELECT id_partido FROM partidos WHERE id_usuario = ? AND clave_envio = ?', [$idUsuario, $claveEnvio]);
        if ($yaGuardado !== false) {
            responder(['ok' => true, 'id' => (int) $yaGuardado]);
        }
    }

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
    $categoria = trim($datos['categoria'] ?? '');
    if (mb_strlen($categoria) > 60) {
        $errores['categoria'] = 'La categoría no puede superar 60 caracteres.';
    }
    if ($categoria == '') {
        $categoria = null;
    }
    $campoJuego = trim($datos['campo'] ?? '');
    if (mb_strlen($campoJuego) > 100) {
        $errores['campo'] = 'El campo no puede superar 100 caracteres.';
    }
    if ($campoJuego == '') {
        $campoJuego = null;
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
    $contar = 0;
    if (!empty($datos['contar_incidencias'])) {
        $contar = 1;   // las tarjetas y los penaltis salen de las incidencias, no de lo que llegue aquí
        $numeros['amarillas'] = 0;
        $numeros['rojas'] = 0;
        $numeros['penaltis'] = 0;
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
    // Un partido nuevo puede traer ya sus incidencias (las tarjetas leídas del acta)
    $incidencias = [];
    if ($id == 0) {
        $incidencias = leerIncidencias($datos['incidencias'] ?? [], $errores);
    }

    if (count($errores) > 0) {
        responderError('Revisa los campos marcados.', 422, $errores);
    }

    $valores = [$fecha, $competicion, $categoria, $local, $visitante, $campoJuego, $rol,
                $numeros['goles_local'], $numeros['goles_visitante'], $numeros['amarillas'],
                $numeros['rojas'], $numeros['penaltis'], $contar, $nota, $notas];

    if ($id > 0) {
        $valores[] = $id;
        consulta('UPDATE partidos SET fecha = ?, competicion = ?, categoria = ?, equipo_local = ?, equipo_visitante = ?, campo = ?, rol_arbitral = ?,
                  goles_local = ?, goles_visitante = ?, amarillas = ?, rojas = ?, penaltis = ?, contar_incidencias = ?, autoevaluacion = ?, notas = ?
                  WHERE id_partido = ?', $valores);
    } else {
        $valores[] = $claveEnvio;
        $valores[] = $idUsuario;
        // IGNORE: si el mismo partido llega dos veces a la vez, la clave única deja pasar solo uno
        $ignorar = '';
        if ($claveEnvio !== null) {
            $ignorar = 'IGNORE';
        }
        $db->beginTransaction();   // o se guarda el partido con todas sus incidencias, o nada
        $sentencia = consulta("INSERT $ignorar INTO partidos (fecha, competicion, categoria, equipo_local, equipo_visitante, campo, rol_arbitral,
                  goles_local, goles_visitante, amarillas, rojas, penaltis, contar_incidencias, autoevaluacion, notas, clave_envio, id_usuario)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", $valores);
        if ($sentencia->rowCount() == 0) {
            $id = (int) valor('SELECT id_partido FROM partidos WHERE id_usuario = ? AND clave_envio = ?', [$idUsuario, $claveEnvio]);
        } else {
            $id = (int) $db->lastInsertId();
            foreach ($incidencias as $i) {
                consulta('INSERT INTO incidencias (id_partido, id_tipo, minuto, descripcion, acierto) VALUES (?, ?, ?, ?, ?)',
                    [$id, $i['id_tipo'], $i['minuto'], $i['descripcion'], $i['acierto']]);
            }
        }
        $db->commit();
    }
    recontarIncidencias($id);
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

// ---------- Guardar incidencia (nueva o editar) ----------
if ($accion == 'guardar_incidencia') {
    exigirPost();
    $datos = leerDatos();
    $idPartido = (int) ($datos['id_partido'] ?? 0);
    if (valor('SELECT COUNT(*) FROM partidos WHERE id_partido = ? AND id_usuario = ?', [$idPartido, $idUsuario]) == 0) {
        responderError('No se ha encontrado el partido.', 404);
    }
    // Editar: la incidencia tiene que ser de ese mismo partido
    $id = (int) ($datos['id'] ?? 0);
    if ($id > 0 && valor('SELECT COUNT(*) FROM incidencias WHERE id_incidencia = ? AND id_partido = ?', [$id, $idPartido]) == 0) {
        responderError('No se ha encontrado la incidencia.', 404);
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
    $acierto = leerAcierto($datos['acierto'] ?? '');

    if (count($errores) > 0) {
        responderError('Revisa los campos marcados.', 422, $errores);
    }
    if ($id > 0) {
        consulta('UPDATE incidencias SET id_tipo = ?, minuto = ?, descripcion = ?, acierto = ? WHERE id_incidencia = ?',
            [$idTipo, (int) $minuto, $descripcion, $acierto, $id]);
    } else {
        consulta('INSERT INTO incidencias (id_partido, id_tipo, minuto, descripcion, acierto) VALUES (?, ?, ?, ?, ?)',
            [$idPartido, $idTipo, (int) $minuto, $descripcion, $acierto]);
    }
    recontarIncidencias($idPartido);
    responder(['ok' => true]);
}

// ---------- Borrar incidencia ----------
if ($accion == 'borrar_incidencia') {
    exigirPost();
    $datos = leerDatos();
    $id = (int) ($datos['id'] ?? 0);
    // Solo si la incidencia es de un partido mío
    $idPartido = valor('SELECT p.id_partido FROM incidencias i JOIN partidos p ON p.id_partido = i.id_partido
                        WHERE i.id_incidencia = ? AND p.id_usuario = ?', [$id, $idUsuario]);
    if ($idPartido !== false) {
        consulta('DELETE FROM incidencias WHERE id_incidencia = ?', [$id]);
        recontarIncidencias($idPartido);
    }
    responder(['ok' => true]);
}

responderError('Acción desconocida.');
