/*
 * Pruebas de la API. Hacen peticiones HTTP de verdad y miran lo que contesta, como haría el navegador.
 *
 *   node --test pruebas/api.test.mjs
 *
 * Con XAMPP no hay que preparar nada: arranca su propio MySQL temporal (ver entorno.mjs).
 */
import { createHash } from 'node:crypto';
import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, parar, sql, correos, cookieEn, nuevoArbitro, nuevoArbitroGratuito, Visitante, CLAVE } from './entorno.mjs';

before(arrancar);
after(parar);

const PARTIDO = {
    fecha: '2026-09-06', competicion: 'Liga', equipo_local: 'Local', equipo_visitante: 'Visitante',
    rol_arbitral: 'principal', goles_local: 2, goles_visitante: 1, amarillas: 3, rojas: 0, penaltis: 1,
    autoevaluacion: 7, notas: '',
};
const ENTRENAMIENTO = { fecha: '2026-09-06', tipo: 'Series', duracion_min: 40, distancia_km: 6, esfuerzo_rpe: 8, notas: '' };

async function crearPartido(arbitro, cambios = {}) {
    const respuesta = await arbitro.enviar('partidos', 'guardar', { ...PARTIDO, ...cambios });
    assert.equal(respuesta.ok, true, JSON.stringify(respuesta));
    return respuesta.id;
}

// Hace un test entero. elegir(pregunta) decide qué opción se marca
async function hacerTest(arbitro, elegir, datos = { num: 5 }) {
    const { ok, preguntas, mensaje } = await arbitro.enviar('tests', 'empezar', datos);
    assert.equal(ok, true, mensaje);
    const respuestas = {};
    for (const pregunta of preguntas) {
        respuestas[pregunta.id] = elegir(pregunta);
    }
    const { id } = await arbitro.enviar('tests', 'terminar', { respuestas });
    return { id, preguntas, ...(await arbitro.leer('tests', `resultado&id=${id}`)) };
}
const acertar = (pregunta) => pregunta.correcta;
const fallar = (pregunta) => pregunta.opciones.find((opcion) => opcion.id !== pregunta.correcta).id;


describe('Sesión', () => {
    test('un visitante sin sesión no tiene usuario', async () => {
        const respuesta = await new Visitante().leer('sesion', 'yo');
        assert.equal(respuesta.usuario, null);
    });

    test('al registrarse queda la sesión iniciada, con Premium de prueba y sin enseñar la contraseña', async () => {
        const arbitro = await nuevoArbitro();
        const { usuario } = await arbitro.leer('sesion', 'yo');
        assert.equal(usuario.email, arbitro.email);
        assert.equal(usuario.premium, true);
        assert.equal('password_hash' in usuario, false);
    });

    test('se puede cerrar sesión y volver a entrar', async () => {
        const arbitro = await nuevoArbitro();
        await arbitro.enviar('sesion', 'logout');
        assert.equal((await arbitro.leer('sesion', 'yo')).usuario, null);

        const login = await arbitro.enviar('sesion', 'login', { email: arbitro.email, password: CLAVE });
        assert.equal(login.ok, true);
        assert.equal((await arbitro.leer('sesion', 'yo')).usuario.email, arbitro.email);
    });

    test('el error es el mismo si falla el correo o la contraseña', async () => {
        const arbitro = await nuevoArbitro();
        const visitante = new Visitante();
        const malaClave = await visitante.enviar('sesion', 'login', { email: arbitro.email, password: 'otra-clave' });
        const malCorreo = await visitante.enviar('sesion', 'login', { email: 'nadie@pruebas.test', password: CLAVE });
        assert.equal(malaClave.codigo, 401);
        assert.deepEqual(malCorreo, malaClave);
    });

    test('el registro rechaza datos no válidos y dice qué campos fallan', async () => {
        const respuesta = await new Visitante().enviar('sesion', 'registro', {
            nombre: '', apellidos: '', email: 'no-es-un-correo', id_categoria: 999, sexo: 'X', password: 'corta',
        });
        assert.equal(respuesta.codigo, 422);
        assert.deepEqual(Object.keys(respuesta.errores).sort(),
            ['acepto', 'apellidos', 'email', 'id_categoria', 'nombre', 'password', 'sexo']);
    });

    test('no puede haber dos cuentas con el mismo correo, aunque cambien las mayúsculas', async () => {
        const arbitro = await nuevoArbitro();
        await assert.rejects(nuevoArbitro({ email: arbitro.email.toUpperCase() }), /Ya existe una cuenta/);
    });
});


