-- Refyntra - Actualización para una base de datos que ya existe (no borra nada y se puede repetir)
-- Añade: categoría y campo del partido, contar las tarjetas con las incidencias, envío de partidos
-- apuntados sin conexión, y pruebas y mínimos físicos de cada usuario.
-- En phpMyAdmin: selecciona la base de datos y luego importa este archivo.
-- Necesita MariaDB (la de XAMPP y la de InfinityFree lo son).
-- Si instalas desde cero no hace falta: refyntra.sql ya lo incluye.

ALTER TABLE partidos
  ADD COLUMN IF NOT EXISTS categoria          VARCHAR(60)  NULL AFTER competicion,
  ADD COLUMN IF NOT EXISTS campo              VARCHAR(100) NULL AFTER equipo_visitante,
  ADD COLUMN IF NOT EXISTS contar_incidencias TINYINT(1) NOT NULL DEFAULT 0 AFTER penaltis,
  ADD COLUMN IF NOT EXISTS clave_envio        CHAR(32) NULL,
  ADD UNIQUE INDEX IF NOT EXISTS partidos_envio (id_usuario, clave_envio);

-- Dos usuarios pueden llamar igual a una prueba suya: el nombre deja de ser único en toda la tabla
ALTER TABLE pruebas_fisicas ADD COLUMN IF NOT EXISTS id_usuario INT UNSIGNED NULL;
ALTER TABLE pruebas_fisicas
  DROP INDEX IF EXISTS nombre,
  ADD UNIQUE INDEX IF NOT EXISTS pruebas_nombre (id_usuario, nombre);
ALTER TABLE pruebas_fisicas
  ADD CONSTRAINT pruebas_usuario FOREIGN KEY IF NOT EXISTS (id_usuario) REFERENCES usuarios (id_usuario) ON DELETE CASCADE;

CREATE TABLE IF NOT EXISTS minimos_usuario (
  id_usuario   INT UNSIGNED NOT NULL,
  id_prueba    INT UNSIGNED NOT NULL,
  valor_minimo DECIMAL(8,2) NULL,           -- NULL = esta prueba no se la exigen
  PRIMARY KEY (id_usuario, id_prueba),
  FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario) ON DELETE CASCADE,
  FOREIGN KEY (id_prueba)  REFERENCES pruebas_fisicas (id_prueba) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
