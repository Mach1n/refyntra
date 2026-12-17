# Refyntra

Aplicación web para árbitros de fútbol: diario de partidos e incidencias, estadísticas, test de reglamento y preparación física. Proyecto FCT (DAW).

**Tecnologías:** HTML, CSS y JavaScript · API en PHP 8 (PDO) · MySQL / MariaDB · Chart.js.

## Instalación (XAMPP)

1. Copia esta carpeta a `C:\xampp\htdocs\refyntra`.
2. Arranca **Apache** y **MySQL** desde el panel de XAMPP.
3. En phpMyAdmin, importa `sql/refyntra.sql` (crea la base de datos `refyntra` con datos de ejemplo).
4. Si tu MySQL no usa el usuario `root` sin contraseña, cámbialo en `config/config.php`.
5. Abre http://localhost/refyntra/

## Cuenta de demostración

- Email: `arbitro@refyntra.test`
- Contraseña: `Demo1234!`

Tiene Premium y partidos, tests y marcas de ejemplo.

## Estructura

| Carpeta | Contenido |
|---|---|
| raíz | `index.html`, el único HTML de la aplicación |
| `js/` | Funciones comunes: rutas, llamadas a la API, validación, gráficas... |
| `js/paginas/` | Una función por pantalla |
| `api/` | API en PHP: lee y guarda en la base de datos y contesta en JSON |
| `config/` | Datos de conexión a la base de datos |
| `css/`, `images/` | Estilos e imágenes |
| `sql/` | Script de la base de datos (`refyntra_hosting.sql` es la versión para un hosting, sin `CREATE DATABASE`) |

Foto de fondo: «Referee showing red card», de BOOM Photography en [Pexels](https://www.pexels.com/photo/referee-showing-red-card-12585892/) (licencia libre).
