# Refyntra

[![Pruebas](https://github.com/Mach1n/refyntra/actions/workflows/pruebas.yml/badge.svg)](https://github.com/Mach1n/refyntra/actions/workflows/pruebas.yml)

Aplicación web para que los árbitros de fútbol lleven en un solo sitio lo que suelen tener repartido entre libretas, hojas de cálculo y PDF: sus partidos, el reglamento y la preparación de las pruebas físicas.

**[Ver la aplicación](https://refyntra.infinityfreeapp.com)** · Proyecto final de Desarrollo de Aplicaciones Web (DAW)

Para probarla sin registrarte: `arbitro@refyntra.test` / `Demo1234!`. Es una cuenta compartida: no se puede borrar ni cambiar su contraseña, pero cualquiera puede ver y tocar sus datos de ejemplo.

![Portada de Refyntra](capturas/portada.webp)

## Qué hace

- **Diario de partidos:** resultado, tarjetas, rol, autoevaluación e incidencias minuto a minuto. Las tarjetas se pueden contar solas a partir de las incidencias.
- **Rellenar con el acta:** se sube el PDF del acta o una captura y se leen la fecha, los equipos, el resultado y las tarjetas con su minuto y su motivo. La lectura se hace en el propio dispositivo, sin enviar el archivo, y se puede corregir todo antes de guardar.
- **Sin cobertura:** los partidos se pueden apuntar sin conexión; se guardan en el móvil y se envían solos cuando vuelve.
- **Análisis de decisiones:** en qué tipo de jugadas y en qué momento del partido se falla más.
- **Estadísticas e informe:** evolución, resumen por competición, aciertos por regla y un informe de la temporada en PDF.
- **Tests de reglamento:** 649 preguntas de las 17 reglas (edición 2026/27), con explicación, la regla y la página del reglamento donde está la respuesta, y un modo para repasar solo los fallos.
- **Seguimiento físico:** marcas y entrenamientos, comparados con los mínimos oficiales o con los que pida cada colegio. También se pueden añadir pruebas propias.
- **Cuentas:** plan gratuito con límites y 30 días de Premium de prueba. El pago no está implementado.

![Panel con el resumen de la temporada](capturas/panel.webp)

![Análisis de las decisiones en Estadísticas](capturas/estadisticas.webp)

| Panel en el móvil | Test de reglamento | Comparativa con los mínimos |
|---|---|---|
| ![Panel en el móvil](capturas/movil-panel.webp) | ![Pregunta corregida con su explicación](capturas/movil-test.webp) | ![Marcas frente al mínimo](capturas/movil-comparativa.webp) |

Las capturas usan los datos de ejemplo.

## Cómo está hecho

| Parte | Tecnología |
|---|---|
| Interfaz | HTML, CSS y JavaScript sin framework, en una sola página; Chart.js para las gráficas, y PDF.js y Tesseract.js para leer el acta |
| API | PHP 8 con PDO; contesta siempre en JSON |
| Base de datos | MySQL / MariaDB, 19 tablas |
| Pruebas | `node:test`, ejecutadas en GitHub Actions |

Algunas decisiones:

- **Sin framework:** el objetivo era entender y programar cada pieza (rutas, llamadas a la API, validación).
- **El servidor no se fía del navegador:** vuelve a validar los datos y corrige los tests con la base de datos antes de guardar la nota.
- **Cada consulta comprueba de quién es el dato:** cambiar el `id` de la URL no da acceso a los partidos de otra persona.
- **Seguridad básica:** consultas preparadas, contraseñas con bcrypt, cookie de sesión `Secure`, `HttpOnly` y `SameSite=Strict`, y una cabecera propia contra CSRF.

- **Bloqueo por intentos:** 5 contraseñas falladas en la misma cuenta y desde la misma IP bloquean el acceso 15 minutos. Se mira también la IP para que nadie pueda dejar fuera a otra persona.
- **Recuperar la contraseña:** el enlace dura una hora y sirve una sola vez. En la base de datos solo se guarda su resumen (SHA-256), y al usarlo se cierran las sesiones abiertas.

- **Partidos sin conexión sin duplicados:** cada partido lleva una clave al azar. Si se corta la conexión después de guardarlo pero antes de recibir la respuesta, el segundo envío no crea otro.

## Probarlo en local (XAMPP)

1. Copia esta carpeta a `C:\xampp\htdocs\refyntra`.
2. Arranca **Apache** y **MySQL** desde el panel de XAMPP.
3. En phpMyAdmin, importa `sql/refyntra.sql` (crea la base de datos `refyntra` con datos de ejemplo).
4. Si tu MySQL no usa el usuario `root` sin contraseña, cámbialo en `config/config.php`.
5. Abre http://localhost/refyntra/ (la cuenta de ejemplo también funciona aquí)


### Correos y contraseñas del servidor

Para que se envíen los correos de recuperación, copia `config/local.ejemplo.php` como `config/local.php` y pon los datos de una cuenta SMTP. Ese archivo no se sube a GitHub. Sin él, todo lo demás funciona igual.

Si ya tenías la base de datos creada, importa los archivos `sql/actualizacion_*.sql`, en este orden: `seguridad`, `mejoras` y `preguntas`. Añaden lo nuevo sin borrar nada.

## Pruebas automáticas

61 pruebas hacen peticiones HTTP reales a la API y comprueban, entre otras cosas, los permisos entre usuarios, el bloqueo por intentos, la recuperación de la contraseña, la validación, los límites del plan gratuito y la corrección de los tests. Se ejecutan en GitHub con cada cambio.

```
node --test pruebas/api.test.mjs
```

Hace falta Node.js 24 o posterior. En Windows con XAMPP arrancan su propio MySQL temporal, así que no tocan tus datos. En otro sistema, indica un servidor de pruebas con `BD_HOST`, `BD_USUARIO` y `BD_CLAVE`.

## Estructura

| Carpeta | Contenido |
|---|---|
| raíz | `index.html`, el único HTML de la aplicación |
| `js/` | Funciones comunes: rutas, llamadas a la API, validación, gráficas... |
| `js/paginas/` | Una función por pantalla |
| `api/` | API en PHP: lee y guarda en la base de datos |
| `config/` | Datos de conexión y límites de los planes |
| `css/`, `images/` | Estilos e imágenes |
| `sql/` | Script de la base de datos (`refyntra_hosting.sql` es la versión para un hosting, sin `CREATE DATABASE`) |
| `pruebas/` | Pruebas automáticas de la API |

Las reglas para cambiar el código están en [AGENTS.md](AGENTS.md).

## Próximos pasos

- Apuntar también las incidencias sin conexión.
- Comparar las decisiones entre temporadas.

---

Foto de fondo: «Referee showing red card», de BOOM Photography en [Pexels](https://www.pexels.com/photo/referee-showing-red-card-12585892/) (licencia libre).
