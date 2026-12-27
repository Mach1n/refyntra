<?php
/*
 * API de la sesión:
 *   GET  sesion.php?accion=yo        -> datos del usuario conectado (o null)
 *   POST sesion.php?accion=login     -> iniciar sesión {email, password}
 *   POST sesion.php?accion=logout    -> cerrar sesión
 *   POST sesion.php?accion=registro  -> crear cuenta {nombre, apellidos, email, ...}
 *   POST sesion.php?accion=pedir_clave  -> manda un correo con un enlace para cambiarla {email}
 *   POST sesion.php?accion=nueva_clave  -> cambia la contraseña con ese enlace {token, password}
 */
require 'conexion.php';
require 'correo.php';

// ---------- Límite de intentos ----------

// Apunta un intento y dice si se ha pasado del límite: 'cuenta', 'ip' o '' si puede seguir.
// Se apunta antes de contar para que no sirva de nada mandar muchos a la vez.
function apuntarIntento($tipo, $email, $minutos, $maximoCuenta, $maximoIp)
{
    global $db;
    $cuenta = hash('sha256', $email);
    $ip = $_SERVER['REMOTE_ADDR'];
    $desde = date('Y-m-d H:i:s', time() - $minutos * 60);

    consulta('DELETE FROM intentos WHERE fecha < ?', [date('Y-m-d H:i:s', strtotime('-2 days'))]);
    consulta('INSERT INTO intentos (tipo, cuenta_hash, ip, fecha) VALUES (?, ?, ?, ?)', [$tipo, $cuenta, $ip, date('Y-m-d H:i:s')]);
    $id = $db->lastInsertId();

    // Las contraseñas falladas se cuentan por cuenta e IP: si solo se mirase la cuenta, cualquiera
    // podría dejar fuera a otra persona. Los correos se cuentan por cuenta, vengan de donde vengan.
    $sql = 'SELECT COUNT(*) FROM intentos WHERE tipo = ? AND cuenta_hash = ? AND fecha > ? AND id_intento <= ?';
    $valores = [$tipo, $cuenta, $desde, $id];
    if ($tipo == 'acceso') {
        $sql .= ' AND ip = ?';
        $valores[] = $ip;
    }
    $limite = '';
    if (valor($sql, $valores) > $maximoCuenta) {
        $limite = 'cuenta';
    } elseif (valor('SELECT COUNT(*) FROM intentos WHERE tipo = ? AND ip = ? AND fecha > ? AND id_intento <= ?',
        [$tipo, $ip, $desde, $id]) > $maximoIp) {
        $limite = 'ip';
    }
    if ($limite != '') {
        // Los intentos bloqueados no cuentan: el bloqueo se acaba aunque se siga probando
        consulta('DELETE FROM intentos WHERE id_intento = ?', [$id]);
    }
    return $limite;
}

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
        'ejemplo'       => esCuentaEjemplo($usuario),
    ]]);
}

