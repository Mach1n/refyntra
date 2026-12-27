/*
 * Prepara todo lo que necesitan las pruebas, sin tocar la aplicación ni sus datos:
 *   1. Con XAMPP, arranca un MySQL temporal propio: el tuyo y tus datos no se usan.
 *      Sin XAMPP (o si se indica BD_HOST) usa el servidor que digan las variables BD_*.
 *      En él crea la base de datos refyntra_pruebas.
 *   2. Copia la carpeta api/ a una carpeta temporal con su propia configuración.
 *   3. Arranca ahí el servidor de PHP.
 *   4. Abre un servidor de correo de mentira, que guarda los mensajes en vez de enviarlos.
 * Al terminar lo borra todo.
 */
import { spawn, execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';

const RAIZ = path.resolve(import.meta.dirname, '..');
const PHP_XAMPP = 'C:/xampp/php/php.exe';
const MYSQL_XAMPP = 'C:/xampp/mysql/bin/';
const PHP = process.env.PHP_BIN || (existsSync(PHP_XAMPP) ? PHP_XAMPP : 'php');
const PUERTO = process.env.PUERTO_PRUEBAS || '8123';
const URL_API = `http://127.0.0.1:${PUERTO}/api/`;

const PUERTO_CORREO = process.env.PUERTO_CORREO_PRUEBAS || '8125';
const PUERTO_BD = process.env.PUERTO_BD_PRUEBAS || '3399';
const BD_PROPIA = !process.env.BD_HOST && existsSync(MYSQL_XAMPP + 'mysqld.exe');

const BD = {
    BD_HOST: BD_PROPIA ? `127.0.0.1;port=${PUERTO_BD}` : process.env.BD_HOST || '127.0.0.1',
    BD_USUARIO: process.env.BD_USUARIO || 'root',
    BD_CLAVE: process.env.BD_CLAVE || '',
    BD_NOMBRE: 'refyntra_pruebas',
};

let servidor = null;
let mysql = null;
let carpeta = null;
let servidorCorreo = null;

// Correos que ha enviado la aplicación: { para, asunto, texto }
export const correos = [];

// Habla lo justo de SMTP para que la aplicación crea que ha enviado el correo
function atenderCorreo(conexion) {
    const contestar = (texto) => conexion.write(texto + '\r\n');
    const base64 = (texto) => Buffer.from(texto, 'base64').toString('utf8');
    let pendiente = '';
    let mensaje = null;
    let para = '';
    let acceso = 0;
    conexion.on('error', () => {});
    conexion.on('data', (datos) => {
        pendiente += datos;
        const lineas = pendiente.split('\r\n');
        pendiente = lineas.pop();
        for (const linea of lineas) {
            if (mensaje !== null) {
                if (linea !== '.') {
                    mensaje.push(linea);
                    continue;
                }
                const corte = mensaje.indexOf('');
                const asunto = mensaje.find((cabecera) => cabecera.startsWith('Subject: '));
                correos.push({ para, asunto: base64(asunto.match(/\?B\?(.*)\?=/)[1]), texto: base64(mensaje.slice(corte).join('')) });
                mensaje = null;
                contestar('250 guardado');
            } else if (acceso > 0) {
                acceso--;
                contestar(acceso === 1 ? '334 Q2xhdmU=' : '235 correcto');
            } else if (linea.startsWith('EHLO')) {
                contestar('250-pruebas\r\n250 AUTH LOGIN');
            } else if (linea === 'AUTH LOGIN') {
                acceso = 2;
                contestar('334 VXN1YXJpbw==');
            } else if (linea.startsWith('RCPT TO:')) {
                para = linea.slice(9, -1);
                contestar('250 vale');
            } else if (linea === 'DATA') {
                mensaje = [];
                contestar('354 adelante');
            } else if (linea === 'QUIT') {
                conexion.end('221 adios\r\n');
            } else {
                contestar('250 vale');
            }
        }
    });
    contestar('220 pruebas');
}

function bd(...argumentos) {
    execFileSync(PHP, [path.join(RAIZ, 'pruebas', 'bd.php'), ...argumentos], { env: { ...process.env, ...BD }, stdio: ['ignore', 'pipe', 'pipe'] });
}

// Ejecuta SQL directamente. Solo para situaciones que no se pueden crear con la API,
// por ejemplo que a un usuario se le haya acabado el Premium.
export function sql(consulta) {
    bd('sql', consulta);
}

const esperar = (ms) => new Promise((seguir) => setTimeout(seguir, ms));

async function arrancarMysql() {
    const datos = path.join(carpeta, 'mysql');
    execFileSync(MYSQL_XAMPP + 'mysql_install_db.exe', [`--datadir=${datos}`], { stdio: 'ignore' });
    mysql = spawn(MYSQL_XAMPP + 'mysqld.exe', ['--no-defaults', `--datadir=${datos}`, `--port=${PUERTO_BD}`,
        '--bind-address=127.0.0.1'], { stdio: 'ignore' });
}

// Crea la base de datos. El servidor puede tardar unos segundos en estar listo
async function crearBd() {
    for (let i = 0; ; i++) {
        if (mysql !== null && mysql.exitCode !== null) {
            throw new Error(`El MySQL temporal no arranca en el puerto ${PUERTO_BD}.`);
        }
        try {
            bd('crear');
            return;
        } catch (error) {
            if (mysql === null || i === 40) {
                throw error;
            }
            await esperar(250);
        }
    }
}

async function cerrar(proceso) {
    if (proceso !== null && proceso.exitCode === null) {
        const cerrado = new Promise((seguir) => proceso.once('exit', seguir));
        proceso.kill();
        await cerrado;
    }
}

export async function arrancar() {
    carpeta = mkdtempSync(path.join(tmpdir(), 'refyntra-pruebas-'));
    if (BD_PROPIA) {
        await arrancarMysql();
    }
    await crearBd();

    cpSync(path.join(RAIZ, 'api'), path.join(carpeta, 'api'), { recursive: true });
    mkdirSync(path.join(carpeta, 'config'));
    mkdirSync(path.join(carpeta, 'sesiones'));
    const texto = (valor) => `'${valor.replace(/[\\']/g, '\\$&')}'`;
    writeFileSync(path.join(carpeta, 'config', 'config.php'), `<?php
$config = require ${texto(path.join(RAIZ, 'config', 'config.php'))};
$config['db'] = ['host' => ${texto(BD.BD_HOST)}, 'name' => ${texto(BD.BD_NOMBRE)},
    'user' => ${texto(BD.BD_USUARIO)}, 'pass' => ${texto(BD.BD_CLAVE)}, 'charset' => 'utf8mb4'];
$config['app']['url'] = 'https://refyntra.test/';
$config['correo'] = ['servidor' => '127.0.0.1', 'puerto' => ${PUERTO_CORREO}, 'cifrado' => false,
    'usuario' => 'pruebas', 'clave' => 'pruebas', 'remite' => 'hola@refyntra.test'];
return $config;
`);

    servidorCorreo = net.createServer(atenderCorreo);
    await new Promise((seguir, fallar) => servidorCorreo.once('error', fallar).listen(Number(PUERTO_CORREO), '127.0.0.1', seguir));

    servidor = spawn(PHP, ['-d', `session.save_path=${path.join(carpeta, 'sesiones')}`,
        '-S', `127.0.0.1:${PUERTO}`, '-t', carpeta], { stdio: 'ignore' });

    // Esperamos a que conteste (como mucho 10 segundos)
    for (let i = 0; i < 100; i++) {
        if (servidor.exitCode !== null) {
            break;
        }
        try {
            await fetch(URL_API + 'sesion.php?accion=yo');
            return;
        } catch {
            await esperar(100);
        }
    }
    throw new Error(`El servidor de PHP no arranca en el puerto ${PUERTO}.`);
}

export async function parar() {
    await cerrar(servidor);
    servidorCorreo?.close();
    if (!BD_PROPIA) {
        bd('borrar');
    }
    await cerrar(mysql);
    if (carpeta !== null) {
        rmSync(carpeta, { recursive: true, force: true, maxRetries: 5 });
    }
}

// Cookie que manda la aplicación cuando se entra por una dirección concreta
export function cookieEn(direccion) {
    return new Promise((seguir, fallar) => {
        http.get(`${URL_API}sesion.php?accion=yo`, { headers: { Host: direccion } }, (respuesta) => {
            respuesta.resume();
            seguir(respuesta.headers['set-cookie'][0]);
        }).on('error', fallar);
    });
}

// Un navegador de mentira: guarda su cookie, así cada visitante tiene su propia sesión
export class Visitante {
    cookie = '';

    async pedir(archivo, accion, opciones = {}) {
        const respuesta = await fetch(`${URL_API}${archivo}.php?accion=${accion}`, {
            ...opciones,
            headers: { Cookie: this.cookie, ...opciones.headers },
        });
        for (const cookie of respuesta.headers.getSetCookie()) {
            this.cookie = cookie.split(';')[0];
        }
        return { codigo: respuesta.status, ...(await respuesta.json()) };
    }

    leer(archivo, accion) {
        return this.pedir(archivo, accion);
    }

    enviar(archivo, accion, datos = {}) {
        return this.pedir(archivo, accion, {
            method: 'POST',
            headers: { 'X-Refyntra': '1', 'Content-Type': 'application/json' },
            body: JSON.stringify(datos),
        });
    }
}

// Crea una cuenta nueva y devuelve su visitante con la sesión iniciada
let contador = 0;
export const CLAVE = 'Clave-de-prueba-1';

export async function nuevoArbitro(cambios = {}) {
    contador++;
    const arbitro = new Visitante();
    arbitro.email = `arbitro${contador}@pruebas.test`;
    const respuesta = await arbitro.enviar('sesion', 'registro', {
        nombre: 'Árbitro', apellidos: 'De Pruebas', email: arbitro.email, id_categoria: 4,
        sexo: 'H', password: CLAVE, acepto: '1', ...cambios,
    });
    if (!respuesta.ok) {
        throw new Error('No se ha podido crear la cuenta: ' + JSON.stringify(respuesta));
    }
    return arbitro;
}

// Igual, pero con los días de Premium ya gastados
export async function nuevoArbitroGratuito() {
    const arbitro = await nuevoArbitro();
    sql(`UPDATE usuarios SET premium_hasta = '2020-01-01' WHERE email = '${arbitro.email}'`);
    return arbitro;
}
