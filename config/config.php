<?php
/**
 * Configuración local (XAMPP por defecto: usuario root sin contraseña).
 *
 * Las contraseñas de verdad (base de datos del hosting, correo) NO se escriben aquí, porque
 * este archivo está en GitHub. Van en config/local.php, que no se sube: ver local.ejemplo.php
 */
$config = [
    'db' => [
        'host'    => 'localhost',
        'name'    => 'refyntra',
        'user'    => 'root',
        'pass'    => '',
        'charset' => 'utf8mb4',
    ],
    'app' => [
        'nombre'          => 'Refyntra',
        // Dirección de la web, para los enlaces de los correos. No se saca de la petición
        // porque quien la hace podría cambiarla y mandar el enlace a otra web.
        'url'             => 'http://localhost/refyntra/',
        // Cuenta de ejemplo: su contraseña es pública (está en el README), así que no se deja
        // cambiar ni borrar. Vacío = ninguna cuenta protegida.
        'cuenta_ejemplo'  => 'arbitro@refyntra.test',
        'limite_partidos' => 20,
        'limite_tests'    => 10,
        'dias_prueba'     => 30,
        'sesion_minutos'  => 30,
    ],
    'seguridad' => [
        'fallos_cuenta'     => 5,    // contraseñas mal en la misma cuenta y desde la misma IP...
        'fallos_ip'         => 30,   // ...o en total desde la misma IP...
        'fallos_minutos'    => 15,   // ...durante estos minutos
        'correos_cuenta'    => 3,    // correos de recuperación por hora a la misma dirección
        'correos_ip'        => 10,   // y pedidos desde la misma IP
        'enlace_minutos'    => 60,   // lo que dura el enlace para cambiar la contraseña
    ],
    'correo' => [
        'servidor' => '',            // vacío = no se envían correos
        'puerto'   => 587,
        'cifrado'  => true,          // STARTTLS. Solo se quita en las pruebas automáticas
        'usuario'  => '',
        'clave'    => '',
        'remite'   => '',            // dirección que aparece como remitente
    ],
];

// Lo que haya en local.php sustituye a lo de arriba
if (is_file(__DIR__ . '/local.php')) {
    $config = array_replace_recursive($config, require __DIR__ . '/local.php');
}
return $config;
