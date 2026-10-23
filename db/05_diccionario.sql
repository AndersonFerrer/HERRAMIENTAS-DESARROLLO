-- =====================================================================
-- Algo Plataforma — Generador del diccionario de datos
-- Archivo: db/05_diccionario.sql
-- Salida: filas Markdown listas para pegar en el informe.
-- Ejecutar: psql -d algo_plataforma -At -f db/05_diccionario.sql
-- =====================================================================

SELECT '| ' || x.tabla || ' | ' || x.campo || ' | ' || x.tipo || ' | ' ||
       x.tamano || ' | ' || x.clave || ' | ' || x.nulos || ' | ' ||
       x.descripcion || ' |'
FROM (
    SELECT
        c.relname                                        AS tabla,
        a.attnum,
        a.attname                                        AS campo,
        CASE t.typname
            WHEN 'varchar'     THEN 'varchar'
            WHEN 'bpchar'      THEN 'char'
            WHEN 'int8'        THEN 'bigint'
            WHEN 'int4'        THEN 'integer'
            WHEN 'int2'        THEN 'smallint'
            WHEN 'bool'        THEN 'boolean'
            WHEN 'timestamptz' THEN 'timestamptz'
            WHEN 'uuid'        THEN 'uuid'
            WHEN 'numeric'     THEN 'numeric'
            WHEN 'text'        THEN 'text'
            ELSE t.typname
        END                                              AS tipo,
        CASE
            WHEN ic.character_maximum_length IS NOT NULL
                THEN ic.character_maximum_length::text
            WHEN t.typname = 'numeric' AND ic.numeric_scale IS NOT NULL
                THEN ic.numeric_precision::text || ',' || ic.numeric_scale::text
            ELSE '—'
        END                                              AS tamano,
        CASE
            WHEN EXISTS (
                SELECT 1 FROM pg_constraint p
                WHERE p.conrelid = c.oid AND p.contype = 'p'
                  AND a.attnum = ANY (p.conkey)
            ) AND EXISTS (
                SELECT 1 FROM pg_constraint f
                WHERE f.conrelid = c.oid AND f.contype = 'f'
                  AND a.attnum = ANY (f.conkey)
            ) THEN 'PK, FK'
            WHEN EXISTS (
                SELECT 1 FROM pg_constraint p
                WHERE p.conrelid = c.oid AND p.contype = 'p'
                  AND a.attnum = ANY (p.conkey)
            ) THEN 'PK'
            WHEN EXISTS (
                SELECT 1 FROM pg_constraint f
                WHERE f.conrelid = c.oid AND f.contype = 'f'
                  AND a.attnum = ANY (f.conkey)
            ) THEN 'FK'
            ELSE '—'
        END                                              AS clave,
        CASE WHEN a.attnotnull THEN 'NO' ELSE 'SÍ' END   AS nulos,
        COALESCE(col_description(c.oid, a.attnum), '')   AS descripcion
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
    JOIN pg_type t ON t.oid = a.atttypid
    JOIN information_schema.columns ic
      ON ic.table_schema = 'public' AND ic.table_name = c.relname AND ic.column_name = a.attname
    WHERE n.nspname = 'public' AND c.relkind = 'r'
) x
ORDER BY x.tabla, x.attnum;

-- Resumen de filas por tabla (para la sección de datos de prueba)
SELECT '| ' || t.tabla || ' | ' || t.filas || ' |'
FROM (
    SELECT 'usuarios' AS tabla, count(*) AS filas FROM usuarios
    UNION ALL SELECT 'secciones', count(*) FROM secciones
    UNION ALL SELECT 'matriculas', count(*) FROM matriculas
    UNION ALL SELECT 'semanas', count(*) FROM semanas
    UNION ALL SELECT 'clases', count(*) FROM clases
    UNION ALL SELECT 'materiales_clase', count(*) FROM materiales_clase
    UNION ALL SELECT 'actividades', count(*) FROM actividades
    UNION ALL SELECT 'rubrica_criterios', count(*) FROM rubrica_criterios
    UNION ALL SELECT 'entregas', count(*) FROM entregas
    UNION ALL SELECT 'calificaciones', count(*) FROM calificaciones
    UNION ALL SELECT 'entrega_rubrica', count(*) FROM entrega_rubrica
    UNION ALL SELECT 'incidencias_visibilidad', count(*) FROM incidencias_visibilidad
    UNION ALL SELECT 'sesiones', count(*) FROM sesiones
    UNION ALL SELECT 'consultas_tutor', count(*) FROM consultas_tutor
    UNION ALL SELECT 'citas_tutor', count(*) FROM citas_tutor
) t
ORDER BY t.tabla;
