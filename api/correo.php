<?php
/*
 * Envío de correos por SMTP, sin librerías. Lo usa sesion.php para recuperar la contraseña.
 *
 * No se usa mail() de PHP porque en XAMPP y en muchos hostings gratuitos no funciona.
 */

// Manda una orden al servidor de correo y comprueba que contesta con el código esperado
function ordenSmtp($conexion, $orden, $codigo)
{
    if ($orden !== null) {
        @fwrite($conexion, $orden . "\r\n");
    }
    // La respuesta puede tener varias líneas: "250-..." significa que sigue y "250 ..." que es la última
    do {
        $linea = @fgets($conexion, 1000);
        if ($linea === false) {
            throw new Exception('El servidor de correo no contesta.');
        }
    } while (substr($linea, 3, 1) == '-');

    if ((int) $linea != $codigo) {
        throw new Exception('El servidor de correo ha contestado: ' . trim($linea));
    }
}

// Abre la conexión con el servidor de correo y la cifra
function conectarSmtp($correo)
{
    $conexion = @stream_socket_client('tcp://' . $correo['servidor'] . ':' . $correo['puerto'], $numero, $error, 10);
    if ($conexion === false) {
        throw new Exception('No se puede conectar con el servidor de correo: ' . $error);
    }
    stream_set_timeout($conexion, 10);
    ordenSmtp($conexion, null, 220);
    ordenSmtp($conexion, 'EHLO refyntra', 250);

    if ($correo['cifrado']) {
        ordenSmtp($conexion, 'STARTTLS', 220);
        // Comprueba también que el certificado es el del servidor (peer_name)
        stream_context_set_option($conexion, 'ssl', 'peer_name', $correo['servidor']);
        if (@stream_socket_enable_crypto($conexion, true, STREAM_CRYPTO_METHOD_TLS_CLIENT) !== true) {
            throw new Exception('No se ha podido cifrar la conexión con el servidor de correo.');
        }
        ordenSmtp($conexion, 'EHLO refyntra', 250);
    }
    return $conexion;
}

// Envía un correo de texto. Si algo falla lanza una excepción
function enviarCorreo($correo, $para, $asunto, $texto)
{
    $conexion = conectarSmtp($correo);
    ordenSmtp($conexion, 'AUTH LOGIN', 334);
    ordenSmtp($conexion, base64_encode($correo['usuario']), 334);
    ordenSmtp($conexion, base64_encode($correo['clave']), 235);
    ordenSmtp($conexion, 'MAIL FROM:<' . $correo['remite'] . '>', 250);
    ordenSmtp($conexion, 'RCPT TO:<' . $para . '>', 250);
    ordenSmtp($conexion, 'DATA', 354);

    // El asunto y el texto van en base64 para que lleguen bien las tildes
    $dominio = substr(strrchr($correo['remite'], '@'), 1);
    $mensaje = 'Date: ' . date('r') . "\r\n"
        . 'Message-ID: <' . bin2hex(random_bytes(16)) . '@' . $dominio . ">\r\n"
        . 'From: Refyntra <' . $correo['remite'] . ">\r\n"
        . 'To: <' . $para . ">\r\n"
        . 'Subject: =?UTF-8?B?' . base64_encode($asunto) . "?=\r\n"
        . "MIME-Version: 1.0\r\n"
        . "Content-Type: text/plain; charset=UTF-8\r\n"
        . "Content-Transfer-Encoding: base64\r\n\r\n"
        . chunk_split(base64_encode($texto)) . '.';
    ordenSmtp($conexion, $mensaje, 250);
    @fwrite($conexion, "QUIT\r\n");
    fclose($conexion);
}
