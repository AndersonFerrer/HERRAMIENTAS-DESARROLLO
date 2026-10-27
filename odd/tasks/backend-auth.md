# Feature: Backend real + login y registro (alumnos por sección)

Branch: `feat/backend-auth` · Entrega: PostgreSQL 17 local (`algo_plataforma`) + API Node en `apps/api` · Estrategia: `ask-on-risk` · Runner: `node --test` (tsx) y `vite`/`tsc`

## Specs

S1. Backend propio en Node sobre el PostgreSQL 17 local ya existente (`algo_plataforma`), sin ORM: SQL parametrizado con `pg`. Motivo: `db/01_schema.sql` es la entrega del curso y la fuente única de verdad; agregar campos después es una migración `ALTER TABLE`, no reescribir un esquema de ORM. Las constraints compuestas (`secciones(docente_id, rol_docente)`, `matriculas(usuario_id, rol_alumno)`) y los triggers se conservan intactos.

S2. Login real: `POST /auth/login` con `{ email, password }` valida contra `usuarios.password_hash` usando bcrypt, exige `usuarios.activo`, crea una fila en `sesiones` (token UUID, `expira_en = now() + 8h`), responde `Session` según `packages/ports` y setea la cookie httpOnly `algo_session`. Credenciales incorrectas → `401` con `{ error: { codigo: "credenciales_invalidas", mensaje: "Correo o contraseña incorrectos. Revisa tus datos UTP." } }`.

S3. Registro de alumnos: `POST /auth/register` con `{ nombre, email, password, seccionId }` crea **solo** `rol = 'alumno'` (cualquier `rol` enviado por el cliente se ignora), guarda hash bcrypt (coste 10), rechaza email repetido con `409` `email_en_uso`, valida nombre 2–120, password mínimo 8, email con el mismo formato del `CHECK` de la BD (en minúsculas) y matricula al alumno en la sección elegida (`matriculas.estado = 'activo'`) dentro de una transacción. Devuelve la sesión ya iniciada (`201`).

S4. `GET /auth/me` devuelve el `User` del token (cookie `algo_session` o `Authorization: Bearer`) solo si `expira_en > now()`, `cerrada_en IS NULL` y `usuarios.activo`; en cualquier otro caso `401` `no_autenticado`. `User.seccionIds`: alumno = sus matrículas `activo`; docente = las secciones donde `secciones.docente_id = usuarios.id`.

S5. `POST /auth/logout` marca `cerrada_en = now()` en la sesión del token y borra la cookie; responde `204`.

S6. `GET /secciones` público devuelve `{ id, codigo, horario, docente }` ordenado por código, para el selector del registro.

S7. Aislamiento por sección en el servidor: el backend deriva las secciones de la sesión, nunca de un `seccionId` enviado por el cliente. Un docente solo ve datos de `secciones.docente_id = su id`; un alumno solo de sus matrículas `activo`. Se implementa como helpers reutilizables (`seccionesDeSesion`, `puedeVerSeccion`) que usarán los módulos siguientes (contenido, actividades, notas).

S8. Migraciones incrementales: `db/migrations/NNNN_*.sql` aplicadas por `pnpm --filter api db:migrate`, que registra cada versión en `schema_migrations` y hace bootstrap aplicando `db/01_schema.sql` + `db/02_seed.sql` si la base está vacía. Agregar campos luego = una migración nueva, sin tocar el runner.

S9. Frontend: `AuthPort.register` en `packages/ports`; `HttpAuthAdapter` real en `packages/adapters-http` (con `credentials: "include"`); `services.ts` usa HTTP cuando `VITE_BACKEND_URL` está definido (hoy ambas ramas devuelven mocks); página `/registro` con nombre, email, password y selector de sección; el login existente sigue funcionando contra el backend real.

S10. Verificación: tests de integración contra una base desechable (`algo_plataforma_test`) que cubren login ok/fallido/inactivo, registro ok/duplicado/rol forzado, `me` con y sin cookie, sesión expirada, logout y aislamiento por sección; `pnpm --filter api build` y `pnpm --filter web build` sin errores.

## Tasks

- T1 [S1, S8] Scaffold `apps/api` (Fastify + `pg`), pool, runner de migraciones y bootstrap de la base local. — hecho (`742f278`)
- T2 [S2, S4, S5, S7] Módulo auth: login, `me`, logout, sesiones y guard de sesión. — hecho (`742f278`)
- T3 [S3, S6] Registro de alumno con matrícula en sección + `GET /secciones`. — hecho (`742f278`)
- T4 [S10] Tests de integración RED→GREEN sobre `algo_plataforma_test`. — hecho (`742f278`, regresiones en `29339db`)
- T5 [S9] Frontend: `AuthPort.register`, `HttpAuthAdapter`, wiring de `services.ts`, `RegisterPage` y ruta `/registro`. — hecho (`1efa888`)
- T6 [S10] Verificación final: tests, build de api y build de web. — hecho (`29339db`)

