/*
 * Pruebas de la API. Hacen peticiones HTTP de verdad y miran lo que contesta, como haría el navegador.
 *
 *   node --test pruebas/api.test.mjs
 *
 * Con XAMPP no hay que preparar nada: arranca su propio MySQL temporal (ver entorno.mjs).
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, parar, sql, nuevoArbitro, nuevoArbitroGratuito, Visitante, CLAVE } from './entorno.mjs';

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


describe('Permisos', () => {
    test('sin sesión no se puede leer nada privado', async () => {
        const visitante = new Visitante();
        for (const [archivo, accion] of [['partidos', 'listar'], ['partidos', 'ver&id=1'], ['tests', 'historial'],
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
            ['notas', 'a'.repeat(2001)]];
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
        const mal = await arbitro.enviar('perfil', 'cambiar_clave', { actual: 'incorrecta', nueva });
        assert.equal(mal.codigo, 422);
        assert.equal((await arbitro.enviar('perfil', 'cambiar_clave', { actual: CLAVE, nueva })).ok, true);

        const visitante = new Visitante();
        assert.equal((await visitante.enviar('sesion', 'login', { email: arbitro.email, password: CLAVE })).codigo, 401);
        assert.equal((await visitante.enviar('sesion', 'login', { email: arbitro.email, password: nueva })).ok, true);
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
