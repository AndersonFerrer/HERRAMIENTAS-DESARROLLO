-- =====================================================================
-- Algo Plataforma — Migración 0003
-- Búsqueda híbrida del tutor: vectores con pgvector
-- Ejecutar: pnpm --filter api db:migrate
-- =====================================================================
-- Aditiva: crea la extensión, agrega tres columnas nullable y un índice
-- parcial. No toca datos ni columnas existentes, así que el tutor sigue
-- respondiendo con el camino léxico del índice GIN de la migración 0002
-- mientras los materiales no tengan vector.
--
-- La dimensión es fija (1536, la de `text-embedding-3-small`). Cambiar de
-- modelo con otra dimensión exige una migración nueva y re-embebido completo;
-- `embedding_modelo` permite detectar y re-embeder los vectores de otro modelo.

CREATE EXTENSION IF NOT EXISTS vector;

ALTER TABLE materiales_clase
    ADD COLUMN IF NOT EXISTS embedding vector(1536),
    ADD COLUMN IF NOT EXISTS embedding_modelo text,
    ADD COLUMN IF NOT EXISTS embedding_actualizado_en timestamptz;

COMMENT ON COLUMN materiales_clase.embedding IS
    'Vector del bloque (título + resumen + cuerpo) para la búsqueda semántica del tutor; NULL mientras no se haya embebido.';
COMMENT ON COLUMN materiales_clase.embedding_modelo IS
    'Modelo que produjo el vector. Si no coincide con el configurado, el vector se considera ausente y se re-embebe.';
COMMENT ON COLUMN materiales_clase.embedding_actualizado_en IS
    'Fecha y hora del último cálculo del vector; NULL cuando el bloque no tiene vector.';

-- Índice HNSW parcial: la recuperación filtra `embedding is not null` y ordena
-- por distancia coseno (`embedding <=> $vector`), así que el índice solo cubre
-- las filas que ya tienen vector.
CREATE INDEX IF NOT EXISTS idx_materiales_embedding
    ON materiales_clase
    USING hnsw (embedding vector_cosine_ops)
    WHERE embedding IS NOT NULL;

COMMENT ON INDEX idx_materiales_embedding IS
    'Índice HNSW (distancia coseno) de los embeddings del material; respalda el camino vectorial del tutor, no el léxico.';
