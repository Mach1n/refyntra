<?php
/*
 * API de la sesión:
 *   GET  sesion.php?accion=yo        -> datos del usuario conectado (o null)
 *   POST sesion.php?accion=login     -> iniciar sesión {email, password}
 *   POST sesion.php?accion=logout    -> cerrar sesión
 *   POST sesion.php?accion=registro  -> crear cuenta {nombre, apellidos, email, ...}
 */
require 'conexion.php';

// ---------- ¿Quién soy? ----------
if ($accion == 'yo') {
    $usuario = usuarioActual();
    if ($usuario === null) {
        responder(['ok' => true, 'usuario' => null]);
    }
    $categoria = valor('SELECT nombre FROM categorias WHERE id_categoria = ?', [$usuario['id_categoria']]);
    // Solo mandamos lo necesario (nunca la contraseña)
    responder(['ok' => true, 'usuario' => [
        'id_usuario'    => (int) $usuario['id_usuario'],
        'nombre'        => $usuario['nombre'],
        'apellidos'     => $usuario['apellidos'],
        'email'         => $usuario['email'],
        'sexo'          => $usuario['sexo'],
        'id_categoria'  => (int) $usuario['id_categoria'],
        'categoria'     => $categoria,
        'id_colegio'    => $usuario['id_colegio'],
        'premium'       => esPremium($usuario),
        'premium_hasta' => $usuario['premium_hasta'],
        'fecha_pruebas' => $usuario['fecha_pruebas'],
    ]]);
}

// ---------- Iniciar sesión ----------
if ($accion == 'login') {
    exigirPost();
    $datos = leerDatos();
    $email = mb_strtolower(trim($datos['email'] ?? ''));
    $password = $datos['password'] ?? '';

    $usuario = fila('SELECT * FROM usuarios WHERE email = ? AND activo = 1', [$email]);
    if ($usuario === null || !password_verify($password, $usuario['password_hash'])) {
        usleep(400000);   // pequeña espera para frenar a quien prueba contraseñas
        responderError('El correo o la contraseña no son correctos.', 401);
    }

    session_regenerate_id(true);   // nuevo id de sesión al entrar (más seguro)
    $_SESSION['id_usuario'] = $usuario['id_usuario'];
    responder(['ok' => true]);
}

// ---------- Cerrar sesión ----------
if ($accion == 'logout') {
    exigirPost();
    $_SESSION = [];
    session_destroy();
    responder(['ok' => true]);
}

// ---------- Crear cuenta ----------
if ($accion == 'registro') {
    exigirPost();
    $datos = leerDatos();
    $errores = [];

    $nombre = trim($datos['nombre'] ?? '');
    $apellidos = trim($datos['apellidos'] ?? '');
    $email = mb_strtolower(trim($datos['email'] ?? ''));
    $idCategoria = (int) ($datos['id_categoria'] ?? 0);
    $sexo = $datos['sexo'] ?? '';
    $idColegio = (int) ($datos['id_colegio'] ?? 0);
    $password = $datos['password'] ?? '';

    if ($nombre == '' || mb_strlen($nombre) > 60) {
        $errores['nombre'] = 'Escribe tu nombre (máximo 60 caracteres).';
    }
    if ($apellidos == '' || mb_strlen($apellidos) > 100) {
        $errores['apellidos'] = 'Escribe tus apellidos (máximo 100 caracteres).';
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 150) {
        $errores['email'] = 'Escribe un correo electrónico válido.';
    } elseif (valor('SELECT COUNT(*) FROM usuarios WHERE email = ?', [$email]) > 0) {
        $errores['email'] = 'Ya existe una cuenta con este correo.';
    }
    if (valor('SELECT COUNT(*) FROM categorias WHERE id_categoria = ?', [$idCategoria]) == 0) {
        $errores['id_categoria'] = 'Elige tu categoría.';
    }
    if (!isset(listaSexos()[$sexo])) {
        $errores['sexo'] = 'Indica si eres hombre o mujer.';
    }
    if (mb_strlen($password) < 8) {
        $errores['password'] = 'La contraseña necesita al menos 8 caracteres.';
    }
    if (empty($datos['acepto'])) {
        $errores['acepto'] = 'Debes aceptar la política de privacidad.';
    }
    if ($idColegio == 0) {
        $idColegio = null;
    } elseif (valor('SELECT COUNT(*) FROM colegios WHERE id_colegio = ?', [$idColegio]) == 0) {
        $errores['id_colegio'] = 'Elige un colegio de la lista.';
    }

    if (count($errores) > 0) {
        responderError('Revisa los campos marcados.', 422, $errores);
    }

    // Al registrarse tiene Premium de prueba unos días
    $dias = $config['app']['dias_prueba'];
    $hoy = date('Y-m-d');
    $fin = date('Y-m-d', strtotime('+' . $dias . ' days'));

    // Guardamos el usuario y su suscripción de prueba a la vez (transacción)
    $db->beginTransaction();
    consulta('INSERT INTO usuarios (nombre, apellidos, email, password_hash, rol, plan, premium_hasta, sexo, id_categoria, id_colegio)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [$nombre, $apellidos, $email, password_hash($password, PASSWORD_BCRYPT), 'arbitro', 'premium', $fin, $sexo, $idCategoria, $idColegio]);
    $idUsuario = $db->lastInsertId();
    consulta('INSERT INTO suscripciones (id_usuario, plan, estado, fecha_inicio, fecha_fin) VALUES (?, ?, ?, ?, ?)',
        [$idUsuario, 'prueba', 'activa', $hoy, $fin]);
    $db->commit();

    // Y lo dejamos con la sesión iniciada
    session_regenerate_id(true);
    $_SESSION['id_usuario'] = $idUsuario;
    responder(['ok' => true, 'dias_prueba' => $dias]);
}

responderError('Acción desconocida.');
