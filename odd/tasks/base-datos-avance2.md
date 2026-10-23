# Feature: Base de datos — Avance 2 (Plataforma Principios de Algoritmos)

Branch: trabajo actual (sin commits nuevos) · Entrega: PostgreSQL 17 local (`algo_plataforma`) · Runner: `psql`

## Specs

S1. Requerimientos soportados por la BD, derivados de `PRODUCT.md` y `packages/ports/src/index.ts` (roles, secciones, contenido 18 semanas, tutor con citas, actividades con estados/ventanas/rúbricas, entregas, notas manuales, incidencias de visibilidad).
S2. Diagrama entidad-relación con entidades, atributos y cardinalidades (1:1, 1:N, N:M).
S3. Modelo relacional con tablas, PK y FK.
S4. Diccionario de datos por campo: tabla, campo, tipo, tamaño, PK/FK, nulos, descripción.
S5. Normalización demostrada (1FN, 2FN, 3FN) sin redundancia ni grupos repetidos.
S6. Integridad declarativa (PK, FK, UNIQUE, NOT NULL, CHECK) y semántica (triggers), con pruebas positivas y negativas.
S7. Base implementada y reproducible en PostgreSQL 17 (script de esquema + seed + rebuild).
S8. Datos de prueba suficientes y consultas SQL que demuestren el funcionamiento y la coherencia con la web.

## Tasks

- T1 [S1, S3] Diseñar esquema lógico en PostgreSQL — hecho.
- T2 [S4, S6] Implementar `01_schema.sql` (tablas, constraints, triggers, vista) y generar diccionario — hecho.
- T3 [S7, S8] Implementar `02_seed.sql` con datos coherentes con los mocks — hecho.
- T4 [S2] Diagrama ER (Mermaid + SVG) — hecho.
- T5 [S8] `03_queries.sql` y `04_integrity_tests.sql` con salidas reales — hecho.
- T6 [S1..S8] Documento `db/docs/AVANCE-2.md`, rebuild limpio y verificación — hecho.
- T7 [S6] Endurecer integridad: total de rúbrica ≤ 20 y autor docente de actividades (FK compuesta) + T21/T22 — hecho.

## Log

L1 (solicitud original, textual):
"Bien ahora necesito presentar mi avance numero 2 que para eso me piden hacer esto: Requerimientos que serán soportados por la BD. Diagrama entidad-relación. Modelo relacional. Diccionario de datos, indicando: Tabla. Campo. Tipo de dato. Tamaño. PK/FK. Permite nulos. Descripción. Base de datos implementada Relaciones entre tablas. Datos de prueba. Consultas SQL básicas para demostrar que la BD funciona. [criterios 1-8: modelo conceptual, modelo lógico, normalización, relaciones, integridad, implementación, datos de prueba, coherencia con el proyecto web]"

L2: Motor elegido PostgreSQL 17 (ya instalado y corriendo en el equipo); la rúbrica lo permite explícitamente. Contenido del material se modela por sección para respetar la regla dura de acceso por sección del proyecto.
L3: La nota con rúbrica no se almacena: se deriva de `entrega_rubrica` (evita redundancia). `calificaciones.nota_manual` solo aplica a actividades sin rúbrica, reforzado con trigger.
L4: Verificación: rebuild limpio, consultas y pruebas de integridad ejecutadas; salidas reales incluidas en el documento.
L5: Verificación final (rebuild limpio): 15 tablas, 92 columnas, 82 restricciones, 4 triggers, 41 índices; `03_queries.sql` sin errores; `04_integrity_tests.sql` 22/22 OK; vista `v_notas_entregas` con 7 notas calculadas. Documento sincronizado con esos conteos.
