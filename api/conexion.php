<?php
/*
 * Archivo común de la API. Todos los archivos de la carpeta api/ empiezan con:
 *     require 'conexion.php';
 *
 * Hace tres cosas:
 *   1. Conecta con la base de datos.
 *   2. Arranca la sesión (para saber qué usuario ha iniciado sesión).
 *   3. Tiene funciones pequeñas que usan todos los archivos de la API.
 *
 * La API siempre contesta en JSON. Ejemplo: {"ok": true, "partidos": [...]}
 */

date_default_timezone_set('Europe/Madrid');
header('Content-Type: application/json; charset=utf-8');

$config = require __DIR__ . '/../config/config.php';


// ---------- Funciones para contestar ----------

// Contesta con los datos en JSON y termina
function responder($datos)
{
    echo json_encode($datos);
    exit;
}

// Contesta con un error. $errores es una lista campo => mensaje para los formularios
function responderError($mensaje, $codigo = 400, $errores = [])
{
    http_response_code($codigo);
    responder(['ok' => false, 'mensaje' => $mensaje, 'errores' => $errores]);
}


// ---------- 1. Base de datos ----------
try {
    $db = new PDO(
        'mysql:host=' . $config['db']['host'] . ';dbname=' . $config['db']['name'] . ';charset=' . $config['db']['charset'],
        $config['db']['user'],
        $config['db']['pass']
    );
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);         // si falla una consulta, avisa
    $db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);    // filas como array con nombres
} catch (PDOException $e) {
    responderError('No se puede conectar con la base de datos.', 500);
}

// Ejecuta una consulta con "?" y sus valores (consulta preparada: evita la inyección SQL)
function consulta($sql, $valores = [])
{
    global $db;
    $sentencia = $db->prepare($sql);
    $sentencia->execute($valores);
    return $sentencia;
}

// Devuelve todas las filas de una consulta
function filas($sql, $valores = [])
{
    return consulta($sql, $valores)->fetchAll();
}

// Devuelve una sola fila (o null si no hay)
function fila($sql, $valores = [])
{
    $resultado = consulta($sql, $valores)->fetch();
    if ($resultado === false) {
        return null;
    }
    return $resultado;
}

// Devuelve un solo valor, por ejemplo un COUNT(*)
function valor($sql, $valores = [])
{
    return consulta($sql, $valores)->fetchColumn();
}


// ---------- 2. Sesión ----------
// La cookie de sesión solo viaja por HTTPS, menos en el propio ordenador (XAMPP), que no lo tiene.
// Es la misma regla que en .htaccess, que fuerza HTTPS en todo lo que no sea localhost.
$servidor = preg_replace('/:\d+$/', '', strtolower($_SERVER['HTTP_HOST'] ?? ''));
$enLocal = in_array($servidor, ['localhost', '127.0.0.1']);

session_set_cookie_params([
    'lifetime' => 0,          // la cookie dura hasta cerrar el navegador
    'path'     => '/',
    'secure'   => !$enLocal,
    'httponly' => true,       // JavaScript no puede leer la cookie de sesión
    'samesite' => 'Strict',   // otras webs no pueden usar nuestra sesión
]);
session_start();

// Cierre de sesión por inactividad
$limiteSegundos = $config['app']['sesion_minutos'] * 60;
if (isset($_SESSION['ultima_actividad']) && time() - $_SESSION['ultima_actividad'] > $limiteSegundos) {
    $_SESSION = [];
}
$_SESSION['ultima_actividad'] = time();

// Qué quiere hacer el JavaScript: api/partidos.php?accion=listar
$accion = $_GET['accion'] ?? '';


// ---------- 3. Funciones comunes ----------

// Lee los datos que manda el JavaScript (vienen en JSON)
function leerDatos()
{
    $datos = json_decode(file_get_contents('php://input'), true);
    if (!is_array($datos)) {
        $datos = [];
    }
    return $datos;
}

