-- =====================================================================
-- Algo Plataforma — Pruebas negativas de integridad
-- Archivo: db/04_integrity_tests.sql
-- Cada bloque intenta una operación inválida y verifica que la BD la
-- rechaza. La salida esperada es "OK — ..." en todos los casos.
-- Ejecutar: psql -d algo_plataforma -f db/04_integrity_tests.sql
-- =====================================================================

\pset pager off
\echo 'Pruebas de integridad: todas deben responder OK'

-- T1. Email duplicado (UNIQUE)
DO $$
BEGIN
    INSERT INTO usuarios (nombre, email, password_hash, rol)
    VALUES ('Duplicado', 'alumno@utp.edu', crypt('x', gen_salt('bf')), 'alumno');
    RAISE NOTICE 'FALLO — se permitió un email duplicado';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — email duplicado rechazado: %', SQLERRM;
END $$;

-- T2. Formato de email inválido (CHECK)
DO $$
BEGIN
    INSERT INTO usuarios (nombre, email, password_hash, rol)
    VALUES ('Sin arroba', 'correo-invalido', crypt('x', gen_salt('bf')), 'alumno');
    RAISE NOTICE 'FALLO — se permitió un email inválido';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — email inválido rechazado: %', SQLERRM;
END $$;

-- T3. Rol fuera del dominio permitido (CHECK)
DO $$
BEGIN
    INSERT INTO usuarios (nombre, email, password_hash, rol)
    VALUES ('Admin', 'admin@utp.edu', crypt('x', gen_salt('bf')), 'admin');
    RAISE NOTICE 'FALLO — se permitió un rol inválido';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — rol inválido rechazado: %', SQLERRM;
END $$;

-- T4. Contraseña en texto plano (CHECK)
DO $$
BEGIN
    INSERT INTO usuarios (nombre, email, password_hash, rol)
    VALUES ('Plano', 'plano@utp.edu', 'utp1234', 'alumno');
    RAISE NOTICE 'FALLO — se permitió una contraseña sin hash';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — contraseña sin hash rechazada: %', SQLERRM;
END $$;

-- T5. Actividad con sección inexistente (FK)
DO $$
BEGIN
    INSERT INTO actividades
        (tipo, estado, titulo, seccion_id, instrucciones, ventana_inicio, ventana_fin, creado_por)
    VALUES
        ('tarea', 'borrador', 'Actividad huérfana', 999,
         'Sin sección', '2026-11-01', '2026-11-02', 1);
    RAISE NOTICE 'FALLO — se permitió una FK inexistente';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — sección inexistente rechazada: %', SQLERRM;
END $$;

-- T6. Sección asignada a un alumno en lugar de un docente (FK compuesta)
DO $$
BEGIN
    INSERT INTO secciones (codigo, horario, docente_id)
    VALUES ('Z9', 'Vie 10:00', 3); -- 3 es alumno
    RAISE NOTICE 'FALLO — se permitió un docente con rol alumno';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — sección con docente inválido rechazada: %', SQLERRM;
END $$;

-- T7. Matrícula de un docente (FK compuesta de rol)
DO $$
BEGIN
    INSERT INTO matriculas (usuario_id, seccion_id)
    VALUES (1, 1); -- usuario 1 es docente
    RAISE NOTICE 'FALLO — se permitió matricular a un docente';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — matrícula de docente rechazada: %', SQLERRM;
END $$;

-- T8. Entrega de un alumno no matriculado en la sección (trigger)
DO $$
BEGIN
    INSERT INTO entregas (actividad_id, alumno_id, codigo)
    VALUES (2, 5, 'Algoritmo X' || chr(10) || 'FinAlgoritmo'); -- Camila está en B2, no en A1
    RAISE NOTICE 'FALLO — se permitió entregar sin matrícula';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — entrega sin matrícula rechazada: %', SQLERRM;
END $$;

-- T9. Entrega a una actividad en borrador (trigger)
DO $$
BEGIN
    INSERT INTO entregas (actividad_id, alumno_id, codigo)
    VALUES (7, 3, 'Algoritmo X' || chr(10) || 'FinAlgoritmo');
    RAISE NOTICE 'FALLO — se permitió entregar una actividad en borrador';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — entrega a borrador rechazada: %', SQLERRM;
END $$;

-- T10. Segunda entrega del mismo alumno a la misma actividad (UNIQUE)
DO $$
BEGIN
    INSERT INTO entregas (actividad_id, alumno_id, codigo)
    VALUES (2, 3, 'Algoritmo repetido' || chr(10) || 'FinAlgoritmo');
    RAISE NOTICE 'FALLO — se permitió una entrega duplicada';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — entrega duplicada rechazada: %', SQLERRM;
END $$;

-- T11. Puntaje mayor al máximo del criterio (trigger)
DO $$
BEGIN
    UPDATE entrega_rubrica SET puntaje = 9 WHERE entrega_id = 1 AND criterio_id = 4;
    RAISE NOTICE 'FALLO — se permitió un puntaje mayor al máximo';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — puntaje fuera de rango rechazado: %', SQLERRM;
END $$;

