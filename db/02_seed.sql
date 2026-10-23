-- =====================================================================
-- Algo Plataforma — Datos de prueba
-- Archivo: db/02_seed.sql
-- Ejecutar después de 01_schema.sql:
--   psql -d algo_plataforma -v ON_ERROR_STOP=1 -f db/02_seed.sql
-- Contraseña de todos los usuarios de prueba: utp1234
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- Usuarios (2 docentes, 6 alumnos)
-- ---------------------------------------------------------------------
INSERT INTO usuarios (id, nombre, email, password_hash, rol) VALUES
    (1, 'Prof. Anderson Ferrer', 'docente@utp.edu',       crypt('utp1234', gen_salt('bf', 8)), 'docente'),
    (2, 'Prof. Lucía Ramos',     'lucia.ramos@utp.edu',   crypt('utp1234', gen_salt('bf', 8)), 'docente'),
    (3, 'Valeria Quispe',        'alumno@utp.edu',        crypt('utp1234', gen_salt('bf', 8)), 'alumno'),
    (4, 'Diego Huamán',          'diego.human@utp.edu',   crypt('utp1234', gen_salt('bf', 8)), 'alumno'),
    (5, 'Camila Rojas',          'camila.rojas@utp.edu',  crypt('utp1234', gen_salt('bf', 8)), 'alumno'),
    (6, 'Mateo Salazar',         'mateo.salazar@utp.edu', crypt('utp1234', gen_salt('bf', 8)), 'alumno'),
    (7, 'Ana Torres',            'ana.torres@utp.edu',    crypt('utp1234', gen_salt('bf', 8)), 'alumno'),
    (8, 'Luis Paredes',          'luis.paredes@utp.edu',  crypt('utp1234', gen_salt('bf', 8)), 'alumno');

-- ---------------------------------------------------------------------
-- Secciones y matrículas
-- ---------------------------------------------------------------------
INSERT INTO secciones (id, codigo, horario, docente_id) VALUES
    (1, 'A1', 'Lun/Mié 08:00', 1),
    (2, 'B2', 'Mar/Jue 19:00', 1),
    (3, 'C3', 'Sáb 09:00',     2);

INSERT INTO matriculas (usuario_id, seccion_id, estado, matriculado_en) VALUES
    (3, 1, 'activo',   '2026-08-20 09:00:00-05'),
    (4, 1, 'activo',   '2026-08-20 09:05:00-05'),
    (6, 1, 'activo',   '2026-08-20 09:10:00-05'),
    (4, 2, 'retirado', '2026-08-21 10:00:00-05'),
    (5, 2, 'activo',   '2026-08-21 10:05:00-05'),
    (6, 2, 'activo',   '2026-08-21 10:10:00-05'),
    (7, 2, 'activo',   '2026-08-21 10:15:00-05'),
    (8, 3, 'activo',   '2026-08-22 11:00:00-05');

-- ---------------------------------------------------------------------
-- 18 semanas del curso
-- ---------------------------------------------------------------------
INSERT INTO semanas (numero, titulo, descripcion) VALUES
    (1,  'Algoritmia y pensamiento computacional', 'Entradas, proceso y salidas.'),
    (2,  'Secuencias, variables y E/S',            'Variables, lectura y escritura en pseudocódigo.'),
    (3,  'Condicionales Si/SiNo',                  'Estructuras condicionales simples y dobles.'),
    (4,  'Condicionales anidados y Según',         NULL),
    (5,  'Bucles Mientras y Repetir',              NULL),
    (6,  'Bucle Para y contadores',                NULL),
    (7,  'Arreglos unidimensionales',              NULL),
    (8,  'Arreglos bidimensionales',               NULL),
    (9,  'Cadenas de caracteres',                  NULL),
    (10, 'Subalgoritmos: funciones',               NULL),
    (11, 'Subalgoritmos: procedimientos',          NULL),
    (12, 'Recursividad introductoria',             NULL),
    (13, 'Ordenamiento burbuja',                   NULL),
    (14, 'Búsqueda lineal y binaria',              NULL),
    (15, 'Registros y estructuras',                NULL),
    (16, 'Archivos y persistencia',                NULL),
    (17, 'Proyecto integrador I',                  NULL),
    (18, 'Proyecto integrador II / Repaso',        NULL);

-- ---------------------------------------------------------------------
-- Dos clases por semana (36 clases)
-- ---------------------------------------------------------------------
INSERT INTO clases (semana_numero, titulo, orden)
SELECT s.numero,
       CASE
           WHEN s.numero = 1 THEN 'Clase 1 — Fundamentos'
           WHEN s.numero = 2 THEN 'Clase 1 — Pseudocódigo PSeInt'
           WHEN s.numero = 3 THEN 'Clase 1 — Ejercicios guiados'
           ELSE 'Clase 1 — Fundamentos'
       END,
       1
