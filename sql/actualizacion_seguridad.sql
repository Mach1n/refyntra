-- Refyntra - Actualización para una base de datos que ya existe (no borra nada)
-- Añade las tablas del bloqueo por intentos y de la recuperación de contraseña.
-- En phpMyAdmin: selecciona la base de datos y luego importa este archivo.
-- Si instalas desde cero no hace falta: refyntra.sql ya las incluye.

-- ---------- Seguridad de las cuentas ----------
-- Contraseñas falladas y correos de recuperación pedidos, para limitar los intentos (se borran a los 2 días)
CREATE TABLE IF NOT EXISTS intentos (
  id_intento  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  tipo        VARCHAR(10) NOT NULL,
  cuenta_hash CHAR(64) NOT NULL,            -- resumen (SHA-256) del correo escrito, exista o no la cuenta
  ip          VARCHAR(45) NOT NULL,
  fecha       DATETIME NOT NULL,
  PRIMARY KEY (id_intento),
  INDEX idx_intentos_cuenta (tipo, cuenta_hash, fecha),
  INDEX idx_intentos_ip (tipo, ip, fecha),
  CHECK (tipo IN ('acceso','correo'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Enlaces para cambiar la contraseña olvidada
CREATE TABLE IF NOT EXISTS recuperaciones (
  id_recuperacion INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_usuario      INT UNSIGNED NOT NULL,
  token_hash      CHAR(64) NOT NULL,        -- resumen (SHA-256): con la base de datos no se puede usar el enlace
  caduca          DATETIME NOT NULL,
  PRIMARY KEY (id_recuperacion),
  UNIQUE (token_hash),
  FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
