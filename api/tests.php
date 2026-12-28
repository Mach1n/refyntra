<?php
/*
 * API de los tests de reglamento:
 *   GET  tests.php?accion=historial           -> mis tests (y cuántos llevo esta semana)
 *   GET  tests.php?accion=resultado&id=5      -> un test con la corrección de cada pregunta
 *   GET  tests.php?accion=reglas              -> mis aciertos agrupados por regla
 *   POST tests.php?accion=empezar             -> {id_tema, num, modo}  devuelve las preguntas
 *                                                modo "fallos" = solo preguntas pendientes de repasar
 *   POST tests.php?accion=terminar            -> {respuestas: {id_pregunta: id_opcion}}
 */
require 'conexion.php';
$usuario = exigirSesion();
$idUsuario = $usuario['id_usuario'];

// Preguntas pendientes de repasar: las que el usuario falló la ÚLTIMA vez que le salieron.
// (Si la falló y después la acertó, ya no está pendiente.)
function idsPendientesRepaso($idUsuario)
{
    return filas('SELECT r.id_pregunta
                  FROM respuestas_test r
                  JOIN tests_realizados t ON t.id_test = r.id_test
                  JOIN preguntas p ON p.id_pregunta = r.id_pregunta AND p.activa = 1
                  WHERE t.id_usuario = ? AND r.correcta = 0
                    AND r.id_respuesta = (SELECT MAX(r2.id_respuesta)
                                          FROM respuestas_test r2
                                          JOIN tests_realizados t2 ON t2.id_test = r2.id_test
                                          WHERE t2.id_usuario = ? AND r2.id_pregunta = r.id_pregunta)',
        [$idUsuario, $idUsuario]);
}

// Límite de tests por semana del plan gratuito (null = sin límite)
$limite = null;
if (!esPremium($usuario)) {
    $limite = $config['app']['limite_tests'];
}
$testsSemana = (int) valor('SELECT COUNT(*) FROM tests_realizados WHERE id_usuario = ? AND fecha >= ?', [$idUsuario, inicioSemana()]);

// ---------- Historial ----------
if ($accion == 'historial') {
    $tests = filas('SELECT * FROM tests_realizados WHERE id_usuario = ? ORDER BY fecha DESC, id_test DESC', [$idUsuario]);
    responder(['ok' => true, 'tests' => $tests, 'testsSemana' => $testsSemana, 'limite' => $limite,
               'totalPreguntas' => (int) valor('SELECT COUNT(*) FROM preguntas WHERE activa = 1'),
               'pendientesRepaso' => count(idsPendientesRepaso($idUsuario))]);
}

