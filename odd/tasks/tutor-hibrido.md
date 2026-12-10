# Feature: búsqueda híbrida del tutor (léxica + vectores con pgvector)

Branch: `codex/secciones-actividades` · Delivery: ask-on-risk, local work-unit commits only · Baseline: `a9d92e2`
Checks: suite aislada con embedder inyectado (sin red), builds de API/web; sin navegador, sin rebuild de la base existente. RDD off (global).

## Specs

S1. Decisión del usuario (verbatim, elegida sobre "medir primero" y "mejoras léxicas ahora"): "Híbrido con pgvector ya" — la recuperación del tutor combina la búsqueda léxica existente con similitud vectorial, no la reemplaza. Los términos exactos del curso (`Definir`, `Como Real`, `<-`, `Escribir`) siguen ganando por léxico; los sinónimos y paráfrasis los cubre el vector.

S2. Entorno verificado: PostgreSQL 17.10 (Postgres.app) con `vector` 0.8.2 disponible y HNSW soportado. La extensión se crea en la migración `0003`, que es aditiva: columna nueva nullable, índice parcial, sin tocar datos ni columnas existentes.

S3. Embeddings con el paquete oficial `openai` (cambio de alcance en L5): `client.embeddings.create` con `encoding_format: "float"` (el SDK pide base64 por defecto), `OPENAI_EMBEDDING_MODEL` (default documentado `text-embedding-3-small`, 1536 dimensiones) y la misma `OPENAI_API_KEY`. El proveedor del tutor usa la misma dependencia con `client.responses.create` (Responses API). Se guarda `embedding_modelo` junto al vector para detectar vectores de otro modelo.

S4. Degradación obligatoria: si no hay clave, modelo o el proveedor falla, el tutor responde igual usando sólo el léxico (nunca 500 por embeddings). Si un material no tiene embedding, no participa del camino vectorial: no se inventa similitud.

S5. Auto-curación: al editar un material, su embedding se invalida (`embedding = null`) en la misma transacción; nunca se llama al proveedor desde el guardado del docente. La recuperación re-embebe perezosamente hasta 10 materiales sin vector de la sección antes de buscar, y existe un comando `pnpm --filter api embeddings:backfill` para el backfill completo (idempotente).

S6. "recuerda que es un proyecto academico nomas." — sin servicios nuevos de infraestructura, sin colas, sin frameworks: extensión + tabla existente + un módulo de embeddings + fusión de rankings en SQL/JS.

S7. "si pero no la compruebes desde el navegador solo dejame los datos de los usuarios para poder ingresar y probar." — sin navegador: verificación por suite con embedder falso inyectado, builds y guía manual.

S8. Contratos estables: `TutorAnswer`/`TutorRagPort` sin cambios, `POST /tutor/ask` responde la misma forma, `BuildServerOptions` gana `embeddings?` opcional y los llamadores existentes no cambian. El índice GIN léxico sigue en uso.

Assumptions (agent-owned): dimensiones fijas 1536 en la columna (cambiar de modelo exige migración y re-embebido, documentado); fusión por Reciprocal Rank Fusion (k=60) entre la lista léxica y la vectorial, tope 3 final; `embedding_modelo` distinto del configurado se trata como vector ausente; distancia coseno (`<=>`), índice HNSW parcial `where embedding is not null`; el vector se calcula sobre `titulo + resumen + cuerpo` (mismo texto que indexa el GIN).

Contract (fixed seam):
- `db/migrations/0003_tutor_embeddings.sql`: `create extension if not exists vector`; `materiales_clase.embedding vector(1536)`, `datos` `embedding_modelo text`, `embedding_actualizado_en timestamptz`; índice HNSW `idx_materiales_embedding` con `vector_cosine_ops`, parcial sobre `embedding is not null`.
- `apps/api/src/tutor/embeddings.ts`: `interface Embedder { embeber(textos: string[]): Promise<number[][]> }`, `crearEmbedderOpenAI({apiKey, model, baseUrl, timeoutMs})` que valida cantidad y dimensión, y un helper para embeber+guardar materiales pendientes (cap 10).
- `retrieval.ts`: `recuperarMateriales(pool, {seccionId, pregunta, classId?, embedder?})` — léxico (OR de lexemas, como hoy) ∪ vectorial (si hay embedder y vector), fusión léxico-primero (el vector completa hasta 3), tope 3, mismas etiquetas y `sinCoincidencia` cuando ninguna fuente matchea ni por léxico ni por vector.
- `contenido`: al actualizar material, invalidar embedding en la misma sentencia.
- Env: `OPENAI_EMBEDDING_MODEL` (default `text-embedding-3-small`), opcional `OPENAI_EMBEDDING_DIMENSIONS` no; dimensiones constantes en el código y la migración.

## Tasks

