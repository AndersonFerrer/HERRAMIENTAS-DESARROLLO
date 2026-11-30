# Base de datos — Algo Plataforma (Avance 2)

Implementación en **PostgreSQL 17** del modelo de datos de la Plataforma Principios de Algoritmos.

## Contenido

| Archivo | Descripción |
|---|---|
| `docs/AVANCE-2.md` | Informe completo: requerimientos, ER, modelo relacional, diccionario, normalización, relaciones, integridad, datos y consultas |
| `01_schema.sql` | Creación de tablas, restricciones, índices, triggers y vista |
| `02_seed.sql` | Datos de prueba |
| `03_queries.sql` | 17 consultas de demostración |
| `04_integrity_tests.sql` | 22 pruebas negativas de integridad |
| `05_diccionario.sql` | Generador del diccionario de datos |
| `rebuild.sh` | Reconstrucción completa en un comando |
| `diagrams/er.svg` | Diagrama entidad-relación vectorial |
| `diagrams/er.png` | Diagrama entidad-relación para el informe |
| `diagrams/er.mmd` | Fuente Mermaid del diagrama |

## Requisitos

- PostgreSQL 17 (probado con Postgres.app 17.10)
- `psql` en el `PATH`

## Reconstruir

```bash
./db/rebuild.sh
```

El script crea la base `algo_plataforma` si no existe, elimina los objetos anteriores y vuelve a cargar esquema y datos.

Manual:

```bash
createdb algo_plataforma
psql -d algo_plataforma -v ON_ERROR_STOP=1 -f db/01_schema.sql
psql -d algo_plataforma -v ON_ERROR_STOP=1 -f db/02_seed.sql
```

## Cambios posteriores (migraciones)

`01_schema.sql` y `02_seed.sql` son la **línea base**. Todo cambio después de la
entrega (agregar columnas, tablas, índices, constraints) va en
`db/migrations/NNNN_nombre.sql` y se aplica con:

```bash
pnpm --filter api db:migrate
```

El runner crea `schema_migrations`, aplica la línea base si la base está vacía y
ejecuta en orden los archivos pendientes, cada uno dentro de una transacción.
Es idempotente: volver a correrlo no repite migraciones ya aplicadas.

Reglas:

- Un archivo por cambio, numeración creciente de cuatro dígitos (`0001_...`).
- Nunca edites una migración ya aplicada; agrega otra.
- `rebuild.sh` sigue siendo el camino destructivo (borra y recrea todo) y limpia
  `schema_migrations` para que las migraciones se reapliquen.

### Aplicadas

| Versión | Cambio |
|---|---|
| `0001_usuarios_perfil` | `usuarios.sexo` (`masculino`/`femenino`/`otro`, nullable) y `usuarios.fecha_nacimiento` (`date`, nullable). Trigger `trg_usuarios_edad` rechaza menores de 17 años con `ERRCODE 23514`; no puede ser `CHECK` porque `CURRENT_DATE` no es `IMMUTABLE`. Las cuentas previas quedan con `NULL`. |
| `0002_tutor_busqueda` | Índice GIN `idx_materiales_busqueda_es` sobre `to_tsvector('spanish', titulo || ' ' || resumen || ' ' || cuerpo)` de `materiales_clase`, para la recuperación del tutor RAG. Sin cambios de columnas ni de datos; la expresión debe coincidir con `apps/api/src/tutor/retrieval.ts`. |
| `0003_tutor_embeddings` | Extensión `vector` (pgvector 0.8) y, en `materiales_clase`, `embedding vector(1536)`, `embedding_modelo` y `embedding_actualizado_en`, nullable, con índice HNSW parcial `idx_materiales_embedding` (`vector_cosine_ops`, `where embedding is not null`) para la búsqueda híbrida del tutor. Sin cambios de datos: el backfill lo hace `pnpm --filter api embeddings:backfill`. |


## Demostración

```bash
psql -d algo_plataforma -f db/03_queries.sql          # consultas y resultados
psql -d algo_plataforma -f db/04_integrity_tests.sql  # todas deben responder OK
```

## Cuentas de prueba

Contraseña para todas: `utp1234`.

| Rol | Email |
|---|---|
| Docente | `docente@utp.edu` |
| Alumno | `alumno@utp.edu` |