// ---------- Aciertos por regla ----------
if ($accion == 'reglas') {
    $reglas = filas('SELECT tr.numero_regla, tr.nombre, COUNT(*) AS respuestas, SUM(r.correcta) AS aciertos
                     FROM respuestas_test r
                     JOIN tests_realizados t ON t.id_test = r.id_test
                     JOIN preguntas p ON p.id_pregunta = r.id_pregunta
                     JOIN temas_reglamento tr ON tr.id_tema = p.id_tema
                     WHERE t.id_usuario = ?
                     GROUP BY tr.id_tema, tr.numero_regla, tr.nombre
                     ORDER BY tr.numero_regla', [$idUsuario]);
    responder(['ok' => true, 'reglas' => $reglas]);
}

// ---------- Resultado de un test ----------
if ($accion == 'resultado') {
    $id = (int) ($_GET['id'] ?? 0);
    $test = fila('SELECT * FROM tests_realizados WHERE id_test = ? AND id_usuario = ?', [$id, $idUsuario]);
    if ($test === null) {
        responderError('No se ha encontrado el test.', 404);
    }
    $detalle = filas('SELECT r.correcta, p.enunciado, p.explicacion, p.referencia, p.pagina, t.numero_regla,
                             elegida.texto AS elegida, buena.texto AS correcta_texto
                      FROM respuestas_test r
                      JOIN preguntas p ON p.id_pregunta = r.id_pregunta
                      JOIN temas_reglamento t ON t.id_tema = p.id_tema
                      LEFT JOIN opciones elegida ON elegida.id_opcion = r.id_opcion
                      LEFT JOIN opciones buena ON buena.id_pregunta = r.id_pregunta AND buena.es_correcta = 1
                      WHERE r.id_test = ? ORDER BY r.id_respuesta', [$id]);
    responder(['ok' => true, 'test' => $test, 'detalle' => $detalle]);
}

// ---------- Empezar un test ----------
if ($accion == 'empezar') {
    exigirPost();
    if ($limite !== null && $testsSemana >= $limite) {
        responderError('Has hecho los ' . $limite . ' tests de esta semana del plan gratuito. Se renuevan el lunes.', 403);
    }
    $datos = leerDatos();
    $num = (int) ($datos['num'] ?? 10);
    if ($num != 5 && $num != 10 && $num != 15 && $num != 20) {
        $num = 10;
    }
    $idTema = (int) ($datos['id_tema'] ?? 0);
    $modo = $datos['modo'] ?? 'normal';

    if ($modo == 'fallos') {
        // Repaso: solo las preguntas pendientes de repasar
        $lista = idsPendientesRepaso($idUsuario);
    } elseif ($idTema > 0) {
        // Preguntas activas de un tema
        $lista = filas('SELECT id_pregunta FROM preguntas WHERE activa = 1 AND id_tema = ?', [$idTema]);
    } else {
        // Preguntas activas de todos los temas
        $lista = filas('SELECT id_pregunta FROM preguntas WHERE activa = 1');
    }
    shuffle($lista);   // desordenadas
    $lista = array_slice($lista, 0, $num);
    if (count($lista) == 0) {
        if ($modo == 'fallos') {
            responderError('No tienes preguntas pendientes de repasar. ¡Bien hecho!');
        }
        responderError('No hay preguntas disponibles para ese tema.');
    }

    // Preparamos cada pregunta con sus opciones
    $preguntas = [];
    $ids = [];
    foreach ($lista as $f) {
        $idPregunta = (int) $f['id_pregunta'];
        $ids[] = $idPregunta;
        $p = fila('SELECT p.*, t.numero_regla, t.nombre AS regla FROM preguntas p
                   JOIN temas_reglamento t ON t.id_tema = p.id_tema WHERE p.id_pregunta = ?', [$idPregunta]);
        $opciones = filas('SELECT id_opcion, texto, es_correcta FROM opciones WHERE id_pregunta = ?', [$idPregunta]);
        shuffle($opciones);

        $listaOpciones = [];
        $idCorrecta = 0;
        foreach ($opciones as $o) {
            $listaOpciones[] = ['id' => (int) $o['id_opcion'], 'texto' => $o['texto']];
            if ($o['es_correcta'] == 1) {
                $idCorrecta = (int) $o['id_opcion'];
            }
        }
        $preguntas[] = [
            'id'          => $idPregunta,
            'enunciado'   => $p['enunciado'],
            'regla'       => 'Regla ' . $p['numero_regla'] . ': ' . $p['regla'],
            'explicacion' => $p['explicacion'],
            'referencia'  => $p['referencia'],
            'pagina'      => $p['pagina'],
            'opciones'    => $listaOpciones,
            'correcta'    => $idCorrecta,
        ];
    }

    // Guardamos en la sesión qué preguntas tiene el test y cuándo empezó
    $_SESSION['test'] = ['ids' => $ids, 'inicio' => time()];
    responder(['ok' => true, 'preguntas' => $preguntas]);
}

// ---------- Terminar y guardar ----------
if ($accion == 'terminar') {
    exigirPost();
    if (empty($_SESSION['test'])) {
        responderError('No hay ningún test en curso.');
    }
    $datos = leerDatos();
    $enviadas = $datos['respuestas'] ?? [];
    $ids = $_SESSION['test']['ids'];

    // Volvemos a corregir aquí con la base de datos: la nota guardada tiene que ser fiable
    $aciertos = 0;
    $respuestas = [];
    foreach ($ids as $idPregunta) {
        $idOpcion = null;
        $correcta = 0;
        if (isset($enviadas[$idPregunta])) {
            $opcion = fila('SELECT es_correcta FROM opciones WHERE id_opcion = ? AND id_pregunta = ?',
                [(int) $enviadas[$idPregunta], $idPregunta]);
            if ($opcion !== null) {
                $idOpcion = (int) $enviadas[$idPregunta];
                $correcta = (int) $opcion['es_correcta'];
            }
        }
        $aciertos = $aciertos + $correcta;
        $respuestas[] = [$idPregunta, $idOpcion, $correcta];
    }
    $total = count($ids);
    $nota = round($aciertos / $total * 10, 2);
    $duracion = time() - $_SESSION['test']['inicio'];

    $db->beginTransaction();
    consulta('INSERT INTO tests_realizados (id_usuario, fecha, num_preguntas, aciertos, nota, duracion_seg) VALUES (?, ?, ?, ?, ?, ?)',
        [$idUsuario, date('Y-m-d H:i:s'), $total, $aciertos, $nota, $duracion]);
    $idTest = (int) $db->lastInsertId();
    foreach ($respuestas as $r) {
        consulta('INSERT INTO respuestas_test (id_test, id_pregunta, id_opcion, correcta) VALUES (?, ?, ?, ?)',
            [$idTest, $r[0], $r[1], $r[2]]);
    }
    $db->commit();

    unset($_SESSION['test']);
    responder(['ok' => true, 'id' => $idTest]);
}

responderError('Acción desconocida.');