- T1 [S2,S3,S6] Migración `0003` + `embeddings.ts` (proveedor, validación de dimensión, saneo de errores, helper de pendientes). Verified: `0003_tutor_embeddings` aplicada en `algo_plataforma` (pgvector 0.8.2, columna `vector(1536)` + índice HNSW parcial). Commit: `cd241a8`.
- T2 [S1,S4,S8] `retrieval.ts` híbrido con fusión léxico-primero y degradación; invalidación en `contenido`; script `embeddings:backfill`. Verified: fusión corregida tras el defecto de RRF de L3; backfill deja 216/216 materiales del seed con vector. Commit: `cd241a8`.
- T3 [S1,S4,S5,S7] Pruebas `apps/api/test/tutor-hibrido.test.ts` con embedder falso: caso semántico que el léxico no encuentra, degradación sin embedder, backfill idempotente, invalidación al editar, aislamiento por sección en el camino vectorial. Verified: 10/10, incluida la regresión de fusión (RED → GREEN). Commit: `cd241a8`.
- T4 [S1-S8] Suite completa, builds, verificador independiente, guía manual y commits. Verified: suite API 199/199 y web 40/40, `pnpm -r build` verde, guía en `docs/tutor-rag.md`; verificador independiente halló y cerró S1 en L3. Commit: `cd241a8`.

## Log

L1 (decisión del usuario, verbatim): "Híbrido con pgvector ya".

L2 (contexto medido): la recuperación léxica arreglada en `a9d92e2` (OR de lexemas) resuelve el caso reportado, pero no cubre sinónimos ni paráfrasis («definir» vs «declarar», «guardar un valor» vs «asignar»). Entorno verificado: `vector` 0.8.2 disponible, HNSW soportado; la extensión instalada por error en la base de mantenimiento ya fue retirada. Corpus actual: 54 bloques de material en el seed. Sin cambios de fuente antes de este logbook.

L3 (defecto de fusión detectado por el verificador independiente): la fusión por RRF puro empataba un acierto léxico de rango r con un vecino vectorial de rango r, y el desempate caía en el orden del sílabo. Reproducido con 3 aciertos léxicos exactos de «zorblax» y 20 materiales de relleno alineados con el vector: el híbrido devolvía 2 rellenos y perdía 2 de los 3 aciertos; el léxico solo devolvía los 3. Esto rompía S1. Corregido en `fusionarRankings`: primero la lista léxica y después la vectorial, sin duplicados, hasta 3. Regresión añadida a `tutor-hibrido.test.ts` (10 pruebas): RED con `llegaron: 236, 233, 237` → GREEN. Se documenta además el cambio de significado de `sinCoincidencia`: con vectores casi siempre hay alguna fuente, así que la honestidad de «no hay material para esto» pasa a depender de la regla 3 del prompt (el modelo debe decirlo cuando el material no alcanza).

L4 (cierre documental, 2026-12-09): se completaron las marcas de verificación de T1–T4 y la evidencia que faltaba en este logbook. Estado re-verificado hoy: migraciones `0001`–`0003` aplicadas en `algo_plataforma`, extensión `vector` 0.8.2, **216/216** materiales del seed con embedding; suite API **199/199** y web **40/40**; `pnpm -r build` sin errores (aviso no bloqueante de bundle web de 609 kB, 175 kB gzip). La guía manual del camino real, incluido `pnpm --filter api embeddings:backfill`, vive en `docs/tutor-rag.md`. Nota pendiente fuera de esta feature: la suite usa embedder falso, así que la llamada real al proveedor sigue sin ejercitarse de forma automática; requiere clave válida y un `OPENAI_MODEL` real en `apps/api/.env`.

L5 (cambio de alcance, verbatim): "pero ese modelo existe, en todo caso usar el package de openai y el response api del sdk." — `gpt-6-luna` se verificó como modelo real de la familia GPT-6 (lanzado en septiembre de 2026, 1.05M de contexto, soporte completo de Responses API); la nota de L1/S1 que lo trataba como identificador no verificable queda retirada. Se agregó la dependencia oficial `openai` (v7) y se reescribieron `apps/api/src/tutor/provider.ts` y `embeddings.ts` sobre el SDK: `client.responses.create` con `instructions`/`input`/`store: false`, y `client.embeddings.create` con `encoding_format: "float"` porque el SDK pide `base64` por defecto. `maxRetries: 0` conserva el comportamiento previo de reportar el fallo sin reintentos ocultos, y `timeout` mantiene `OPENAI_TIMEOUT_MS`. Los errores del SDK se traducen a `servicio_no_disponible` con el mismo saneo (clave y marcado fuera). Verificación: 7 pruebas del contrato del proveedor, 4 nuevas del contrato de embeddings (`apps/api/test/tutor-embeddings.test.ts`), suite API **203/203** y web **40/40**, build de API sin errores. Los dobles de `fetch` de los tests ahora leen `Headers` (el SDK no envía un objeto plano); el comportamiento verificado es el mismo.