FROM semanas s
UNION ALL
SELECT s.numero, 'Clase 2 — Práctica dirigida', 2
FROM semanas s
ORDER BY 1, 3;

-- ---------------------------------------------------------------------
-- Material por clase y sección (117 bloques = 39 bloques x 3 secciones)
-- ---------------------------------------------------------------------
INSERT INTO materiales_clase (clase_id, seccion_id, titulo, resumen, orden, cuerpo, actualizado_por)
SELECT c.id,
       sec.id,
       'Qué estudiar',
       'Núcleo de la semana ' || c.semana_numero || '.',
       1,
       CASE
           WHEN c.semana_numero <= 3 THEN
               'Contenido autorizado de la semana ' || c.semana_numero || '. ' ||
               'Define entradas, proceso y salidas antes de codificar. ' ||
               'Todo ejemplo usa el perfil PSeInt del curso: Algoritmo/FinAlgoritmo, ' ||
               'Escribir, Leer, Si/FinSi, Mientras/FinMientras, Para/FinPara.'
           ELSE
               'Contenido resumido de la semana ' || c.semana_numero || ': ' || s.titulo || '. ' ||
               'Consultar el material autorizado en clase.'
       END,
       CASE WHEN sec.id = 3 THEN 2 ELSE 1 END
FROM clases c
JOIN semanas s ON s.numero = c.semana_numero
CROSS JOIN secciones sec;

INSERT INTO materiales_clase (clase_id, seccion_id, titulo, resumen, orden, cuerpo, actualizado_por)
SELECT c.id,
       sec.id,
       'Ejemplo ejecutable',
       'Pseudocódigo listo para el editor.',
       2,
       'Algoritmo S' || c.semana_numero || '_Ejemplo' || chr(10) ||
       '  Escribir "Semana ' || c.semana_numero || '"' || chr(10) ||
       'FinAlgoritmo',
       CASE WHEN sec.id = 3 THEN 2 ELSE 1 END
FROM clases c
CROSS JOIN secciones sec
WHERE c.semana_numero <= 3 AND c.orden = 1;

-- ---------------------------------------------------------------------
-- Actividades (prácticas, tareas y exámenes)
-- ---------------------------------------------------------------------
INSERT INTO actividades
    (id, tipo, estado, titulo, seccion_id, instrucciones,
     ventana_inicio, ventana_fin, duracion_min, creado_por, creado_en, actualizado_en)
VALUES
    (1, 'practica', 'publicada', 'Práctica libre: promedios', 1,
     'Lee 3 notas y escribe el promedio. Usa Escribir y Leer.',
     '2026-10-01 00:00:00-05', '2026-12-31 23:59:59-05', NULL, 1,
     '2026-09-28 10:00:00-05', '2026-09-28 10:00:00-05'),

    (2, 'tarea', 'publicada', 'Tarea 1: condicionales', 1,
     'Determina si un número es par o impar y repórtalo con Escribir.',
     '2026-10-06 00:00:00-05', '2026-10-20 23:59:59-05', 60, 1,
     '2026-10-01 09:00:00-05', '2026-10-01 09:00:00-05'),

    (3, 'examen', 'publicada', 'Examen parcial: secuencias + condicionales', 1,
     'Sin tutor. El editor registra la entrega y las incidencias de visibilidad.',
     '2026-10-13 14:00:00-05', '2026-10-13 16:00:00-05', 90, 1,
     '2026-10-05 08:30:00-05', '2026-10-05 08:30:00-05'),

    (4, 'tarea', 'publicada', 'Tarea 1: condicionales (sección B2)', 2,
     'Determina si un número es par o impar y repórtalo con Escribir.',
     '2026-10-07 00:00:00-05', '2026-10-21 23:59:59-05', 60, 1,
     '2026-10-01 09:10:00-05', '2026-10-01 09:10:00-05'),

    (5, 'examen', 'cerrada', 'Examen parcial B2', 2,
     'Sin tutor. El editor registra la entrega y las incidencias de visibilidad.',
     '2026-10-14 19:00:00-05', '2026-10-14 21:00:00-05', 90, 1,
     '2026-10-05 08:40:00-05', '2026-10-14 21:00:00-05'),

    (6, 'tarea', 'publicada', 'Tarea 3: subalgoritmos', 1,
     'Escribe una función que reciba dos números y devuelva el mayor. Sin rúbrica: nota directa 0-20.',
     '2026-10-15 00:00:00-05', '2026-10-29 23:59:59-05', NULL, 1,
     '2026-10-10 11:00:00-05', '2026-10-10 11:00:00-05'),

    (7, 'tarea', 'borrador', 'Tarea 4: bucles', 1,
     'Suma los primeros N números con un bucle Para.',
     '2026-11-03 00:00:00-05', '2026-11-17 23:59:59-05', 45, 1,
     '2026-10-20 16:00:00-05', '2026-10-20 16:00:00-05');

