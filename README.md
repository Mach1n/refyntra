# Refyntra

[![Pruebas](https://github.com/Mach1n/refyntra/actions/workflows/pruebas.yml/badge.svg)](https://github.com/Mach1n/refyntra/actions/workflows/pruebas.yml)

Aplicación web para que los árbitros de fútbol lleven en un solo sitio sus partidos, el reglamento y la preparación de las pruebas físicas.

**[Ver la aplicación](https://refyntra.infinityfreeapp.com)** · Empezó como proyecto final de Desarrollo de Aplicaciones Web (DAW)

Para probarla sin registrarte: `arbitro@refyntra.test` / `Demo1234!` (cuenta compartida, con datos de ejemplo).

![Portada de Refyntra](capturas/portada.webp)

## Qué hace

- **Diario de partidos:** resultado, tarjetas, autoevaluación e incidencias minuto a minuto. Sin conexión, los partidos se guardan en el móvil y se envían solos después, sin duplicarse.
- **Rellenar con el acta:** lee el PDF o una captura y saca la fecha, los equipos, el resultado y las tarjetas. Lo hace en el propio dispositivo, sin enviar el archivo, y se puede corregir todo antes de guardar.
- **Análisis de decisiones:** en qué jugadas y en qué momento del partido se falla más, con un informe de la temporada en PDF.
- **Tests de reglamento:** 649 preguntas (edición 2026/27) con su explicación y la página del reglamento donde está la respuesta.
- **Seguimiento físico:** marcas y entrenamientos, comparados con los mínimos oficiales o con los que pida cada colegio.

Tiene un plan gratuito con límites y 30 días de Premium de prueba. El pago no está implementado.

![Panel con el resumen de la temporada](capturas/panel.webp)

![Análisis de las decisiones en Estadísticas](capturas/estadisticas.webp)

| Panel en el móvil | Test de reglamento | Comparativa con los mínimos |
|---|---|---|
| ![Panel en el móvil](capturas/movil-panel.webp) | ![Pregunta corregida con su explicación](capturas/movil-test.webp) | ![Marcas frente al mínimo](capturas/movil-comparativa.webp) |

## Cómo está hecho

| Parte | Tecnología |
|---|---|
| Interfaz | HTML, CSS y JavaScript sin framework, en una sola página; Chart.js para las gráficas, y PDF.js y Tesseract.js para leer el acta |
| API | PHP 8 con PDO; contesta siempre en JSON |
| Base de datos | MySQL / MariaDB |
| Pruebas | 61 pruebas que hacen peticiones reales a la API, en GitHub Actions con cada cambio |

No usa ningún framework a propósito: el objetivo era entender y programar cada pieza.

Cada consulta comprueba de quién es el dato, así que cambiar el `id` de la URL no da acceso a los partidos de otra persona. El bloqueo por contraseñas falladas mira también la IP, para que nadie pueda dejar fuera a otra persona.

## Probarlo en local

Con [XAMPP](https://www.apachefriends.org/es/):

1. Copia esta carpeta en `C:\xampp\htdocs\refyntra` y arranca Apache y MySQL.
2. En phpMyAdmin, importa `sql/refyntra.sql`.
3. Abre http://localhost/refyntra/ y entra con la cuenta de ejemplo.

El correo, las actualizaciones y las pruebas se explican en [INSTALAR.md](INSTALAR.md), y las normas del código, en [AGENTS.md](AGENTS.md).

## Próximos pasos

- Apuntar también las incidencias sin conexión.
- Comparar las decisiones entre temporadas.

---

Foto de fondo: «Referee showing red card», de BOOM Photography en [Pexels](https://www.pexels.com/photo/referee-showing-red-card-12585892/) (licencia libre).
