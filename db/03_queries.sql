-- =====================================================================
-- Algo Plataforma — Consultas SQL de demostración
-- Archivo: db/03_queries.sql
-- Ejecutar: psql -d algo_plataforma -f db/03_queries.sql
-- =====================================================================

\pset pager off

-- ---------------------------------------------------------------------
-- Q1. Inicio de sesión: verificación de credenciales con hash bcrypt
-- ---------------------------------------------------------------------
\echo 'Q1. Inicio de sesión (alumno@utp.edu / utp1234)'
SELECT u.id, u.nombre, u.email, u.rol
FROM usuarios u
WHERE u.email = 'alumno@utp.edu'
  AND u.activo
  AND u.password_hash = crypt('utp1234', u.password_hash);

-- ---------------------------------------------------------------------
-- Q2. Secciones del docente con cantidad de alumnos activos
-- ---------------------------------------------------------------------
\echo 'Q2. Secciones del docente Anderson Ferrer'
SELECT s.codigo,
       s.horario,
       u.nombre AS docente,
       count(m.usuario_id) FILTER (WHERE m.estado = 'activo') AS alumnos_activos
FROM secciones s
JOIN usuarios u ON u.id = s.docente_id
LEFT JOIN matriculas m ON m.seccion_id = s.id
WHERE s.docente_id = (SELECT id FROM usuarios WHERE email = 'docente@utp.edu')
GROUP BY s.id, s.codigo, s.horario, u.nombre
ORDER BY s.codigo;

-- ---------------------------------------------------------------------
-- Q3. Contenido de la semana 1 para la sección A1
-- ---------------------------------------------------------------------
\echo 'Q3. Semana 1 — material de la sección A1'
SELECT c.semana_numero,
       c.orden AS clase,
       c.titulo AS clase_titulo,
       mc.orden AS bloque,
       mc.titulo AS material,
       left(mc.cuerpo, 60) || '...' AS extracto
FROM clases c
JOIN materiales_clase mc ON mc.clase_id = c.id
JOIN secciones s ON s.id = mc.seccion_id
WHERE c.semana_numero = 1 AND s.codigo = 'A1'
ORDER BY c.orden, mc.orden;

-- ---------------------------------------------------------------------
-- Q4. Actividades visibles para Valeria Quispe (matrícula activa)
-- ---------------------------------------------------------------------
\echo 'Q4. Actividades visibles para Valeria (A1)'
SELECT a.tipo,
       a.titulo,
       a.estado,
       a.ventana_inicio::date AS desde,
       a.ventana_fin::date    AS hasta,
       a.duracion_min
FROM actividades a
JOIN matriculas m ON m.seccion_id = a.seccion_id AND m.estado = 'activo'
JOIN usuarios u ON u.id = m.usuario_id
WHERE u.email = 'alumno@utp.edu'
  AND a.estado IN ('publicada', 'cerrada')
ORDER BY a.ventana_fin, a.titulo;

-- ---------------------------------------------------------------------
-- Q5. Rúbrica de la Tarea 1 con el total máximo
-- ---------------------------------------------------------------------
\echo 'Q5. Rúbrica de la actividad 2'
SELECT r.orden, r.nombre, r.max_puntos,
       sum(r.max_puntos) OVER () AS total_max
FROM rubrica_criterios r
WHERE r.actividad_id = 2
ORDER BY r.orden;

-- ---------------------------------------------------------------------
-- Q6. Entregas y nota final de la Tarea 1 (vista derivada)
-- ---------------------------------------------------------------------
\echo 'Q6. Entregas y notas de la Tarea 1'
SELECT v.alumno,
       v.entregado_en::date AS fecha,
       v.es_tardia,
       v.criterios_calificados || '/' || v.criterios AS rubrica,
       v.nota_final
FROM v_notas_entregas v
WHERE v.actividad_id = 2
ORDER BY v.entregado_en;

-- ---------------------------------------------------------------------
-- Q7. Entregas pendientes de revisión (sin calificación)
-- ---------------------------------------------------------------------
\echo 'Q7. Entregas pendientes de revisión'
SELECT a.titulo AS actividad,
       u.nombre AS alumno,
       e.entregado_en::date AS fecha,
       (e.entregado_en > a.ventana_fin) AS tardia
FROM entregas e
JOIN actividades a ON a.id = e.actividad_id
JOIN usuarios u ON u.id = e.alumno_id
LEFT JOIN calificaciones c ON c.entrega_id = e.id
WHERE c.entrega_id IS NULL
ORDER BY e.entregado_en;

-- ---------------------------------------------------------------------
-- Q8. Libreta de notas de la sección A1 (promedio por alumno)
-- ---------------------------------------------------------------------
\echo 'Q8. Libreta de notas — sección A1'
SELECT u.nombre AS alumno,
       count(v.entrega_id) AS entregas,
       count(v.nota_final) AS calificadas,
       round(avg(v.nota_final), 2) AS promedio
FROM matriculas m
JOIN usuarios u ON u.id = m.usuario_id
LEFT JOIN v_notas_entregas v
       ON v.alumno_id = u.id AND v.seccion_id = m.seccion_id
