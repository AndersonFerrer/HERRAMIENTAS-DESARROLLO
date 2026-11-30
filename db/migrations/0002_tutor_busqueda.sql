-- =====================================================================
-- Algo Plataforma — Migración 0002
-- Búsqueda de texto completo en español para el tutor RAG
-- Ejecutar: pnpm --filter api db:migrate
-- =====================================================================
-- Sin embeddings ni pgvector (proyecto académico): la recuperación usa el
-- diccionario español que trae PostgreSQL. El índice replica exactamente la
-- expresión que consulta apps/api/src/tutor/retrieval.ts; si cambia una, debe
-- cambiar la otra o el planificador deja de usar el índice.

CREATE INDEX IF NOT EXISTS idx_materiales_busqueda_es
    ON materiales_clase
    USING gin (
        to_tsvector('spanish', titulo || ' ' || resumen || ' ' || cuerpo)
    );

COMMENT ON INDEX idx_materiales_busqueda_es IS
    'Índice GIN de texto completo en español sobre el material del curso; lo usa el tutor RAG acotado por sección.';
