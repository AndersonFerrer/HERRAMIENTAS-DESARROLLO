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
