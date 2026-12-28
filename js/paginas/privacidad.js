/*
 * Pantalla: política de privacidad (#privacidad). Solo texto.
 */
function paginaPrivacidad() {
    dibujarPublica({ sobrePortada: false, entrar: true, registro: true, ancha: false });

    ponerContenido('Política de privacidad', `
        <article class="legal tarjeta">
            <h1>Política de privacidad</h1>
            <p class="apagado pequeno">Texto base del proyecto académico: revísalo antes de una puesta en producción real.</p>
            <h2>Qué datos guardamos</h2>
            <p>Nombre, apellidos, correo electrónico, categoría arbitral, sexo (para aplicar los mínimos físicos) y la contraseña (almacenada cifrada, nunca en texto). También los datos que tú introduces: partidos, incidencias, tests, marcas físicas y entrenamientos.</p>
            <h2>Para qué los usamos</h2>
            <p>Únicamente para ofrecerte las funciones de Refyntra: tu diario, tus estadísticas, tu formación y tu seguimiento físico. No vendemos ni cedemos tus datos.</p>
            <h2>Base legal y conservación</h2>
            <p>El tratamiento se basa en tu consentimiento al registrarte. Conservamos los datos mientras mantengas la cuenta.</p>
            <p>Para frenar a quien prueba contraseñas guardamos temporalmente la dirección IP y un resumen (hash) del correo de cada acceso fallido y de cada petición para recuperar la contraseña. Los de más de dos días se borran con el siguiente intento. Si pides recuperarla, usamos tu correo para enviarte el enlace.</p>
            <p>En tu navegador se guardan tu tema (claro u oscuro), tu nombre y tu plan, y los partidos que apuntes sin conexión hasta que se envían. Al cerrar sesión se borran tu nombre y tu plan; los partidos sin enviar se quedan en el dispositivo hasta que vuelvas a entrar o los descartes.</p>
            <p>Si rellenas un partido con el acta (una captura o el PDF), se lee en tu propio dispositivo: no se envía a nuestro servidor ni a ningún otro, y no se guarda. Solo se guardan los datos del partido que ves en el formulario. No recogemos los nombres de los jugadores; si el motivo de una tarjeta menciona a alguien, puedes borrarlo antes de guardar. Los programas que leen el texto se descargan de jsDelivr, un servicio público de librerías.</p>
            <h2>Tus derechos</h2>
            <p>Puedes acceder, rectificar y suprimir tus datos. Desde <strong>Perfil</strong> puedes cambiar tus datos y eliminar tu cuenta: se borran también todos tus partidos, tests, marcas y entrenamientos.</p>
            <h2>Cookies</h2>
            <p>Refyntra solo usa una cookie técnica de sesión, necesaria para mantenerte conectado. No usa cookies de publicidad ni de seguimiento.</p>
        </article>`);
}
