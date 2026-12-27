<?php
/**
 * Ejemplo. Copia este archivo como "local.php" en esta misma carpeta y pon tus datos.
 * local.php no se sube a GitHub. Solo hace falta escribir lo que cambie respecto a config.php.
 */
return [
    // Base de datos del hosting (en XAMPP, borra este bloque)
    'db' => [
        'host' => 'sqlXXX.infinityfree.com',
        'name' => 'if0_XXXXXXXX_refyntra',
        'user' => 'if0_XXXXXXXX',
        'pass' => '',
    ],
    'app' => [
        'url' => 'https://refyntra.infinityfreeapp.com/',
    ],
    // Con Gmail hace falta una "contraseña de aplicación" (no vale la normal de la cuenta)
    'correo' => [
        'servidor' => 'smtp.gmail.com',
        'usuario'  => 'tucorreo@gmail.com',
        'clave'    => '',
        'remite'   => 'tucorreo@gmail.com',
    ],
];
