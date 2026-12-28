<?php
/*
 * API de listas: todo lo que necesitan los desplegables de los formularios.
 *   GET catalogos.php?accion=todos
 * No hace falta sesión (el formulario de registro también la usa).
 */
require 'conexion.php';

if ($accion == 'todos') {
    responder([
        'ok'               => true,
        'categorias'       => filas('SELECT id_categoria, nombre FROM categorias ORDER BY orden'),
        'colegios'         => filas('SELECT id_colegio, nombre FROM colegios ORDER BY nombre'),
        'tiposIncidencia'  => filas('SELECT id_tipo, nombre FROM tipos_incidencia ORDER BY id_tipo'),
        'temas'            => filas('SELECT id_tema, numero_regla, nombre FROM temas_reglamento ORDER BY numero_regla'),
        'pruebas'          => filas('SELECT id_prueba, nombre, unidad, menor_es_mejor, descripcion FROM pruebas_fisicas WHERE id_usuario IS NULL ORDER BY id_prueba'),
        'competiciones'    => listaCompeticiones(),
        'roles'            => listaRoles(),
        'tiposEntrenamiento' => listaTiposEntrenamiento(),
        'sexos'            => listaSexos(),
        'limitePartidos'   => $config['app']['limite_partidos'],
        'limiteTests'      => $config['app']['limite_tests'],
        'diasPrueba'       => $config['app']['dias_prueba'],
        'temporada'        => temporadaActual(),
    ]);
}

responderError('Acción desconocida.');