describe('Bloqueo por intentos', () => {
    const entrar = (email, password) => new Visitante().enviar('sesion', 'login', { email, password });

    async function fallarVeces(email, veces) {
        for (let i = 0; i < veces; i++) {
            assert.equal((await entrar(email, 'incorrecta')).codigo, 401);
        }
    }

    beforeEach(() => sql('DELETE FROM intentos'));

    test('tras 5 fallos no se entra ni con la contraseña buena, y las demás cuentas siguen igual', async () => {
        const [ana, luis] = [await nuevoArbitro(), await nuevoArbitro()];
        await fallarVeces(ana.email, 5);
        assert.equal((await entrar(ana.email, CLAVE)).codigo, 429);
        assert.equal((await entrar(luis.email, CLAVE)).ok, true);
        // Quien ya estaba dentro no se ve afectado
        assert.equal((await ana.leer('partidos', 'listar')).ok, true);
    });

    test('el bloqueo se acaba a los 15 minutos, aunque se siga probando', async () => {
        const arbitro = await nuevoArbitro();
        await fallarVeces(arbitro.email, 5);
        sql('UPDATE intentos SET fecha = fecha - INTERVAL 14 MINUTE');
        assert.equal((await entrar(arbitro.email, CLAVE)).codigo, 429);
        sql('UPDATE intentos SET fecha = fecha - INTERVAL 1 MINUTE');
        assert.equal((await entrar(arbitro.email, CLAVE)).ok, true);
    });

    test('entrar bien pone el contador a cero', async () => {
        const arbitro = await nuevoArbitro();
        await fallarVeces(arbitro.email, 4);
        assert.equal((await entrar(arbitro.email, CLAVE)).ok, true);
        await fallarVeces(arbitro.email, 4);
        assert.equal((await entrar(arbitro.email, CLAVE)).ok, true);
    });

    test('los fallos de otra persona en otra IP no te dejan fuera', async () => {
        const arbitro = await nuevoArbitro();
        await fallarVeces(arbitro.email, 5);
        sql("UPDATE intentos SET ip = '203.0.113.7'");
        assert.equal((await entrar(arbitro.email, CLAVE)).ok, true);
    });

    test('mandar muchos intentos a la vez no se salta el límite', async () => {
        const arbitro = await nuevoArbitro();
        const respuestas = await Promise.all(Array.from({ length: 12 }, () => entrar(arbitro.email, 'incorrecta')));
        assert.equal(respuestas.filter((respuesta) => respuesta.codigo === 401).length, 5);
    });

    test('probar muchas cuentas desde la misma IP también se bloquea', async () => {
        const arbitro = await nuevoArbitro();
        await fallarVeces('nadie@pruebas.test', 1);
        // Copiamos ese fallo 29 veces, cada una con una cuenta distinta
        sql(`INSERT INTO intentos (tipo, cuenta_hash, ip, fecha)
             SELECT i.tipo, SHA2(p.id_pregunta, 256), i.ip, i.fecha FROM intentos i JOIN preguntas p ON p.id_pregunta <= 29`);
        assert.equal((await entrar(arbitro.email, CLAVE)).codigo, 429);
    });
});


describe('Cookie de sesión', () => {
    test('solo viaja por HTTPS, menos en el propio ordenador', async () => {
        const web = await cookieEn('refyntra.infinityfreeapp.com');
        assert.match(web, /; secure/i);
        assert.match(web, /; HttpOnly/i);
        assert.match(web, /; SameSite=Strict/i);
        assert.doesNotMatch(await cookieEn('localhost:8080'), /; secure/i);
        assert.match(await cookieEn('localhost.example.com'), /; secure/i);
    });
});


