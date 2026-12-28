<?php
/*
 * API del perfil:
 *   POST perfil.php?accion=guardar_datos   -> {nombre, apellidos, id_categoria, sexo, id_colegio}
 *   POST perfil.php?accion=cambiar_clave   -> {actual, nueva}
 *   POST perfil.php?accion=borrar_cuenta   -> {clave}
 */
require 'conexion.php';
$usuario = exigirSesion();
$idUsuario = $usuario['id_usuario'];
exigirPost();
$datos = leerDatos();

if (esCuentaEjemplo($usuario) && ($accion == 'cambiar_clave' || $accion == 'borrar_cuenta')) {
    responderError('Es la cuenta de ejemplo: no se puede borrar ni cambiar su contraseña.', 403);
}

// ---------- Mis datos ----------
if ($accion == 'guardar_datos') {
    $errores = [];
    $nombre = trim($datos['nombre'] ?? '');
    $apellidos = trim($datos['apellidos'] ?? '');
    $idCategoria = (int) ($datos['id_categoria'] ?? 0);
    $sexo = $datos['sexo'] ?? '';
    $idColegio = (int) ($datos['id_colegio'] ?? 0);

    if ($nombre == '' || mb_strlen($nombre) > 60) {
        $errores['nombre'] = 'Escribe tu nombre (máximo 60 caracteres).';
    }
    if ($apellidos == '' || mb_strlen($apellidos) > 100) {
        $errores['apellidos'] = 'Escribe tus apellidos (máximo 100 caracteres).';
    }
    if (valor('SELECT COUNT(*) FROM categorias WHERE id_categoria = ?', [$idCategoria]) == 0) {
        $errores['id_categoria'] = 'Elige tu categoría.';
    }
    if (!isset(listaSexos()[$sexo])) {
        $errores['sexo'] = 'Indica si eres hombre o mujer.';
    }
    if ($idColegio == 0) {
        $idColegio = null;
    } elseif (valor('SELECT COUNT(*) FROM colegios WHERE id_colegio = ?', [$idColegio]) == 0) {
        $errores['id_colegio'] = 'Elige un colegio de la lista.';
    }
    if (count($errores) > 0) {
        responderError('Revisa los campos marcados.', 422, $errores);
    }
    consulta('UPDATE usuarios SET nombre = ?, apellidos = ?, id_categoria = ?, sexo = ?, id_colegio = ? WHERE id_usuario = ?',
        [$nombre, $apellidos, $idCategoria, $sexo, $idColegio, $idUsuario]);
    responder(['ok' => true]);
}

// ---------- Cambiar contraseña ----------
if ($accion == 'cambiar_clave') {
    $errores = [];
    if (!password_verify($datos['actual'] ?? '', $usuario['password_hash'])) {
        $errores['actual'] = 'La contraseña actual no es correcta.';
    }
    $nueva = $datos['nueva'] ?? '';
    if (mb_strlen($nueva) < 8) {
        $errores['nueva'] = 'La nueva contraseña necesita al menos 8 caracteres.';
    }
    if (count($errores) > 0) {
        responderError('Revisa los campos marcados.', 422, $errores);
    }
    $hash = password_hash($nueva, PASSWORD_BCRYPT);
    consulta('UPDATE usuarios SET password_hash = ? WHERE id_usuario = ?', [$hash, $idUsuario]);
    consulta('DELETE FROM recuperaciones WHERE id_usuario = ?', [$idUsuario]);
    iniciarSesion($idUsuario, $hash);   // esta sesión sigue; las de otros dispositivos se cierran
    responder(['ok' => true]);
}

// ---------- Borrar la cuenta ----------
if ($accion == 'borrar_cuenta') {
    if (!password_verify($datos['clave'] ?? '', $usuario['password_hash'])) {
        responderError('Revisa los campos marcados.', 422, ['clave_borrado' => 'La contraseña no es correcta.']);
    }
    // Se borran también sus partidos, tests, marcas y entrenamientos (ON DELETE CASCADE)
    $db->beginTransaction();
    // Las marcas van primero: la base de datos no deja borrar una prueba propia que tenga marcas
    consulta('DELETE FROM marcas_fisicas WHERE id_usuario = ?', [$idUsuario]);
    consulta('DELETE FROM usuarios WHERE id_usuario = ?', [$idUsuario]);
    $db->commit();
    $_SESSION = [];
    session_destroy();
    responder(['ok' => true]);
}

responderError('Acción desconocida.');