## Log

L1 (solicitud original, textual):
"Bien ahora necesito que sea funcional osea conectar el backend con la base de datos y conectar al frontend para que consuma el inicio de sesion y registro por lo menos, pero como quedamos para el backend, usaremos algun orm de postgresql o lo haremos con supabase?"

L2 (aclaración, textual):
"bien pero recuerda que luego quizas algamos algunos cambios con la db como agregar campos y asi, ahora si comienza pero para el tema del registro si esta bien que se puedan registrar alumnos, y otra pregunta que tengo es como por ejemplo asociamos sdecciones para los docentes y los alumnos para este caso como si fueramos la universidad que metemos a una seccion a docente y alumnos porque el docente tampoco podria ver todos los alumnos que existen en el sistema solo los de sus secciones asignadas."

L3: Decisión de motor: se descarta Supabase (duplicaría `usuarios.password_hash` y `sesiones` con `auth.users`/JWT y obligaría a RLS encima de los triggers) y se descarta un ORM (Prisma no soporta FKs compuestas y querría gobernar el esquema, que es la entrega del curso). Se usa `pg` con SQL parametrizado; un query builder tipado puede entrar después sin migrar nada.

L4: Modelo de secciones confirmado sobre lo ya diseñado: `secciones.docente_id` asigna al docente y `matriculas(usuario_id, seccion_id, estado)` inscribe alumnos (N:M). El docente ve solo sus secciones porque el servidor filtra por `docente_id` de la sesión. Para el piloto no hay panel de administración: el docente se asigna por seed/BD y el alumno elige sección abierta al registrarse (auto-matrícula). Un panel admin puede reemplazar ese paso sin cambiar el modelo.

L5: Riesgo declarado del feature: toca autenticación, sesiones y hashing (item 2), el contrato `AuthPort` que consume el frontend (item 3) y no hay red de tests previa (item 6). Requiere verificación independiente al cierre.
L6: Verificación independiente (agente verify, copia scratch fuera del workspace, baseline `2bc15ce`): 21/21 tests y ambos builds en verde, 104 sondas adversariales. 7 de 10 specs MET. Dos BLOCKERS: (a) `rebuild.sh` no limpiaba `schema_migrations`, dejando migraciones registradas que el rebuild ya había borrado y haciendo que se saltaran en silencio; (b) bcrypt trunca a 72 **bytes** pero la validación limitaba 72 **caracteres**, así que una contraseña de 80 bytes se truncaba y un login con 72 bytes entraba igual. Advisories: correo de 161 caracteres y `seccionId` fuera de bigint devolvían 500 en vez de 400; `mock-data` cambió `codigo` y dejó de mostrar el horario en GradebookPage.

L7: Corrección (`29339db`): `rebuild.sh` hace `DROP TABLE IF EXISTS schema_migrations`; validación de 72 bytes en register y login vía `Buffer.byteLength`; correo máximo 160 caracteres; `seccionId` acotado a 18 dígitos y tratado como `seccion_invalida` antes de tocar PostgreSQL; GradebookPage vuelve a mostrar `codigo · horario`; se adoptan los tests de regresión del verificador (`rebuild-regression.test.ts` + 4 casos en `auth.test.ts`). 26/26 tests en verde.

L8: Rechequeo acotado a los dos blockers: ambos FIXED con reproducción propia del verificador (rebuild limpia el ledger y reaplica migraciones; 80 bytes rechazado con 400 en register y login; correo 161 y `seccionId` de 21 dígitos ahora 400). Feature cerrada: 3 commits en `feat/backend-auth`, 26 tests, builds de api y web sin errores.

L9: Conteo de líneas: ~1500 líneas autoradas (sin `pnpm-lock.yaml`), por encima del heurístico de 400. No hay remoto configurado, así que no aplica estrategia de PR encadenado; la entrega queda como 3 commits de unidad revisables en la rama.

L10: Riesgo declarado: toca autenticación, sesiones y hashing (item 2) y el contrato `AuthPort` que consume el frontend (item 3). Requirió verificación independiente y quedó cubierto por 26 tests de integración más las regresiones de los dos blockers.
