# AGENTS.md

Guía para agentes de programación (y para cualquiera que toque el código). El README explica qué es Refyntra e INSTALAR.md, cómo instalarla; aquí están las reglas para cambiarla sin romper nada.

## El proyecto en dos líneas

Aplicación web para árbitros de fútbol: una sola página en JavaScript sin framework (`index.html` + `js/`), una API en PHP 8 con PDO (`api/`) y MySQL / MariaDB (`sql/`). No hay npm, Composer ni compilación: lo que está en el repositorio es lo que se publica.

## Antes de dar algo por terminado

```
node --test pruebas/api.test.mjs
```

- Necesita Node.js 24 o posterior. En Windows con XAMPP arranca su propio MySQL temporal; en otro sistema hay que indicar un servidor de pruebas con `BD_HOST`, `BD_USUARIO` y `BD_CLAVE`.
- Sintaxis: `php -l archivo.php` y `node --check archivo.js`. GitHub Actions repite todo esto en cada subida.
- Si cambias la API, añade o ajusta su prueba en el mismo cambio. No borres ni relajes una prueba para que pase.
- Si cambias una pantalla, ábrela y mírala: ancho de móvil (390 px) y escritorio, tema claro y oscuro, y la consola sin errores nuevos.
- Di qué has comprobado y qué no.

**No uses la base de datos `refyntra` del MySQL de XAMPP para pruebas**: tiene datos reales. Para probar a mano, usa el entorno de `pruebas/entorno.mjs` u otra base de datos aparte.

## Estilo

- Todo en español: nombres, comentarios, textos y mensajes de commit.
- Código sencillo, que pueda leer alguien que está empezando. Comentarios cortos que expliquen el porqué.
- No añadas librerías, frameworks ni pasos de compilación sin preguntar.
- JavaScript de `js/` y `sw.js`: `var` y `function`, sin módulos, `const`, `let` ni funciones flecha. Las comillas invertidas sí se usan para el HTML. Los archivos de `pruebas/` son módulos modernos y no siguen esta regla.
- CSS: un solo archivo, primero el móvil. Usa las variables de `:root` (`--coral`, `--superficie`, `--linea`...) en vez de colores sueltos, y revisa también el bloque del tema oscuro.
- Accesibilidad: cada campo con su `label`, los avisos con `role="alert"` o `role="status"`, manejo con teclado y sin animaciones si el usuario las tiene reducidas.
- Textos para el usuario claros y cortos, de tú.

## Cómo está organizado

- Cada pantalla es una función en `js/paginas/` y tiene su ruta en `js/rutas.js`.
- **Archivo JavaScript nuevo:** hay que añadirlo en `index.html` (antes de `rutas.js`) y en la lista `ARCHIVOS` de `sw.js`.
- **Si cambia cualquier archivo que ve el navegador**, sube el número de `VERSION` en `sw.js`.
- La API se llama con `llamarApi()` (o con `pedir()`, si hay que seguir aunque el usuario cambie de pantalla) y contesta con `responder()` o `responderError()`.
- **Si cambia la base de datos**, actualiza `sql/refyntra.sql` y `sql/refyntra_hosting.sql` (iguales, salvo `CREATE DATABASE` y `USE`) y crea además un `sql/actualizacion_*.sql` que se pueda aplicar a una base de datos con datos, sin borrar nada y sin fallar si se repite.
- Los partidos nuevos pasan antes por `js/sinconexion.js`: si añades un campo al formulario, comprueba también que se guarda y se envía estando sin conexión.
- `js/acta.js` lee el acta en el propio dispositivo: las capturas con Tesseract y los PDF con PDF.js (`js/acta_pdf.js`), los dos desde jsDelivr. Entiende la ficha de la web y el acta oficial (`js/acta_oficial.js`); si tocas uno, prueba los dos, en imagen y en PDF. En el acta oficial, la fecha del partido es la de «celebrado el…», no «Fecha cierre». El acta no se envía ni se guarda: tiene nombres de jugadores. No subas actas reales al repositorio; para probar, haz una con nombres inventados. Si un dato no está claro se deja vacío o se marca para revisar, nunca se inventa.
- Preguntas de reglamento: textos propios, nunca copiados del reglamento (tiene derechos de autor). Cada una lleva `referencia` y `pagina` del PDF oficial en español y cuatro opciones con una sola correcta. Compruébala en el PDF antes de añadirla o cambiarla. Si una deja de valer, ponla con `activa = 0`: no la borres, puede salir en tests ya hechos. La edición y el enlace al PDF están en `js/reglamento.js`.
- Los mínimos físicos salen de `minimos` en `fisico.php?accion=datos`, que ya mezcla los oficiales con los del usuario. No los calcules en otro sitio.
- Guarda y compara las fechas con `date()` de PHP, no con `NOW()` de MySQL: el servidor de la base de datos puede estar en otra zona horaria.

## Seguridad

- SQL siempre con consultas preparadas (`consulta()`, `fila()`, `filas()`, `valor()`). Nunca juntes datos del usuario en el texto de la consulta.
- Toda acción privada empieza con `exigirSesion()`, y toda la que guarda o borra, con `exigirPost()`.
- Cada consulta sobre datos de un usuario comprueba que son suyos (`id_usuario`). Al añadir una, prueba también que otro usuario no puede usarla.
- El navegador no es de fiar: PHP valida siempre, aunque ya lo haga JavaScript, y calcula las notas y los límites.
- Lo que venga del usuario o de la base de datos pasa por `escaparHtml()` antes de ir a `innerHTML`, o se pone con `textContent`.
- Las respuestas del acceso y de la recuperación de contraseña no pueden revelar si una cuenta existe.
- La cuenta de ejemplo (`cuenta_ejemplo` en `config/config.php`) es pública: no se puede borrar ni cambiar su contraseña.

## Este repositorio es público

- Las contraseñas van solo en `config/local.php`, que Git ignora. No muestres su contenido en mensajes ni registros, y no lo subas.
- No subas copias de la base de datos, datos de usuarios reales, correos personales ni rutas de un ordenador concreto.
- Repasa `git diff --cached` antes de cada commit.

## Git y publicación

- Se trabaja en `main`, con commits pequeños que digan qué cambia para quien usa la aplicación. Sube los cambios cuando pasen las pruebas y comprueba que GitHub Actions termina bien.
- Subir a GitHub **no** publica la web: el hosting se actualiza aparte, y solo cuando lo pida la persona responsable.
- Al publicar: primero copia de seguridad, después la actualización de la base de datos y al final los archivos. No se suben `README.md`, `INSTALAR.md`, `AGENTS.md`, `.github/`, `pruebas/`, `capturas/`, `sql/` ni `config/local.ejemplo.php`.
- Pregunta antes de borrar datos, reescribir el historial de Git o cambiar algo en el hosting.

## Mantener este archivo

Si un cambio deja anticuada una regla, corrígela en el mismo commit. Si algo se puede ver leyendo el código, no hace falta escribirlo aquí.
