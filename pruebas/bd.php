<?php
/*
 * Base de datos de las pruebas. Lo usa entorno.mjs desde la línea de comandos:
 *   php bd.php crear              -> crea la base de datos con sql/refyntra_hosting.sql
 *   php bd.php sql "UPDATE ..."   -> ejecuta una consulta
 *   php bd.php borrar             -> borra la base de datos
 */
if (PHP_SAPI != 'cli') {
    exit;
}

$nombre = getenv('BD_NOMBRE');
// Seguro: aquí se borran tablas, así que solo se acepta una base de datos de pruebas
if (!preg_match('/^\w+_pruebas$/', (string) $nombre)) {
    fwrite(STDERR, "El nombre de la base de datos tiene que acabar en _pruebas.\n");
    exit(1);
}

$db = new PDO('mysql:host=' . getenv('BD_HOST') . ';charset=utf8mb4', getenv('BD_USUARIO'), (string) getenv('BD_CLAVE'));
$db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

// Ejecuta un texto con varias sentencias y comprueba que ninguna falla
function ejecutar($db, $sql)
{
    $sentencia = $db->query($sql);
    while ($sentencia->nextRowset()) {
    }
}

if ($argv[1] == 'crear') {
    $db->exec("DROP DATABASE IF EXISTS `$nombre`");
    $db->exec("CREATE DATABASE `$nombre` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $db->exec("USE `$nombre`");
    ejecutar($db, file_get_contents(__DIR__ . '/../sql/refyntra_hosting.sql'));
} elseif ($argv[1] == 'sql') {
    $db->exec("USE `$nombre`");
    $db->exec($argv[2]);
} elseif ($argv[1] == 'borrar') {
    $db->exec("DROP DATABASE IF EXISTS `$nombre`");
}