-- ---------------------------------------------------------------------
-- Rúbricas (20 puntos por actividad)
-- ---------------------------------------------------------------------
INSERT INTO rubrica_criterios (id, actividad_id, nombre, descripcion, max_puntos, orden) VALUES
    (1,  1, 'Entradas con Leer',                 'Usa Leer para las tres notas.',                 7, 1),
    (2,  1, 'Cálculo correcto',                  'El promedio corresponde a la suma dividida.',    7, 2),
    (3,  1, 'Salida con Escribir',               'Muestra el resultado con Escribir.',            6, 3),
    (4,  2, 'Condición par/impar',               'La condición matemática es correcta.',           8, 1),
    (5,  2, 'Casos borde (cero, negativos)',     'Contempla cero y números negativos.',            6, 2),
    (6,  2, 'Legibilidad PSeInt',                'Sangría, nombres y estructura claros.',          6, 3),
    (7,  3, 'Entradas y salidas',                'Lee y escribe lo solicitado.',                   5, 1),
    (8,  3, 'Lógica secuencial',                 'La secuencia de pasos resuelve el problema.',    7, 2),
    (9,  3, 'Condicionales',                     'Aplica Si/SiNo correctamente.',                  8, 3),
    (10, 4, 'Entradas con Leer',                 'Usa Leer para el número evaluado.',              7, 1),
    (11, 4, 'Condición par/impar',               'La condición matemática es correcta.',           8, 2),
    (12, 4, 'Legibilidad PSeInt',                'Sangría, nombres y estructura claros.',          5, 3),
    (13, 5, 'Entradas y salidas',                'Lee y escribe lo solicitado.',                   5, 1),
    (14, 5, 'Lógica secuencial',                 'La secuencia de pasos resuelve el problema.',    7, 2),
    (15, 5, 'Condicionales',                     'Aplica Si/SiNo correctamente.',                  8, 3);

