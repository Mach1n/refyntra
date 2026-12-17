<?php
/**
 * Configuración local (XAMPP por defecto: usuario root sin contraseña).
 * 
 */
return [
    'db' => [
        'host'    => 'localhost',
        'name'    => 'refyntra',
        'user'    => 'root',
        'pass'    => '',
        'charset' => 'utf8mb4',
    ],
    'app' => [
        'nombre'          => 'Refyntra',
        'limite_partidos' => 20,
        'limite_tests'    => 10,
        'dias_prueba'     => 30,
        'sesion_minutos'  => 30,
    ],
];