// ---------- Iniciar sesión ----------
if ($accion == 'login') {
    exigirPost();
    $datos = leerDatos();
    $email = mb_strtolower(trim($datos['email'] ?? ''));
    $password = $datos['password'] ?? '';

    $seguridad = $config['seguridad'];
    if (apuntarIntento('acceso', $email, $seguridad['fallos_minutos'], $seguridad['fallos_cuenta'], $seguridad['fallos_ip']) != '') {
        responderError('Demasiados intentos. Espera ' . $seguridad['fallos_minutos'] . ' minutos o recupera tu contraseña.', 429);
    }

    $usuario = fila('SELECT * FROM usuarios WHERE email = ? AND activo = 1', [$email]);
    if ($usuario === null || !password_verify($password, $usuario['password_hash'])) {
        usleep(400000);   // pequeña espera para frenar a quien prueba contraseñas
        responderError('El correo o la contraseña no son correctos.', 401);
    }

    // Ha entrado: sus fallos anteriores desde esta IP ya no cuentan
    consulta("DELETE FROM intentos WHERE tipo = 'acceso' AND cuenta_hash = ? AND ip = ?", [hash('sha256', $email), $_SERVER['REMOTE_ADDR']]);
    iniciarSesion($usuario['id_usuario'], $usuario['password_hash']);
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
    $hash = password_hash($password, PASSWORD_BCRYPT);
    $db->beginTransaction();
    consulta('INSERT INTO usuarios (nombre, apellidos, email, password_hash, rol, plan, premium_hasta, sexo, id_categoria, id_colegio)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [$nombre, $apellidos, $email, $hash, 'arbitro', 'premium', $fin, $sexo, $idCategoria, $idColegio]);
    $idUsuario = $db->lastInsertId();
    consulta('INSERT INTO suscripciones (id_usuario, plan, estado, fecha_inicio, fecha_fin) VALUES (?, ?, ?, ?, ?)',
        [$idUsuario, 'prueba', 'activa', $hoy, $fin]);
    $db->commit();

    // Y lo dejamos con la sesión iniciada
    iniciarSesion($idUsuario, $hash);
    responder(['ok' => true, 'dias_prueba' => $dias]);
}

// ---------- He olvidado la contraseña: mandar el enlace ----------
if ($accion == 'pedir_clave') {
    exigirPost();
    if ($config['correo']['servidor'] == '') {
        responderError('Ahora mismo no se pueden enviar correos. Inténtalo más adelante.', 503);
    }
    $datos = leerDatos();
    $email = mb_strtolower(trim($datos['email'] ?? ''));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        responderError('Escribe un correo electrónico válido.', 422);
    }

    $seguridad = $config['seguridad'];
    $limite = apuntarIntento('correo', $email, 60, $seguridad['correos_cuenta'], $seguridad['correos_ip']);
    if ($limite == 'ip') {
        responderError('Has pedido demasiados correos. Espera una hora.', 429);
    }

    $usuario = fila('SELECT id_usuario, email FROM usuarios WHERE email = ? AND activo = 1', [$email]);
    if ($usuario !== null && $limite == '' && !esCuentaEjemplo($usuario)) {
        // El enlace lleva un código al azar. En la base de datos solo se guarda su resumen
        $token = bin2hex(random_bytes(32));
        $minutos = $seguridad['enlace_minutos'];
        consulta('DELETE FROM recuperaciones WHERE id_usuario = ? OR caduca < ?', [$usuario['id_usuario'], date('Y-m-d H:i:s')]);
        consulta('INSERT INTO recuperaciones (id_usuario, token_hash, caduca) VALUES (?, ?, ?)',
            [$usuario['id_usuario'], hash('sha256', $token), date('Y-m-d H:i:s', time() + $minutos * 60)]);

        // El código va detrás de la #, así no queda en los registros del servidor
        $texto = "Hola:\n\nHemos recibido una petición para cambiar la contraseña de tu cuenta de Refyntra.\n"
            . "Abre este enlace para elegir una nueva:\n\n"
            . $config['app']['url'] . '#nueva_clave?token=' . $token . "\n\n"
            . "El enlace dura $minutos minutos y solo se puede usar una vez.\n"
            . "Si no lo has pedido tú, no hagas nada: tu contraseña no cambia.\n";
        try {
            enviarCorreo($config['correo'], $usuario['email'], 'Cambia tu contraseña de Refyntra', $texto);
        } catch (Exception $e) {
            // No se le dice al visitante, porque así sabría que la cuenta existe. Queda en el registro de errores
            error_log('Refyntra, correo de recuperación: ' . $e->getMessage());
        }
    }
    // La misma respuesta exista o no la cuenta
    responder(['ok' => true, 'minutos' => $seguridad['enlace_minutos']]);
}

// ---------- He olvidado la contraseña: poner la nueva ----------
if ($accion == 'nueva_clave') {
    exigirPost();
    $datos = leerDatos();
    $password = $datos['password'] ?? '';
    $token = $datos['token'] ?? '';
    if (!is_string($password) || mb_strlen($password) < 8) {
        responderError('Revisa los campos marcados.', 422, ['password' => 'La contraseña necesita al menos 8 caracteres.']);
    }
    if (!is_string($token)) {
        $token = '';
    }

    $tokenHash = hash('sha256', $token);
    $usuario = fila('SELECT u.id_usuario, u.email FROM recuperaciones r JOIN usuarios u ON u.id_usuario = r.id_usuario
                     WHERE r.token_hash = ? AND r.caduca > ? AND u.activo = 1', [$tokenHash, date('Y-m-d H:i:s')]);
    // Solo sigue quien consigue borrar el enlace: así no se puede usar dos veces ni a la vez
    if ($usuario === null || consulta('DELETE FROM recuperaciones WHERE token_hash = ?', [$tokenHash])->rowCount() == 0) {
        responderError('Este enlace ya no vale: ha caducado o ya se ha usado. Pide otro.', 410);
    }
    consulta('UPDATE usuarios SET password_hash = ? WHERE id_usuario = ?', [password_hash($password, PASSWORD_BCRYPT), $usuario['id_usuario']]);
    // Se le quita el bloqueo por intentos, si lo tenía
    consulta("DELETE FROM intentos WHERE tipo = 'acceso' AND cuenta_hash = ?", [hash('sha256', mb_strtolower($usuario['email']))]);
    responder(['ok' => true]);
}

responderError('Acción desconocida.');
