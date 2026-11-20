# API — Algo Plataforma

Backend HTTP en **Fastify + TypeScript** sobre el PostgreSQL 17 local (`algo_plataforma`).
Sin ORM: SQL parametrizado con `pg`, porque `db/01_schema.sql` es la fuente única de
verdad (constraints compuestas, triggers y vista) y la entrega del curso.

## Requisitos

- Node 22+
- PostgreSQL 17 corriendo en `localhost:5432` con la base `algo_plataforma`
  (`./db/rebuild.sh` la crea desde cero)

## Variables de entorno

Copia `.env.example`. La API **no** carga `.env` sola: exporta las variables en tu
shell o usa `node --env-file=.env dist/index.js`.

| Variable | Default | Descripción |
|---|---|---|
| `PORT` | `3001` | Puerto HTTP |
| `DATABASE_URL` | `postgresql://localhost:5432/algo_plataforma` | Conexión a PostgreSQL |
| `CORS_ORIGIN` | `http://localhost:5173` | Origen permitido (Vite) |
| `SESSION_TTL_HOURS` | `8` | Vida de la sesión |
| `COOKIE_NAME` | `algo_session` | Cookie httpOnly de sesión |
| `COOKIE_SECURE` | `false` (`true` en producción) | Requiere HTTPS |
| `LOG_LEVEL` | `info` | Nivel de logs de Fastify |

## Comandos

```bash
pnpm --filter api dev        # servidor con recarga
pnpm --filter api build      # compila a dist/
pnpm --filter api start      # ejecuta dist/index.js
pnpm --filter api test       # tests de integración (base algo_plataforma_test)
pnpm --filter api db:migrate # bootstrap + migraciones pendientes
```

Los tests **recrean** `algo_plataforma_test` en cada corrida: no tocan
`algo_plataforma`.

## Endpoints

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| `GET` | `/health` | no | Estado del servicio |
| `GET` | `/secciones` | no | Secciones para el selector de registro |
| `GET` | `/secciones/mias` | sí | Secciones visibles para la sesión |
| `POST` | `/auth/login` | no | Inicia sesión, setea cookie httpOnly |
| `POST` | `/auth/register` | no | Crea **alumno** con perfil (`sexo`, `fechaNacimiento`) y lo matricula en una sección |
| `GET` | `/auth/me` | sí | Usuario de la sesión con sus `seccionIds` |
| `POST` | `/auth/logout` | sí | Cierra la sesión en la base y borra la cookie |
| `GET` | `/semanas?seccionId=` | sí | Semanas, clases y materiales; sin parámetro usa la primera sección visible |
| `GET` | `/clases/:claseId` | sí | Clase con materiales de las secciones visibles |
| `PUT` | `/clases/:claseId/materiales/:materialId` | docente dueño | Actualiza `titulo`, `resumen` y/o `cuerpo` del bloque |
| `POST` | `/runner/run` | sí | Ejecuta `{ codigo, entradas }` y devuelve `{ salidas, errores, exitCode }` |

El runner interpreta el subconjunto PSeInt del curso, no la aplicación PSeInt completa.
Límites: código de 8 KB, 20 entradas de hasta 200 caracteres, 500 líneas de salida
y 100 000 pasos. Los errores de ejecución se devuelven en `errores` con `exitCode: 1`;
los errores de validación HTTP conservan el formato de error de la API.

El frontend usa contenido y runner HTTP cuando `VITE_BACKEND_URL` está definido.
El tutor y las actividades/entregas siguen usando adaptadores mock; no se persisten
por estos endpoints.

Errores siempre con la forma `{ "error": { "codigo", "mensaje" } }`.

## Reglas de acceso

- El registro público crea solo `rol = 'alumno'`; un `rol` enviado por el cliente se ignora.
- Las secciones se derivan **del token**, nunca de un id enviado por el cliente:
  `seccionesDeSesion()` y `puedeVerSeccion()` en `src/auth/scopes.ts`.
- Un docente solo ve las secciones con `secciones.docente_id = su id`.
- Un alumno solo ve sus matrículas con `estado = 'activo'`.
- El registro exige `sexo` (`masculino` | `femenino` | `otro`) y `fechaNacimiento`
  (`YYYY-MM-DD`); la cuenta requiere **al menos 17 años** cumplidos. La regla se
  valida en la API y otra vez en la base (`trg_usuarios_edad`), porque un `INSERT`
  directo también debe respetarla. Comparación por calendario, no por 365 días.
- Contraseñas con bcrypt (coste 10) compatibles con `crypt()`/`gen_salt('bf')` del esquema.
  Mínimo 8 caracteres y máximo 72 **bytes** (límite real de bcrypt; más se ignoraría).
- Login fallido responde igual para correo inexistente y contraseña incorrecta, y
  compara contra un hash señuelo para no filtrar cuentas por tiempo de respuesta.

## Migraciones

El esquema base vive en `db/01_schema.sql` + `db/02_seed.sql`. Los cambios
posteriores (agregar columnas, tablas, índices) van en `db/migrations/NNNN_nombre.sql`
y se aplican con `pnpm --filter api db:migrate`, que registra cada versión en
`schema_migrations`. Ver `db/README.md`.