WHERE m.seccion_id = 1 AND m.estado = 'activo'
GROUP BY u.id, u.nombre
ORDER BY promedio DESC NULLS LAST, u.nombre;

-- ---------------------------------------------------------------------
-- Q9. Promedio y cantidad de calificadas por actividad
-- ---------------------------------------------------------------------
\echo 'Q9. Rendimiento por actividad'
SELECT a.titulo,
       count(e.id) AS entregas,
       count(v.nota_final) AS calificadas,
       round(avg(v.nota_final), 2) AS promedio
FROM actividades a
LEFT JOIN entregas e ON e.actividad_id = a.id
LEFT JOIN v_notas_entregas v ON v.entrega_id = e.id
WHERE a.estado <> 'borrador'
GROUP BY a.id, a.titulo
ORDER BY a.id;

-- ---------------------------------------------------------------------
-- Q10. Entregas tardías (después de la ventana)
-- ---------------------------------------------------------------------
\echo 'Q10. Entregas tardías'
SELECT v.actividad, v.alumno, v.entregado_en, v.ventana_fin
FROM v_notas_entregas v
WHERE v.es_tardia
ORDER BY v.entregado_en;

-- ---------------------------------------------------------------------
-- Q11. Incidencias de visibilidad durante exámenes
-- ---------------------------------------------------------------------
\echo 'Q11. Incidencias de visibilidad en exámenes'
SELECT a.titulo AS examen,
       u.nombre AS alumno,
       i.tipo,
       i.ocurrido_en
FROM incidencias_visibilidad i
JOIN entregas e ON e.id = i.entrega_id
JOIN actividades a ON a.id = e.actividad_id
JOIN usuarios u ON u.id = e.alumno_id
ORDER BY a.titulo, u.nombre, i.ocurrido_en;

-- ---------------------------------------------------------------------
-- Q12. Consultas al tutor con sus citas (toda respuesta cita fuentes)
-- ---------------------------------------------------------------------
\echo 'Q12. Consultas al tutor y sus citas'
SELECT c.id,
       u.nombre AS alumno,
       c.modo,
       c.pregunta,
       count(ci.id) AS citas,
       string_agg(ci.etiqueta, ', ' ORDER BY ci.id) AS referencias
FROM consultas_tutor c
JOIN usuarios u ON u.id = c.usuario_id
JOIN citas_tutor ci ON ci.consulta_id = c.id
GROUP BY c.id, u.nombre, c.modo, c.pregunta
ORDER BY c.id;

-- ---------------------------------------------------------------------
-- Q13. Integridad de rúbricas: criterios calificados vs. definidos
-- ---------------------------------------------------------------------
\echo 'Q13. Verificación de rúbricas completas'
SELECT v.actividad,
       v.alumno,
       v.criterios_calificados || '/' || v.criterios AS avance,
       v.puntos_rubrica,
       v.nota_final,
       (v.criterios_calificados = v.criterios) AS rubrica_completa
FROM v_notas_entregas v
WHERE v.criterios > 0
ORDER BY v.entrega_id;

-- ---------------------------------------------------------------------
-- Q14. Alumnos matriculados en más de una sección (relación N:M)
-- ---------------------------------------------------------------------
\echo 'Q14. Alumnos en más de una sección'
SELECT u.nombre,
       count(*) AS secciones,
       string_agg(s.codigo, ', ' ORDER BY s.codigo) AS codigos
FROM matriculas m
JOIN usuarios u ON u.id = m.usuario_id
JOIN secciones s ON s.id = m.seccion_id
WHERE m.estado = 'activo'
GROUP BY u.id, u.nombre
HAVING count(*) > 1;

-- ---------------------------------------------------------------------
-- Q15. Cantidad de material por sección y por semana
-- ---------------------------------------------------------------------
\echo 'Q15. Material por sección'
SELECT s.codigo,
       count(*) AS bloques,
       count(DISTINCT c.semana_numero) AS semanas_cubiertas
FROM materiales_clase mc
JOIN secciones s ON s.id = mc.seccion_id
JOIN clases c ON c.id = mc.clase_id
GROUP BY s.codigo
ORDER BY s.codigo;

-- ---------------------------------------------------------------------
-- Q16. Consistencia: toda entrega corresponde a una matrícula activa
-- ---------------------------------------------------------------------
\echo 'Q16. Consistencia entrega ↔ matrícula (debe ser 0)'
SELECT count(*) AS inconsistencias
FROM entregas e
JOIN actividades a ON a.id = e.actividad_id
LEFT JOIN matriculas m
       ON m.usuario_id = e.alumno_id
      AND m.seccion_id = a.seccion_id
      AND m.estado = 'activo'
WHERE m.usuario_id IS NULL;

-- ---------------------------------------------------------------------
-- Q17. Sesiones vigentes
-- ---------------------------------------------------------------------
\echo 'Q17. Sesiones vigentes'
SELECT u.nombre, u.rol, s.creada_en, s.expira_en
FROM sesiones s
JOIN usuarios u ON u.id = s.usuario_id
WHERE s.cerrada_en IS NULL AND s.expira_en > now()
ORDER BY s.expira_en;
