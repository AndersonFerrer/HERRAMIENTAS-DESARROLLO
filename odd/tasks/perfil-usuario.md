# Feature: Perfil de usuario (sexo y fecha de nacimiento, mínimo 17 años)

Branch: `feat/perfil-usuario` (desde `feat/backend-auth`) · Entrega: PostgreSQL 17 local (`algo_plataforma`) + API `apps/api` · Estrategia: `ask-on-risk` · Runner: `node --test` (tsx) y `vite`/`tsc`

## Specs

S1. `usuarios` gana dos columnas por migración incremental `db/migrations/0001_usuarios_perfil.sql`: `sexo varchar(10)` y `fecha_nacimiento date`, ambas NULL-ables, sin reescribir filas existentes. `sexo` limitado por `CHECK (sexo IN ('masculino','femenino','otro'))`.

S2. La regla de edad vive en la base: trigger `trg_usuarios_edad` (BEFORE INSERT OR UPDATE OF fecha_nacimiento) rechaza `fecha_nacimiento > CURRENT_DATE - INTERVAL '17 years'` con `ERRCODE = '23514'`. No puede ser un `CHECK` porque `CURRENT_DATE` no es `IMMUTABLE`.

S3. `POST /auth/register` exige `sexo` y `fechaNacimiento` (`YYYY-MM-DD`), valida el catálogo de `sexo` y rechaza menores de 17 años con `400 validacion`. Los valores se insertan en `usuarios`.

S4. `User` en `packages/ports` gana `sexo: Sexo | null` y `fechaNacimiento: string | null`; `POST /auth/login`, `POST /auth/register` y `GET /auth/me` los devuelven.

S5. Frontend: `RegistroInput` exige ambos campos; `RegisterPage` agrega selector de sexo y campo de fecha con `max` en la fecha de hace 17 años, validación en cliente y mensaje del backend tal cual.

S6. La edad se calcula por calendario, no por 365 días: alguien cumple 17 exactamente el día de su cumpleaños. La regla es idéntica en la API y en el trigger.

S7. Verificación: tests de integración cubren rechazo con 16 años, aceptación el día del cumpleaños 17, rechazo directo del trigger sin pasar por la API, `sexo` fuera de catálogo y lectura de ambos campos en `/auth/me`; builds de api y web; migración aplicada a `algo_plataforma`.

## Tasks

- T1 [S1, S2] Migración `0001_usuarios_perfil.sql` con columnas, CHECK y trigger de edad. — pendiente
- T2 [S7] Tests RED: reglas de edad, catálogo y lectura en `/auth/me`; el helper de test aplica también `db/migrations`. — pendiente
- T3 [S3, S4] API: validación, INSERT, DTO y `/auth/me`. — pendiente
- T4 [S5] Frontend: `RegistroInput`, `User`, adapter mock y formulario. — pendiente
- T5 [S7] Verificación final: tests, builds y migración en la base real. — pendiente

## Log

L1 (solicitud original, textual):
"Bien necesito agregar campos en el usuario como sexo, fecha de nacimiento que tengan minimo de 17 años"

L2: Decisión: los cambios van como migración incremental, no reescribiendo `db/01_schema.sql`, porque ese archivo es la entrega congelada del Avance 2 y el runner ya existe para esto. Un `rebuild.sh` seguido de `db:migrate` reconstruye el esquema final; el rebuild limpia `schema_migrations` para que las migraciones se reapliquen.

L3: Decisión: los campos quedan NULL-ables en la base y obligatorios en el registro. Los usuarios del seed no se reescriben (no se mutan filas existentes en una migración); quedan con `NULL` hasta que se actualicen. El doc `db/docs/AVANCE-2.md` describe 92 columnas y queda como foto del Avance 2, no del estado actual.

L4: Riesgo declarado: migración y trigger sobre datos existentes (item 1) y contrato `User`/`RegistroInput` que consume el frontend (item 3). Requiere verificación independiente al cierre.