// Las acciones que guardan o borran tienen que llegar por POST y con la cabecera X-Refyntra.
// Otra web no puede mandar esa cabecera a nuestro servidor, así que esto evita ataques CSRF.
function exigirPost()
{
    if ($_SERVER['REQUEST_METHOD'] != 'POST' || ($_SERVER['HTTP_X_REFYNTRA'] ?? '') != '1') {
        responderError('Petición no válida.', 400);
    }
}

// Usuario que ha iniciado sesión (o null)
function usuarioActual()
{
    if (empty($_SESSION['id_usuario'])) {
        return null;
    }
    $usuario = fila('SELECT * FROM usuarios WHERE id_usuario = ? AND activo = 1', [$_SESSION['id_usuario']]);
    // Si la contraseña ha cambiado desde que se inició esta sesión, la sesión ya no vale.
    // Así, al recuperar una cuenta se echa a quien estuviera dentro.
    if ($usuario === null || ($_SESSION['huella'] ?? '') !== huellaClave($usuario['password_hash'])) {
        return null;
    }
    return $usuario;
}

// Resumen de la contraseña guardada: cambia cada vez que se cambia la contraseña
function huellaClave($passwordHash)
{
    return hash('sha256', $passwordHash);
}

// Deja la sesión iniciada con este usuario
function iniciarSesion($idUsuario, $passwordHash)
{
    session_regenerate_id(true);   // nuevo id de sesión al entrar (más seguro)
    $_SESSION['id_usuario'] = $idUsuario;
    $_SESSION['huella'] = huellaClave($passwordHash);
}

// Para las acciones privadas: si no hay sesión, contesta con error y el JavaScript manda al login
function exigirSesion()
{
    $usuario = usuarioActual();
    if ($usuario === null) {
        http_response_code(401);
        responder(['ok' => false, 'sinSesion' => true, 'mensaje' => 'Tienes que iniciar sesión.']);
    }
    return $usuario;
}

// Premium si el plan es premium y no ha caducado
function esPremium($usuario)
{
    if ($usuario['plan'] != 'premium') {
        return false;
    }
    if ($usuario['premium_hasta'] === null) {
        return true;
    }
    return $usuario['premium_hasta'] >= date('Y-m-d');
}

// La cuenta de ejemplo la puede usar cualquiera, así que está protegida (ver config.php)
function esCuentaEjemplo($usuario)
{
    global $config;
    return $usuario['email'] === $config['app']['cuenta_ejemplo'];
}

// Comprueba que una fecha tiene el formato 2026-10-05 y existe
function fechaValida($fecha)
{
    $partes = explode('-', $fecha);
    if (count($partes) != 3) {
        return false;
    }
    return checkdate((int) $partes[1], (int) $partes[2], (int) $partes[0]);
}

// Temporada actual, por ejemplo "2026/27" (empieza el 1 de julio)
function temporadaActual()
{
    $anio = (int) date('Y');
    if ((int) date('n') < 7) {
        $anio = $anio - 1;
    }
    return $anio . '/' . substr($anio + 1, 2);
}

// Lunes de esta semana a las 00:00 (para el límite semanal de tests)
function inicioSemana()
{
    return date('Y-m-d 00:00:00', strtotime('monday this week'));
}


// ---------- Listas fijas (se usan para validar y para los formularios) ----------

function listaCompeticiones()
{
    return ['Liga', 'Copa', 'Play-off', 'Torneo', 'Amistoso'];
}

function listaRoles()
{
    return ['principal' => 'Árbitro principal', 'asistente1' => 'Asistente 1',
            'asistente2' => 'Asistente 2', 'cuarto' => 'Cuarto árbitro'];
}

function listaTiposEntrenamiento()
{
    return ['Carrera continua', 'Series', 'Fuerza', 'Movilidad', 'Otro'];
}

function listaSexos()
{
    return ['H' => 'Hombre', 'M' => 'Mujer'];
}