-- ---------------------------------------------------------------------
-- Entregas
-- ---------------------------------------------------------------------
INSERT INTO entregas (id, actividad_id, alumno_id, codigo, entregado_en) VALUES
    (1, 2, 3, 'Algoritmo ParImpar' || chr(10) || '  Leer n' || chr(10) ||
              '  Si n MOD 2 = 0 Entonces' || chr(10) ||
              '    Escribir "Par"' || chr(10) ||
              '  SiNo' || chr(10) ||
              '    Escribir "Impar"' || chr(10) || '  FinSi' || chr(10) || 'FinAlgoritmo',
     '2026-10-18 10:15:00-05'),

    (2, 2, 4, 'Algoritmo ParImpar' || chr(10) || '  Leer n' || chr(10) ||
              '  Si n MOD 2 = 0 Entonces' || chr(10) ||
              '    Escribir "Par"' || chr(10) ||
              '  SiNo' || chr(10) ||
              '    Escribir "Impar"' || chr(10) || '  FinSi' || chr(10) || 'FinAlgoritmo',
     '2026-10-20 23:58:00-05'),

    (3, 2, 6, 'Algoritmo ParImpar' || chr(10) || '  Leer n' || chr(10) ||
              '  Si n MOD 2 = 0 Entonces' || chr(10) ||
              '    Escribir "Par"' || chr(10) ||
              '  SiNo Escribir "Impar"' || chr(10) || '  FinSi' || chr(10) || 'FinAlgoritmo',
     '2026-10-21 09:00:00-05'),

    (4, 3, 3, 'Algoritmo Examen' || chr(10) || '  Leer a, b' || chr(10) ||
              '  Si a > b Entonces' || chr(10) ||
              '    Escribir a' || chr(10) ||
              '  SiNo' || chr(10) ||
              '    Escribir b' || chr(10) || '  FinSi' || chr(10) || 'FinAlgoritmo',
     '2026-10-13 16:02:00-05'),

    (5, 3, 6, 'Algoritmo Examen' || chr(10) || '  Leer a, b' || chr(10) ||
              '  Si a > b Entonces' || chr(10) ||
              '    Escribir a' || chr(10) ||
              '  SiNo' || chr(10) ||
              '    Escribir b' || chr(10) || '  FinSi' || chr(10) || 'FinAlgoritmo',
     '2026-10-13 15:40:00-05'),

    (6, 6, 3, 'Funcion mayor(a, b)' || chr(10) ||
              '  Si a > b Entonces' || chr(10) ||
              '    Retornar a' || chr(10) ||
              '  SiNo' || chr(10) ||
              '    Retornar b' || chr(10) || '  FinSi' || chr(10) || 'FinFuncion',
     '2026-10-20 12:00:00-05'),

    (7, 4, 5, 'Algoritmo ParImpar' || chr(10) || '  Leer n' || chr(10) ||
              '  Si n MOD 2 = 0 Entonces' || chr(10) ||
              '    Escribir "Par"' || chr(10) ||
              '  SiNo' || chr(10) ||
              '    Escribir "Impar"' || chr(10) || '  FinSi' || chr(10) || 'FinAlgoritmo',
     '2026-10-19 20:00:00-05'),

    (8, 4, 7, 'Algoritmo ParImpar' || chr(10) || '  Leer n' || chr(10) ||
              '  Si n MOD 2 = 0 Entonces' || chr(10) ||
              '    Escribir "Par"' || chr(10) ||
              '  SiNo' || chr(10) ||
              '    Escribir "Impar"' || chr(10) || '  FinSi' || chr(10) || 'FinAlgoritmo',
     '2026-10-21 18:00:00-05'),

    (9, 4, 6, 'Algoritmo ParImpar' || chr(10) || '  Leer n' || chr(10) ||
              '  Si n MOD 2 = 0 Entonces' || chr(10) ||
              '    Escribir "Par"' || chr(10) ||
              '  SiNo' || chr(10) ||
              '    Escribir "Impar"' || chr(10) || '  FinSi' || chr(10) || 'FinAlgoritmo',
     '2026-10-21 22:30:00-05'),

    (10, 5, 5, 'Algoritmo ExamenB2' || chr(10) || '  Leer a, b' || chr(10) ||
               '  Si a > b Entonces' || chr(10) ||
               '    Escribir a' || chr(10) ||
               '  SiNo' || chr(10) ||
               '    Escribir b' || chr(10) || '  FinSi' || chr(10) || 'FinAlgoritmo',
     '2026-10-14 20:30:00-05');

-- ---------------------------------------------------------------------
-- Detalle de rúbrica (se inserta antes de la calificación)
-- ---------------------------------------------------------------------
INSERT INTO entrega_rubrica (entrega_id, criterio_id, puntaje) VALUES
    (1, 4, 7), (1, 5, 6), (1, 6, 6),          -- Valeria  -> 19
    (2, 4, 6), (2, 5, 4), (2, 6, 4),          -- Diego    -> 14
    (4, 7, 5), (4, 8, 7), (4, 9, 6),          -- Valeria  -> 18 (examen)
    (5, 7, 4), (5, 8, 5), (5, 9, 8),          -- Mateo    -> 17 (examen)
    (7, 10, 7), (7, 11, 6), (7, 12, 5),       -- Camila   -> 18 (B2)
    (10, 13, 5), (10, 14, 7), (10, 15, 7);    -- Camila   -> 19 (examen B2)

-- ---------------------------------------------------------------------
-- Calificaciones (una por entrega; 1:1)
-- ---------------------------------------------------------------------
INSERT INTO calificaciones (entrega_id, nota_manual, feedback, calificada_por, calificada_en) VALUES
    (1, NULL, 'Buen manejo de condicionales; cuida el caso cero.', 1, '2026-10-19 09:00:00-05'),
    (2, NULL, 'Reforzar casos borde y la sangría del pseudocódigo.', 1, '2026-10-21 08:00:00-05'),
    (4, NULL, 'Examen con incidencias de visibilidad; revisar con el alumno.', 1, '2026-10-14 10:00:00-05'),
    (5, NULL, 'Correcto en lógica y condicionales.', 1, '2026-10-14 10:10:00-05'),
    (6, 15.50, 'Subalgoritmo bien estructurado; falta validar el caso de números iguales.', 1, '2026-10-21 11:00:00-05'),
    (7, NULL, 'Buen trabajo en la sección B2.', 1, '2026-10-20 09:00:00-05'),
    (10, NULL, 'Examen cerrado: nota registrada.', 1, '2026-10-15 09:00:00-05');