-- T12. Criterio de otra actividad en el detalle (trigger)
DO $$
BEGIN
    INSERT INTO entrega_rubrica (entrega_id, criterio_id, puntaje)
    VALUES (1, 1, 5); -- entrega 1 es de la actividad 2; criterio 1 es de la actividad 1
    RAISE NOTICE 'FALLO — se permitió un criterio de otra actividad';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — criterio de otra actividad rechazado: %', SQLERRM;
END $$;

-- T13. Nota manual en una actividad con rúbrica (trigger)
DO $$
BEGIN
    INSERT INTO calificaciones (entrega_id, nota_manual, calificada_por)
    VALUES (3, 15, 1);
    RAISE NOTICE 'FALLO — se permitió nota manual con rúbrica';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — nota manual con rúbrica rechazada: %', SQLERRM;
END $$;

-- T14. Calificar sin completar todos los criterios (trigger)
DO $$
BEGIN
    INSERT INTO calificaciones (entrega_id, nota_manual, calificada_por)
    VALUES (8, NULL, 1); -- Ana: 0 de 3 criterios calificados
    RAISE NOTICE 'FALLO — se permitió calificar una rúbrica incompleta';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — rúbrica incompleta rechazada: %', SQLERRM;
END $$;

-- T15. Docente ajeno calificando una sección (trigger)
DO $$
BEGIN
    INSERT INTO calificaciones (entrega_id, nota_manual, calificada_por)
    VALUES (8, NULL, 2); -- docente 2 no es dueño de la sección B2
    RAISE NOTICE 'FALLO — se permitió calificar a un docente ajeno';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — docente ajeno rechazado: %', SQLERRM;
END $$;

-- T16. Nota fuera de 0-20 (CHECK)
DO $$
BEGIN
    INSERT INTO entregas (actividad_id, alumno_id, codigo)
    VALUES (6, 4, 'Algoritmo X' || chr(10) || 'FinAlgoritmo');
    INSERT INTO calificaciones (entrega_id, nota_manual, calificada_por)
    VALUES ((SELECT max(id) FROM entregas), 25, 1);
    RAISE NOTICE 'FALLO — se permitió una nota de 25';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — nota fuera de 0-20 rechazada: %', SQLERRM;
END $$;

-- T17. Tutor en modo evaluación (CHECK)
DO $$
BEGIN
    INSERT INTO consultas_tutor (usuario_id, seccion_id, modo, pregunta, respuesta)
    VALUES (3, 1, 'evaluacion', '¿Me ayudas en el examen?', 'No permitido');
    RAISE NOTICE 'FALLO — se permitió usar el tutor en evaluación';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — tutor en evaluación rechazado: %', SQLERRM;
END $$;

-- T18. Cita de una clase que no pertenece a la semana citada (FK compuesta)
DO $$
BEGIN
    INSERT INTO citas_tutor (consulta_id, semana_numero, clase_id, seccion_id, etiqueta)
    VALUES (1, 2, (SELECT id FROM clases WHERE semana_numero = 1 AND orden = 1), 1, '[S2-C1]');
    RAISE NOTICE 'FALLO — se permitió citar una clase de otra semana';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — cita incoherente rechazada: %', SQLERRM;
END $$;

-- T19. Eliminar una sección con actividades (FK RESTRICT)
DO $$
BEGIN
    DELETE FROM secciones WHERE id = 1;
    RAISE NOTICE 'FALLO — se permitió eliminar una sección con actividades';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — borrado de sección con actividades rechazado: %', SQLERRM;
END $$;

-- T20. Ventana de actividad con fin anterior al inicio (CHECK)
DO $$
BEGIN
    INSERT INTO actividades
        (tipo, estado, titulo, seccion_id, instrucciones, ventana_inicio, ventana_fin, creado_por)
    VALUES
        ('tarea', 'borrador', 'Ventana inválida', 1, 'X', '2026-11-10', '2026-11-01', 1);
    RAISE NOTICE 'FALLO — se permitió una ventana inválida';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — ventana inválida rechazada: %', SQLERRM;
END $$;

-- T21. Rúbrica que supera los 20 puntos en total (trigger)
DO $$
BEGIN
    INSERT INTO rubrica_criterios (actividad_id, nombre, max_puntos, orden)
    VALUES (2, 'Criterio extra', 1, 4);
    RAISE NOTICE 'FALLO — se permitió una rúbrica de más de 20 puntos';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — rúbrica con más de 20 puntos rechazada: %', SQLERRM;
END $$;

-- T22. Actividad creada por un alumno (FK compuesta de rol)
DO $$
BEGIN
    INSERT INTO actividades
        (tipo, estado, titulo, seccion_id, instrucciones, ventana_inicio, ventana_fin, creado_por)
    VALUES
        ('tarea', 'borrador', 'Actividad de alumno', 1, 'X', '2026-11-01', '2026-11-02', 3);
    RAISE NOTICE 'FALLO — se permitió que un alumno cree una actividad';
EXCEPTION WHEN others THEN
    RAISE NOTICE 'OK — autor alumno rechazado: %', SQLERRM;
END $$;
