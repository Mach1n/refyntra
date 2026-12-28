# Instalar Refyntra

Para verla funcionando bastan los tres pasos del [README](README.md#probarlo-en-local). Aquí está el resto.

## Base de datos

`sql/refyntra.sql` crea la base de datos `refyntra` con datos de ejemplo. **Si la importas otra vez, borra lo que hubiera y empieza de cero.**

### Actualizar sin perder datos

Si ya tenías Refyntra instalada, importa estos archivos en este orden. Añaden lo nuevo sin borrar nada:

1. `sql/actualizacion_seguridad.sql`
2. `sql/actualizacion_mejoras.sql`
3. `sql/actualizacion_preguntas.sql`

## Tus datos: `config/local.php`

Copia `config/local.ejemplo.php` como `config/local.php` y deja en él solo los bloques que necesites. Lo que no pongas se toma de `config/config.php`. Este archivo no se sube a GitHub.

- **`db`:** la conexión a la base de datos. En XAMPP borra este bloque, salvo que tu MySQL no use el usuario `root` sin contraseña.
- **`app`:** la dirección de la web, que se usa en los enlaces de los correos. En local, borra también este bloque.
- **`correo`:** una cuenta SMTP para enviar los correos de recuperación de contraseña. Sin ella, todo lo demás funciona igual.

## En un hosting

Crea la base de datos desde el panel del hosting e importa en ella `sql/refyntra_hosting.sql`, que es igual que `refyntra.sql` pero sin crearla. Después rellena los tres bloques de `config/local.php`.

## Pruebas automáticas

```
node --test pruebas/api.test.mjs
```

Hace falta Node.js 24 o posterior. En Windows con XAMPP arrancan su propio MySQL temporal, así que no tocan tus datos. En otro sistema, indica un servidor de pruebas con `BD_HOST`, `BD_USUARIO` y `BD_CLAVE`.

Comprueban, entre otras cosas, los permisos entre usuarios, el bloqueo por intentos, la recuperación de la contraseña, la validación, los límites del plan gratuito y la corrección de los tests.