-- ---------------------------------------------------------------------
-- Incidencias de visibilidad en exámenes
-- ---------------------------------------------------------------------
INSERT INTO incidencias_visibilidad (entrega_id, tipo, ocurrido_en) VALUES
    (4, 'blur',     '2026-10-13 15:10:00-05'),
    (4, 'tab_hide', '2026-10-13 15:35:00-05'),
    (5, 'blur',     '2026-10-13 15:02:00-05');

-- ---------------------------------------------------------------------
-- Sesiones
-- ---------------------------------------------------------------------
INSERT INTO sesiones (token, usuario_id, creada_en, expira_en, cerrada_en) VALUES
    ('11111111-1111-4111-8111-111111111111', 3, '2026-10-22 08:00:00-05', '2026-10-29 08:00:00-05', NULL),
    ('22222222-2222-4222-8222-222222222222', 1, '2026-10-22 09:00:00-05', '2026-10-29 09:00:00-05', NULL),
    ('33333333-3333-4333-8333-333333333333', 4, '2026-10-01 08:00:00-05', '2026-10-02 08:00:00-05', '2026-10-01 12:00:00-05');

-- ---------------------------------------------------------------------
-- Consultas al tutor y sus citas
-- ---------------------------------------------------------------------
INSERT INTO consultas_tutor
    (id, usuario_id, seccion_id, clase_id, modo, pregunta, respuesta, creada_en)
VALUES
    (1, 3, 1,
     (SELECT id FROM clases WHERE semana_numero = 1 AND orden = 1),
     'estudio',
     '¿Qué es un algoritmo?',
     'Un algoritmo es una secuencia finita y ordenada de pasos que transforma entradas en salidas. En la semana 1 se trabaja entradas, proceso y salidas [S1-C1].',
     '2026-10-08 10:05:00-05'),

    (2, 3, 1,
     (SELECT id FROM clases WHERE semana_numero = 2 AND orden = 1),
     'practica',
     '¿Cómo leo tres notas con Leer?',
     'Declara tres variables y usa Leer una por una; luego calcula el promedio y muéstralo con Escribir [S2-C1].',
     '2026-10-12 16:20:00-05'),

    (3, 5, 2,
     (SELECT id FROM clases WHERE semana_numero = 3 AND orden = 1),
     'estudio',
     '¿Cuándo uso SiNo?',
     'Usa SiNo cuando hay dos caminos excluyentes: una condición y su alternativa. La semana 3 cubre condicionales simples y dobles [S3-C1].',
     '2026-10-09 19:30:00-05');

INSERT INTO citas_tutor (consulta_id, semana_numero, clase_id, seccion_id, etiqueta) VALUES
    (1, 1, (SELECT id FROM clases WHERE semana_numero = 1 AND orden = 1), 1, '[S1-C1]'),
    (1, 1, (SELECT id FROM clases WHERE semana_numero = 1 AND orden = 2), 1, '[S1-C2]'),
    (2, 2, (SELECT id FROM clases WHERE semana_numero = 2 AND orden = 1), 1, '[S2-C1]'),
    (3, 3, (SELECT id FROM clases WHERE semana_numero = 3 AND orden = 1), 2, '[S3-C1]');

-- ---------------------------------------------------------------------
-- Sincronizar secuencias de identidad tras insertar IDs explícitos
-- ---------------------------------------------------------------------
SELECT setval(pg_get_serial_sequence('usuarios', 'id'), (SELECT max(id) FROM usuarios));
SELECT setval(pg_get_serial_sequence('secciones', 'id'), (SELECT max(id) FROM secciones));
SELECT setval(pg_get_serial_sequence('clases', 'id'), (SELECT max(id) FROM clases));
SELECT setval(pg_get_serial_sequence('materiales_clase', 'id'), (SELECT max(id) FROM materiales_clase));
SELECT setval(pg_get_serial_sequence('actividades', 'id'), (SELECT max(id) FROM actividades));
SELECT setval(pg_get_serial_sequence('rubrica_criterios', 'id'), (SELECT max(id) FROM rubrica_criterios));
SELECT setval(pg_get_serial_sequence('entregas', 'id'), (SELECT max(id) FROM entregas));
SELECT setval(pg_get_serial_sequence('incidencias_visibilidad', 'id'), (SELECT max(id) FROM incidencias_visibilidad));
SELECT setval(pg_get_serial_sequence('consultas_tutor', 'id'), (SELECT max(id) FROM consultas_tutor));
SELECT setval(pg_get_serial_sequence('citas_tutor', 'id'), (SELECT max(id) FROM citas_tutor));

COMMIT;