describe('Recuperar la contraseña', () => {
    const NUEVA = 'Clave-recuperada-3';
    const pedir = (email) => new Visitante().enviar('sesion', 'pedir_clave', { email });
    const cambiar = (token, password = NUEVA) => new Visitante().enviar('sesion', 'nueva_clave', { token, password });
    const entrar = (email, password) => new Visitante().enviar('sesion', 'login', { email, password });

    async function pedirToken(email) {
        assert.equal((await pedir(email)).ok, true);
        return correos.at(-1).texto.match(/#nueva_clave\?token=([0-9a-f]{64})\n/)[1];
    }

    beforeEach(() => {
        sql('DELETE FROM intentos');
        correos.length = 0;
    });

    test('el enlace del correo cambia la contraseña y cierra las sesiones abiertas', async () => {
        const arbitro = await nuevoArbitro();
        const token = await pedirToken(arbitro.email.toUpperCase());
        assert.equal(correos.length, 1);
        assert.equal(correos[0].para, arbitro.email);
        assert.equal(correos[0].asunto, 'Cambia tu contraseña de Refyntra');
        assert.ok(correos[0].texto.includes('https://refyntra.test/#nueva_clave?token='));

        assert.equal((await arbitro.leer('partidos', 'listar')).ok, true);   // pedirlo no cambia nada todavía
        assert.equal((await cambiar(token)).ok, true);
        assert.equal((await arbitro.leer('partidos', 'listar')).codigo, 401);
        assert.equal((await entrar(arbitro.email, CLAVE)).codigo, 401);
        assert.equal((await entrar(arbitro.email, NUEVA)).ok, true);
    });

    test('cada enlace sirve una vez, y al pedir otro el anterior deja de valer', async () => {
        const arbitro = await nuevoArbitro();
        const primero = await pedirToken(arbitro.email);
        const segundo = await pedirToken(arbitro.email);
        assert.equal((await cambiar(primero)).codigo, 410);
        const aLaVez = await Promise.all([cambiar(segundo), cambiar(segundo), cambiar(segundo)]);
        assert.equal(aLaVez.filter((respuesta) => respuesta.ok).length, 1);
        assert.equal((await cambiar(segundo)).codigo, 410);
    });

    test('el enlace caduca a la hora', async () => {
        const token = await pedirToken((await nuevoArbitro()).email);
        sql('UPDATE recuperaciones SET caduca = caduca - INTERVAL 60 MINUTE');
        assert.equal((await cambiar(token)).codigo, 410);
    });

    test('una contraseña corta se rechaza sin gastar el enlace', async () => {
        const token = await pedirToken((await nuevoArbitro()).email);
        assert.equal((await cambiar(token, 'corta')).codigo, 422);
        assert.equal((await cambiar(token)).ok, true);
    });

    test('no valen códigos inventados ni el resumen guardado en la base de datos', async () => {
        const token = await pedirToken((await nuevoArbitro()).email);
        const resumen = createHash('sha256').update(token).digest('hex');
        for (const falso of ['', 'a'.repeat(64), resumen, null, ['x']]) {
            assert.equal((await cambiar(falso)).codigo, 410);
        }
    });

    test('contesta lo mismo si la cuenta no existe, pero no envía nada', async () => {
        const arbitro = await nuevoArbitro();
        assert.deepEqual(await pedir('nadie@pruebas.test'), await pedir(arbitro.email));
        assert.deepEqual(correos.map((correo) => correo.para), [arbitro.email]);
    });

    test('solo se envían 3 correos por hora a la misma cuenta', async () => {
        const arbitro = await nuevoArbitro();
        for (let i = 0; i < 5; i++) {
            assert.equal((await pedir(arbitro.email)).ok, true);
        }
        assert.equal(correos.length, 3);
    });

    test('desde la misma IP solo se pueden pedir 10 por hora', async () => {
        for (let i = 0; i < 10; i++) {
            assert.equal((await pedir(`nadie${i}@pruebas.test`)).ok, true);
        }
        assert.equal((await pedir('nadie10@pruebas.test')).codigo, 429);
    });

    test('recuperar la contraseña quita el bloqueo por intentos', async () => {
        const arbitro = await nuevoArbitro();
        for (let i = 0; i < 5; i++) {
            await entrar(arbitro.email, 'incorrecta');
        }
        assert.equal((await entrar(arbitro.email, CLAVE)).codigo, 429);
        await cambiar(await pedirToken(arbitro.email));
        assert.equal((await entrar(arbitro.email, NUEVA)).ok, true);
    });
});


describe('Permisos', () => {
    test('sin sesión no se puede leer nada privado', async () => {
        const visitante = new Visitante();
        for (const [archivo, accion] of [['partidos', 'listar'], ['partidos', 'decisiones'], ['partidos', 'ver&id=1'], ['tests', 'historial'],
            ['tests', 'resultado&id=1'], ['fisico', 'datos'], ['fisico', 'entrenamientos'], ['perfil', 'guardar_datos']]) {
            const respuesta = await visitante.leer(archivo, accion);
            assert.equal(respuesta.codigo, 401, `${archivo} ${accion}`);
            assert.equal(respuesta.sinSesion, true);
        }
    });

    test('las acciones que guardan o borran exigen POST y la cabecera contra CSRF', async () => {
        const arbitro = await nuevoArbitro();
        const id = await crearPartido(arbitro);
        const sinCabecera = await arbitro.pedir('partidos', 'borrar', { method: 'POST', body: JSON.stringify({ id }) });
        const porGet = await arbitro.pedir('partidos', 'borrar', { headers: { 'X-Refyntra': '1' } });
        assert.equal(sinCabecera.codigo, 400);
        assert.equal(porGet.codigo, 400);
        assert.equal((await arbitro.leer('partidos', `ver&id=${id}`)).ok, true);
    });

    test('un árbitro no puede ver, editar ni borrar los partidos de otro', async () => {
        const [ana, luis] = [await nuevoArbitro(), await nuevoArbitro()];
        const id = await crearPartido(ana);

        assert.equal((await luis.leer('partidos', `ver&id=${id}`)).codigo, 404);
        assert.equal((await luis.enviar('partidos', 'guardar', { ...PARTIDO, id, equipo_local: 'Cambiado' })).codigo, 404);
        await luis.enviar('partidos', 'borrar', { id });

        assert.equal((await luis.leer('partidos', 'listar')).partidos.length, 0);
        assert.equal((await ana.leer('partidos', `ver&id=${id}`)).partido.equipo_local, 'Local');
    });

    test('un árbitro no puede añadir ni borrar incidencias en los partidos de otro', async () => {
        const [ana, luis] = [await nuevoArbitro(), await nuevoArbitro()];
        const idPartido = await crearPartido(ana);
        const incidencia = { id_partido: idPartido, minuto: 23, id_tipo: 1, descripcion: 'Falta táctica', acierto: '1' };
        await ana.enviar('partidos', 'guardar_incidencia', incidencia);
        const [guardada] = (await ana.leer('partidos', `ver&id=${idPartido}`)).incidencias;

        assert.equal((await luis.enviar('partidos', 'guardar_incidencia', incidencia)).codigo, 404);
        await luis.enviar('partidos', 'borrar_incidencia', { id: guardada.id_incidencia });

        const { incidencias } = await ana.leer('partidos', `ver&id=${idPartido}`);
        assert.deepEqual(incidencias, [guardada]);
    });

    test('un árbitro no puede ver los tests de otro ni borrar sus marcas y entrenamientos', async () => {
        const [ana, luis] = [await nuevoArbitro(), await nuevoArbitro()];
        const { id: idTest } = await hacerTest(ana, acertar);
        await ana.enviar('fisico', 'guardar_marca', { id_prueba: 1, fecha: '2026-09-06', valor: 6.1 });
        const { id: idEntrenamiento } = await ana.enviar('fisico', 'guardar_entrenamiento', ENTRENAMIENTO);
        const [marca] = (await ana.leer('fisico', 'datos')).marcas;

        assert.equal((await luis.leer('tests', `resultado&id=${idTest}`)).codigo, 404);
        await luis.enviar('fisico', 'borrar_marca', { id: marca.id_marca });
        await luis.enviar('fisico', 'borrar_entrenamiento', { id: idEntrenamiento });

        assert.equal((await ana.leer('fisico', 'datos')).marcas.length, 1);
        assert.equal((await ana.leer('fisico', 'entrenamientos')).entrenamientos.length, 1);
    });
});


describe('Diario de partidos', () => {
    test('se puede crear, editar y borrar un partido', async () => {
        const arbitro = await nuevoArbitro();
        const id = await crearPartido(arbitro);
        await crearPartido(arbitro, { id, goles_local: 4 });

        const { partidos } = await arbitro.leer('partidos', 'listar');
        assert.equal(partidos.length, 1);
        assert.equal(Number(partidos[0].goles_local), 4);

        await arbitro.enviar('partidos', 'borrar', { id });
        assert.equal((await arbitro.leer('partidos', `ver&id=${id}`)).codigo, 404);
    });

    test('rechaza fechas futuras o inexistentes, números fuera de rango y valores que no están en las listas', async () => {
        const arbitro = await nuevoArbitro();
        const errores = [['fecha', '2999-01-01'], ['fecha', '2026-02-30'], ['competicion', 'Inventada'], ['equipo_local', '  '],
            ['rol_arbitral', 'portero'], ['amarillas', 100], ['rojas', -1], ['autoevaluacion', 0], ['autoevaluacion', 11],
            ['categoria', 'a'.repeat(61)], ['campo', 'a'.repeat(101)], ['notas', 'a'.repeat(2001)]];
        for (const [campo, valor] of errores) {
            const respuesta = await arbitro.enviar('partidos', 'guardar', { ...PARTIDO, [campo]: valor });
            assert.equal(respuesta.codigo, 422, `${campo} = ${String(valor).slice(0, 20)}`);
            assert.deepEqual(Object.keys(respuesta.errores), [campo]);
        }
        assert.equal((await arbitro.leer('partidos', 'listar')).partidos.length, 0);
    });

    test('un intento de inyección SQL se guarda como texto normal', async () => {
        const arbitro = await nuevoArbitro();
        const nombre = "'); DROP TABLE partidos; --";
        const id = await crearPartido(arbitro, { equipo_local: nombre });
        assert.equal((await arbitro.leer('partidos', `ver&id=${id}`)).partido.equipo_local, nombre);
    });

    test('el plan gratuito permite 20 partidos y sigue dejando editar los que ya hay', async () => {
        const arbitro = await nuevoArbitroGratuito();
        let id = 0;
        for (let i = 0; i < 20; i++) {
            id = await crearPartido(arbitro);
        }
        assert.equal((await arbitro.enviar('partidos', 'guardar', PARTIDO)).codigo, 403);
        await crearPartido(arbitro, { id, goles_local: 5 });
    });
});


describe('Incidencias', () => {
    const incidencia = (idPartido, idTipo, cambios = {}) => (
        { id_partido: idPartido, minuto: 23, id_tipo: idTipo, descripcion: '', acierto: '', ...cambios });
    const ver = (arbitro, id) => arbitro.leer('partidos', `ver&id=${id}`);
    const cifras = ({ partido }) => [partido.amarillas, partido.rojas, partido.penaltis].map(Number);

    test('se pueden editar, pero no las de otro partido ni las de otra persona', async () => {
        const [ana, luis] = [await nuevoArbitro(), await nuevoArbitro()];
        const [uno, otro] = [await crearPartido(ana), await crearPartido(ana)];
        const deLuis = await crearPartido(luis);
        await ana.enviar('partidos', 'guardar_incidencia', incidencia(uno, 1));
        const { id_incidencia: id } = (await ver(ana, uno)).incidencias[0];

        const cambio = { id, minuto: 60, descripcion: 'Corregida', acierto: '0' };
        assert.equal((await ana.enviar('partidos', 'guardar_incidencia', incidencia(otro, 2, cambio))).codigo, 404);
        assert.equal((await luis.enviar('partidos', 'guardar_incidencia', incidencia(deLuis, 2, cambio))).codigo, 404);
        assert.equal((await ana.enviar('partidos', 'guardar_incidencia', incidencia(uno, 2, cambio))).ok, true);

        const { incidencias } = await ver(ana, uno);
        assert.equal(incidencias.length, 1);
        assert.deepEqual([Number(incidencias[0].minuto), incidencias[0].tipo, Number(incidencias[0].acierto)], [60, 'Roja', 0]);
    });

    test('las tarjetas y los penaltis se cuentan solos si el partido lo pide', async () => {
        const arbitro = await nuevoArbitro();
        const id = await crearPartido(arbitro, { contar_incidencias: true, amarillas: 9 });
        assert.deepEqual(cifras(await ver(arbitro, id)), [0, 0, 0]);

        for (const tipo of [1, 1, 2, 3, 5]) {
            await arbitro.enviar('partidos', 'guardar_incidencia', incidencia(id, tipo));
        }
        let partido = await ver(arbitro, id);
        assert.deepEqual(cifras(partido), [2, 1, 1]);

        // Al cambiar una amarilla por roja, borrar la otra o editar el partido, la cuenta sigue bien
        const amarillas = partido.incidencias.filter((i) => i.tipo === 'Amarilla');
        await arbitro.enviar('partidos', 'guardar_incidencia', incidencia(id, 2, { id: amarillas[0].id_incidencia }));
        await arbitro.enviar('partidos', 'borrar_incidencia', { id: amarillas[1].id_incidencia });
        await crearPartido(arbitro, { id, contar_incidencias: true, amarillas: 7 });
        partido = await ver(arbitro, id);
        assert.deepEqual(cifras(partido), [0, 2, 1]);
    });

    test('si no lo pide, se respeta lo que escribe el árbitro', async () => {
        const arbitro = await nuevoArbitro();
        const id = await crearPartido(arbitro, { amarillas: 4 });
        await arbitro.enviar('partidos', 'guardar_incidencia', incidencia(id, 1));
        assert.deepEqual(cifras(await ver(arbitro, id)), [4, 0, 1]);
    });

    test('las decisiones para analizar son solo las mías', async () => {
        const [ana, luis] = [await nuevoArbitro(), await nuevoArbitro()];
        const id = await crearPartido(ana);
        await ana.enviar('partidos', 'guardar_incidencia', incidencia(id, 3, { acierto: '0' }));
        const { decisiones } = await ana.leer('partidos', 'decisiones');
        assert.equal(decisiones.length, 1);
        assert.deepEqual([decisiones[0].tipo, Number(decisiones[0].acierto), decisiones[0].fecha], ['Penalti', 0, PARTIDO.fecha]);
        assert.deepEqual((await luis.leer('partidos', 'decisiones')).decisiones, []);
    });
});


describe('Partidos rellenados con el acta', () => {
    const TARJETAS = [
        { tipo: 'Amarilla', minuto: '16', acierto: '1', descripcion: ' Sujetar a un adversario ' },
        { tipo: 'Amarilla', minuto: '34', acierto: '' },
        { tipo: 'Roja', minuto: '88', acierto: '0' },
    ];

    test('las tarjetas se guardan como incidencias y se cuentan solas', async () => {
        const arbitro = await nuevoArbitro();
        const id = await crearPartido(arbitro, { contar_incidencias: true, incidencias: TARJETAS });
        const { partido, incidencias } = await arbitro.leer('partidos', `ver&id=${id}`);
        assert.equal(Number(partido.amarillas), 2);
        assert.equal(Number(partido.rojas), 1);
        assert.deepEqual(
            incidencias.map((i) => [i.tipo, Number(i.minuto), i.acierto === null ? null : Number(i.acierto), i.descripcion]),
            [['Amarilla', 16, 1, 'Sujetar a un adversario'], ['Amarilla', 34, null, null], ['Roja', 88, 0, null]],
        );
    });

    test('si una tarjeta no vale, no se guarda nada', async () => {
        const arbitro = await nuevoArbitro();
        const malas = [{ tipo: 'Amarilla', minuto: '' }, { tipo: 'Amarilla', minuto: 131 }, { tipo: 'Verde', minuto: 5 }, 'texto', { tipo: ['Roja'], minuto: 5 },
            { tipo: 'Roja', minuto: 5, descripcion: 'x'.repeat(256) }, { tipo: 'Roja', minuto: 5, descripcion: ['x'] }];
        for (const mala of malas) {
            const respuesta = await arbitro.enviar('partidos', 'guardar', { ...PARTIDO, incidencias: [TARJETAS[0], mala] });
            assert.equal(respuesta.ok, false, JSON.stringify(mala));
            assert.ok(respuesta.errores.incidencias);
        }
        assert.equal((await arbitro.leer('partidos', 'listar')).partidos.length, 0);
    });

    test('enviarlo dos veces no repite las tarjetas, y al editar no se añaden otra vez', async () => {
        const arbitro = await nuevoArbitro();
        const datos = { clave_envio: 'a'.repeat(32), contar_incidencias: true, incidencias: TARJETAS };
        const id = await crearPartido(arbitro, datos);
        assert.equal(await crearPartido(arbitro, datos), id);
        await crearPartido(arbitro, { id, contar_incidencias: true, incidencias: TARJETAS });
        assert.equal((await arbitro.leer('partidos', `ver&id=${id}`)).incidencias.length, 3);
    });
});


describe('Partidos apuntados sin conexión', () => {
    const clave = 'a1'.repeat(16);

    test('enviar dos veces el mismo partido no lo duplica', async () => {
        const arbitro = await nuevoArbitro();
        const id = await crearPartido(arbitro, { clave_envio: clave });
        assert.equal(await crearPartido(arbitro, { clave_envio: clave }), id);
        assert.equal((await arbitro.leer('partidos', 'listar')).partidos.length, 1);
    });

    test('la clave es de cada usuario y las que no valen se ignoran', async () => {
        const [ana, luis] = [await nuevoArbitro(), await nuevoArbitro()];
        const deAna = await crearPartido(ana, { clave_envio: clave });
        assert.notEqual(await crearPartido(luis, { clave_envio: clave }), deAna);
        await crearPartido(luis, { clave_envio: 'mala' });
        await crearPartido(luis, { clave_envio: 'mala' });
        assert.equal((await luis.leer('partidos', 'listar')).partidos.length, 3);
    });

    test('con el límite del plan gratuito, repetir el último envío sigue contestando bien', async () => {
        const arbitro = await nuevoArbitroGratuito();
        for (let i = 0; i < 19; i++) {
            await crearPartido(arbitro);
        }
        const id = await crearPartido(arbitro, { clave_envio: clave });
        assert.equal(await crearPartido(arbitro, { clave_envio: clave }), id);
        assert.equal((await arbitro.enviar('partidos', 'guardar', { ...PARTIDO, clave_envio: 'b2'.repeat(16) })).codigo, 403);
    });
});


describe('Tests de reglamento', () => {
    test('acertar todo es un 10 y fallar todo es un 0', async () => {
        const arbitro = await nuevoArbitro();
        const perfecto = await hacerTest(arbitro, acertar);
        const desastre = await hacerTest(arbitro, fallar);
        assert.equal(perfecto.preguntas.length, 5);
        assert.equal(Number(perfecto.test.nota), 10);
        assert.equal(Number(desastre.test.nota), 0);
        assert.equal(Number(desastre.test.aciertos), 0);
    });

    test('la nota la calcula el servidor: no valen opciones de otra pregunta ni preguntas añadidas', async () => {
        const arbitro = await nuevoArbitro();
        const { preguntas } = await arbitro.enviar('tests', 'empezar', { num: 5 });
        // Marcamos en cada pregunta la opción correcta de la siguiente
        const respuestas = { 999999: 1 };
        preguntas.forEach((pregunta, i) => {
            respuestas[pregunta.id] = preguntas[(i + 1) % preguntas.length].correcta;
        });
        const { id } = await arbitro.enviar('tests', 'terminar', { respuestas, nota: 10, aciertos: 5 });
        const { test: guardado } = await arbitro.leer('tests', `resultado&id=${id}`);
        assert.equal(Number(guardado.nota), 0);
        assert.equal(Number(guardado.num_preguntas), 5);
    });

    test('un test no se puede entregar dos veces', async () => {
        const arbitro = await nuevoArbitro();
        await hacerTest(arbitro, acertar);
        assert.equal((await arbitro.enviar('tests', 'terminar', { respuestas: {} })).ok, false);
        assert.equal((await arbitro.leer('tests', 'historial')).tests.length, 1);
    });

    test('el repaso trae las preguntas falladas y se vacía al acertarlas', async () => {
        const arbitro = await nuevoArbitro();
        const primero = await hacerTest(arbitro, fallar);
        assert.equal((await arbitro.leer('tests', 'historial')).pendientesRepaso, 5);

        const repaso = await hacerTest(arbitro, acertar, { num: 5, modo: 'fallos' });
        const ids = (preguntas) => preguntas.map((pregunta) => pregunta.id).sort();
        assert.deepEqual(ids(repaso.preguntas), ids(primero.preguntas));
        assert.equal((await arbitro.leer('tests', 'historial')).pendientesRepaso, 0);
    });

    test('el plan gratuito permite 10 tests por semana', async () => {
        const arbitro = await nuevoArbitroGratuito();
        for (let i = 0; i < 10; i++) {
            await hacerTest(arbitro, acertar);
        }
        assert.equal((await arbitro.enviar('tests', 'empezar', { num: 5 })).codigo, 403);
    });

    test('cada pregunta dice en qué regla y página del reglamento está la respuesta', async () => {
        const arbitro = await nuevoArbitro();
        const { detalle } = await hacerTest(arbitro, fallar);
        const todas = [...detalle];
        for (let tema = 1; tema <= 17; tema++) {
            const { preguntas } = await arbitro.enviar('tests', 'empezar', { num: 20, id_tema: tema });
            assert.equal(preguntas.length, 20, `Regla ${tema}`);
            todas.push(...preguntas);
        }
        for (const p of todas) {
            assert.match(p.referencia, /^(Regla \d+|Protocolo|Pautas|Directrices)/, p.enunciado);
            assert.ok(Number(p.pagina) >= 22 && Number(p.pagina) <= 271, p.enunciado);
        }
    });

    test('las preguntas retiradas no salen en los tests nuevos', async () => {
        const arbitro = await nuevoArbitro();
        // La 65 (Regla 2) está retirada porque repetía otra. Esa regla tiene pocas: en 5 tests de 20 saldría
        for (let i = 0; i < 5; i++) {
            const { preguntas } = await arbitro.enviar('tests', 'empezar', { num: 20, id_tema: 2 });
            assert.equal(preguntas.some((p) => p.id === 65), false);
        }
    });

    test('todas las preguntas activas tienen una sola respuesta correcta', async () => {
        const arbitro = await nuevoArbitro();
        // Si alguna tuviera cero o varias, esta tabla con clave única o la columna NOT NULL darían error
        sql(`CREATE TABLE comprobacion (id_pregunta INT PRIMARY KEY, correctas INT NOT NULL CHECK (correctas = 1))`);
        sql(`INSERT INTO comprobacion SELECT p.id_pregunta, COALESCE(SUM(o.es_correcta), 0)
             FROM preguntas p LEFT JOIN opciones o ON o.id_pregunta = p.id_pregunta
             WHERE p.activa = 1 GROUP BY p.id_pregunta`);
        assert.equal((await arbitro.leer('catalogos', 'todos')).temas.length, 17);
    });
});


describe('Seguimiento físico', () => {
    test('los mínimos dependen de la categoría y del sexo', async () => {
        const hombre = await nuevoArbitro({ id_categoria: 4, sexo: 'H' });
        const mujer = await nuevoArbitro({ id_categoria: 4, sexo: 'M' });
        const preferente = await nuevoArbitro({ id_categoria: 5, sexo: 'H' });
        assert.deepEqual((await hombre.leer('fisico', 'datos')).minimos, { 1: 6.2, 2: 510, 3: 1 });
        assert.deepEqual((await mujer.leer('fisico', 'datos')).minimos, { 1: 6.4, 2: 540, 3: 1 });
        assert.deepEqual((await preferente.leer('fisico', 'datos')).minimos, { 1: 6.2, 4: 17.5 });
    });

    test('sin Premium se guardan marcas, pero no se envían los mínimos', async () => {
        const arbitro = await nuevoArbitroGratuito();
        await arbitro.enviar('fisico', 'guardar_marca', { id_prueba: 2, fecha: '2026-09-06', valor: 505 });
        const { marcas, minimos } = await arbitro.leer('fisico', 'datos');
        assert.equal(Number(marcas[0].valor), 505);
        assert.equal(Object.keys(minimos).length, 0);
    });

    test('cada árbitro puede poner sus mínimos y mandan sobre los oficiales', async () => {
        const [ana, luis] = [await nuevoArbitro(), await nuevoArbitro()];
        const guardado = await ana.enviar('fisico', 'guardar_minimos', { minimos: {
            1: { modo: 'propio', valor: 6.05 }, 2: { modo: 'no' }, 3: { modo: 'oficial' }, 4: { modo: 'propio', valor: 16 } } });
        assert.equal(guardado.ok, true);
        const datos = await ana.leer('fisico', 'datos');
        assert.deepEqual(datos.minimos, { 1: 6.05, 3: 1, 4: 16 });
        assert.deepEqual(datos.oficiales, { 1: 6.2, 2: 510, 3: 1 });
        assert.deepEqual(datos.propios, { 1: 6.05, 2: null, 4: 16 });
        assert.deepEqual((await luis.leer('fisico', 'datos')).minimos, { 1: 6.2, 2: 510, 3: 1 });

        await ana.enviar('fisico', 'guardar_minimos', { minimos: { 1: { modo: 'oficial' }, 2: { modo: 'oficial' }, 4: { modo: 'oficial' } } });
        assert.deepEqual((await ana.leer('fisico', 'datos')).minimos, { 1: 6.2, 2: 510, 3: 1 });
    });

    test('los mínimos propios funcionan sin Premium y no enseñan los oficiales', async () => {
        const arbitro = await nuevoArbitroGratuito();
        await arbitro.enviar('fisico', 'guardar_minimos', { minimos: { 1: { modo: 'propio', valor: 6.05 } } });
        const datos = await arbitro.leer('fisico', 'datos');
        assert.deepEqual(datos.minimos, { 1: 6.05 });
        assert.equal(Object.keys(datos.oficiales).length, 0);
    });

    test('un mínimo mal escrito no guarda ninguno', async () => {
        const arbitro = await nuevoArbitro();
        const respuesta = await arbitro.enviar('fisico', 'guardar_minimos', { minimos: {
            1: { modo: 'propio', valor: 6.05 }, 2: { modo: 'propio', valor: 'rápido' }, 4: { modo: 'raro' } } });
        assert.equal(respuesta.codigo, 422);
        assert.deepEqual(Object.keys(respuesta.errores), ['valor_2', 'modo_4']);
        assert.equal(Object.keys((await arbitro.leer('fisico', 'datos')).propios).length, 0);
    });

    test('se pueden crear pruebas propias, que nadie más ve ni usa', async () => {
        const [ana, luis] = [await nuevoArbitro(), await nuevoArbitro()];
        const prueba = { nombre: 'Agilidad', unidad: 's', valor: 10.2 };
        const { id } = await ana.enviar('fisico', 'guardar_prueba', prueba);
        assert.equal((await ana.enviar('fisico', 'guardar_marca', { id_prueba: id, fecha: '2026-09-06', valor: 9.9 })).ok, true);
        const datos = await ana.leer('fisico', 'datos');
        assert.equal(datos.minimos[id], 10.2);
        assert.equal(Number(datos.pruebas.find((p) => Number(p.id_prueba) === id).menor_es_mejor), 1);

        assert.equal((await luis.leer('fisico', 'datos')).pruebas.length, 4);
        assert.equal((await luis.leer('catalogos', 'todos')).pruebas.length, 4);
        assert.deepEqual(Object.keys((await luis.enviar('fisico', 'guardar_marca', { id_prueba: id, fecha: '2026-09-06', valor: 9 })).errores), ['id_prueba']);
        assert.equal((await luis.enviar('fisico', 'guardar_minimos', { minimos: { [id]: { modo: 'no' } } })).codigo, 404);
        assert.equal((await luis.enviar('fisico', 'borrar_prueba', { id })).codigo, 404);
        assert.equal((await luis.enviar('fisico', 'guardar_prueba', prueba)).ok, true);   // mismo nombre, otra persona

        assert.equal((await ana.enviar('fisico', 'guardar_prueba', prueba)).codigo, 422);
        assert.equal((await ana.enviar('fisico', 'guardar_prueba', { nombre: 'SDS', unidad: 'apto' })).codigo, 422);
        assert.equal((await ana.enviar('fisico', 'borrar_prueba', { id: 1 })).codigo, 404);   // las oficiales no se borran
        assert.equal((await ana.enviar('fisico', 'borrar_prueba', { id })).ok, true);
        assert.equal((await ana.leer('fisico', 'datos')).marcas.length, 0);
    });

    test('se puede borrar una cuenta que tiene pruebas y mínimos propios', async () => {
        const arbitro = await nuevoArbitro();
        const { id } = await arbitro.enviar('fisico', 'guardar_prueba', { nombre: 'Agilidad', unidad: 'nivel', valor: 5 });
        await arbitro.enviar('fisico', 'guardar_marca', { id_prueba: id, fecha: '2026-09-06', valor: 6 });
        assert.equal((await arbitro.enviar('perfil', 'borrar_cuenta', { clave: CLAVE })).ok, true);
    });

    test('las marcas y los entrenamientos se pueden editar, pero solo los propios', async () => {
        const [ana, luis] = [await nuevoArbitro(), await nuevoArbitro()];
        const marca = { id_prueba: 1, fecha: '2026-09-06', valor: 6.1 };
        await ana.enviar('fisico', 'guardar_marca', marca);
        const { id_marca: idMarca } = (await ana.leer('fisico', 'datos')).marcas[0];
        const { id } = await ana.enviar('fisico', 'guardar_entrenamiento', ENTRENAMIENTO);

        assert.equal((await luis.enviar('fisico', 'guardar_marca', { ...marca, id: idMarca, valor: 5 })).codigo, 404);
        assert.equal((await luis.enviar('fisico', 'guardar_entrenamiento', { ...ENTRENAMIENTO, id, duracion_min: 1 })).codigo, 404);
        assert.equal((await ana.enviar('fisico', 'guardar_marca', { ...marca, id: idMarca, valor: 5.95 })).ok, true);
        assert.equal((await ana.enviar('fisico', 'guardar_entrenamiento', { ...ENTRENAMIENTO, id, duracion_min: 55 })).id, id);

        const { marcas } = await ana.leer('fisico', 'datos');
        const { entrenamientos } = await ana.leer('fisico', 'entrenamientos');
        assert.deepEqual(marcas.map((m) => Number(m.valor)), [5.95]);
        assert.deepEqual(entrenamientos.map((e) => Number(e.duracion_min)), [55]);
    });

    test('rechaza marcas y entrenamientos imposibles', async () => {
        const arbitro = await nuevoArbitro();
        for (const marca of [{ id_prueba: 1, valor: 0 }, { id_prueba: 1, valor: -5 }, { id_prueba: 1, valor: 'rápido' }, { id_prueba: 3, valor: 2 }]) {
            const respuesta = await arbitro.enviar('fisico', 'guardar_marca', { fecha: '2026-09-06', ...marca });
            assert.deepEqual(Object.keys(respuesta.errores), ['valor'], JSON.stringify(marca));
        }
        for (const [campo, valor] of [['tipo', 'Siesta'], ['duracion_min', 0], ['distancia_km', 201], ['esfuerzo_rpe', 11]]) {
            const respuesta = await arbitro.enviar('fisico', 'guardar_entrenamiento', { ...ENTRENAMIENTO, [campo]: valor });
            assert.deepEqual(Object.keys(respuesta.errores), [campo]);
        }
    });
});


describe('Perfil', () => {
    test('para cambiar la contraseña hace falta la actual', async () => {
        const arbitro = await nuevoArbitro();
        const nueva = 'Otra-clave-nueva-2';
        const otroDispositivo = new Visitante();
        await otroDispositivo.enviar('sesion', 'login', { email: arbitro.email, password: CLAVE });
        const mal = await arbitro.enviar('perfil', 'cambiar_clave', { actual: 'incorrecta', nueva });
        assert.equal(mal.codigo, 422);
        assert.equal((await arbitro.enviar('perfil', 'cambiar_clave', { actual: CLAVE, nueva })).ok, true);

        // La sesión desde la que se cambia sigue abierta; las de otros dispositivos se cierran
        assert.equal((await arbitro.leer('partidos', 'listar')).ok, true);
        assert.equal((await otroDispositivo.leer('partidos', 'listar')).codigo, 401);

        const visitante = new Visitante();
        assert.equal((await visitante.enviar('sesion', 'login', { email: arbitro.email, password: CLAVE })).codigo, 401);
        assert.equal((await visitante.enviar('sesion', 'login', { email: arbitro.email, password: nueva })).ok, true);
    });

    test('la cuenta de ejemplo se puede usar, pero no borrar ni cambiar su contraseña', async () => {
        const ejemplo = { email: 'arbitro@refyntra.test', password: 'Demo1234!' };
        const visitante = new Visitante();
        assert.equal((await visitante.enviar('sesion', 'login', ejemplo)).ok, true);
        assert.equal((await visitante.leer('sesion', 'yo')).usuario.ejemplo, true);
        await crearPartido(visitante);

        const cambio = await visitante.enviar('perfil', 'cambiar_clave', { actual: ejemplo.password, nueva: 'Otra-clave-nueva-2' });
        assert.equal(cambio.codigo, 403);
        assert.equal((await visitante.enviar('perfil', 'borrar_cuenta', { clave: ejemplo.password })).codigo, 403);
        // Tampoco se manda el correo para recuperarla
        sql('DELETE FROM intentos');
        correos.length = 0;
        assert.equal((await visitante.enviar('sesion', 'pedir_clave', { email: ejemplo.email })).ok, true);
        assert.equal(correos.length, 0);

        assert.equal((await new Visitante().enviar('sesion', 'login', ejemplo)).ok, true);
        assert.equal((await (await nuevoArbitro()).leer('sesion', 'yo')).usuario.ejemplo, false);
    });

    test('borrar la cuenta exige la contraseña, cierra la sesión y no afecta a los demás', async () => {
        const [ana, luis] = [await nuevoArbitro(), await nuevoArbitro()];
        await crearPartido(ana);
        const idLuis = await crearPartido(luis);

        assert.equal((await ana.enviar('perfil', 'borrar_cuenta', { clave: 'incorrecta' })).codigo, 422);
        assert.equal((await ana.enviar('perfil', 'borrar_cuenta', { clave: CLAVE })).ok, true);

        assert.equal((await ana.leer('partidos', 'listar')).codigo, 401);
        assert.equal((await ana.enviar('sesion', 'login', { email: ana.email, password: CLAVE })).codigo, 401);
        assert.equal((await luis.leer('partidos', `ver&id=${idLuis}`)).ok, true);
    });
});
