# API — Algo Plataforma

Backend HTTP en **Fastify + TypeScript** sobre el PostgreSQL 17 local (`algo_plataforma`).
Sin ORM: SQL parametrizado con `pg`, porque `db/01_schema.sql` es la fuente única de
verdad (constraints compuestas, triggers y vista) y la entrega del curso.

## Requisitos

- Node 22+
- PostgreSQL 17 corriendo en `localhost:5432` con la base `algo_plataforma`
  (`./db/rebuild.sh` la crea desde cero)

## Variables de entorno

Copia `.env.example` a `apps/api/.env` y complétalo. La API **lee ese archivo al
arrancar** (`apps/api/src/env.ts`): si además exportas variables en el shell, el shell
gana sobre el archivo, igual que `node --env-file`. El archivo está en `.gitignore`:
nunca se commitea, y el proceso no lo expone al frontend.

| Variable | Default | Descripción |
|---|---|---|
| `PORT` | `3000` | Puerto HTTP |
| `DATABASE_URL` | `postgresql://localhost:5432/algo_plataforma` | Conexión a PostgreSQL |
| `CORS_ORIGIN` | `http://localhost:5173` | Origen permitido (Vite) |
| `SESSION_TTL_HOURS` | `8` | Vida de la sesión |
| `COOKIE_NAME` | `algo_session` | Cookie httpOnly de sesión |
| `COOKIE_SECURE` | `false` (`true` en producción) | Requiere HTTPS |
| `LOG_LEVEL` | `info` | Nivel de logs de Fastify |
| `OPENAI_API_KEY` | — (sin valor) | Clave del proveedor del tutor. Sin ella, `POST /tutor/ask` responde 503; el resto de la API funciona igual. Nunca se registra ni se envía al navegador |
| `OPENAI_MODEL` | — (sin valor) | Identificador de modelo del proveedor. No está cableado en el código: cambiarlo no requiere recompilar |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | Base de la API de OpenAI; el tutor usa la Responses API (`/responses`) |
| `OPENAI_TIMEOUT_MS` | `20000` | Timeout de la llamada al proveedor (`AbortSignal.timeout`); no hay reintento automático |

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
| `GET` | `/secciones/:id/alumnos` | docente dueño | Alumnos activos con matrícula activa; devuelve solo `id`, `nombre` y `email` |
| `PUT` | `/secciones/:id` | docente dueño | Actualiza `codigo` y/o `horario`; código duplicado responde 409 |
| `POST` | `/auth/login` | no | Inicia sesión, setea cookie httpOnly |
| `POST` | `/auth/register` | no | Crea **alumno** con perfil (`sexo`, `fechaNacimiento`) y lo matricula en una sección |
| `GET` | `/auth/me` | sí | Usuario de la sesión con sus `seccionIds` |
| `POST` | `/auth/logout` | sí | Cierra la sesión en la base y borra la cookie |
| `GET` | `/semanas?seccionId=` | sí | Semanas, clases y materiales; sin parámetro usa la primera sección visible |
| `GET` | `/clases/:claseId` | sí | Clase con materiales de las secciones visibles |
| `PUT` | `/clases/:claseId/materiales/:materialId` | docente dueño | Actualiza `titulo`, `resumen` y/o `cuerpo` del bloque |
| `POST` | `/runner/run` | sí | Ejecuta `{ codigo, entradas }` y devuelve `{ salidas, errores, exitCode }` |
| `GET` | `/actividades?seccionId=` | sí | Actividades de secciones visibles; alumnos no ven borradores |
| `GET` | `/actividades/:id` | sí | Actividad visible con rúbrica; invisible o inexistente responde 404 |
| `POST` | `/actividades` | docente dueño | Crea actividad y criterios en una transacción; responde 201 |
| `PUT` | `/actividades/:id` | docente dueño | Edición parcial, validada contra la actividad completa |
| `POST` | `/actividades/:id/duplicar` | docente dueño | `{ seccionDestinoId }`; copia con nuevos IDs y estado borrador; responde 201 |
| `DELETE` | `/actividades/:id` | docente dueño | Elimina si no tiene entregas; responde 204 o 409 si existen |
| `POST` | `/entregas` | alumno | Registra la entrega con sus incidencias; re-entrega mientras no esté calificada; responde 201 |
| `GET` | `/entregas/mias` | alumno | Entregas propias, más recientes primero |
| `GET` | `/entregas?seccionId=` | docente dueño | Entregas de una sección propia; sin parámetro responde 400 |
| `GET` | `/entregas/:id` | alumno dueño o docente dueño | Detalle con rúbrica, incidencias y tardanza; ajeno responde 404 |
| `PUT` | `/entregas/:id/calificacion` | docente dueño | Nota directa 0–20 o rúbrica completa; recalificar reemplaza la nota |
| `POST` | `/tutor/ask` | alumno | Pregunta al tutor RAG: recupera material de su sección y responde con citas |

El runner interpreta el subconjunto PSeInt del curso, no la aplicación PSeInt completa.
Límites: código de 8 KB, 20 entradas de hasta 200 caracteres, 500 líneas de salida
y 100 000 pasos. Los errores de ejecución se devuelven en `errores` con `exitCode: 1`;
los errores de validación HTTP conservan el formato de error de la API.

El frontend usa autenticación, secciones, contenido, actividades, runner y entregas HTTP
cuando `VITE_BACKEND_URL` está definido. El tutor ya tiene backend real (`POST /tutor/ask`);
el panel web sigue en mock hasta que su adapter HTTP lo consuma.

### Actividades y aislamiento por sección

La sesión determina el docente o alumno; los IDs de usuario enviados por el cliente
no otorgan permisos. `seccionId` filtra las secciones autorizadas, no cambia el dueño.
El docente crea en una sección propia y el alumno consulta solo sus matrículas activas.
Una actividad publicada o cerrada es visible al alumno, un borrador nunca lo es.

El cuerpo de creación usa `tipo`, `estado`, `titulo`, `seccionId`, `instrucciones`,
`ventanaInicio`, `ventanaFin`, `duracionMin` opcional y `rubrica`. Cada criterio lleva
`nombre`, `maxPuntos` y `descripcion` opcional; los IDs definitivos los asigna la base.
Las fechas son ISO 8601 con zona; el fin debe ser posterior al inicio. Una rúbrica
suma como máximo 20 puntos y no admite nombres repetidos. La duración va de 5 a 480
minutos; `null` en una edición quita el límite.

Una edición inválida revierte por completo. Las operaciones sobre una actividad se
serializan bloqueando su fila dentro de la transacción. Si ya tiene entregas, no se
puede eliminar ni mover a otra sección. Si sus criterios ya se utilizaron para
calificar, no se puede reemplazar la rúbrica: responde 409 sin cambios parciales.
Enviar la misma rúbrica al editar otros campos conserva sus IDs y calificaciones.
La duplicación comprueba origen y destino y siempre produce un borrador independiente.

No se requieren migraciones ni reconstruir la base para estas rutas: se reutilizan
las tablas existentes. **No ejecutar `db/rebuild.sh` para activar esta funcionalidad.**

### Entregas, notas e incidencias

`POST /entregas` recibe `assignmentId`, `codigo` e `incidencias` opcionales
(`{ tipo: "blur" | "tab-hide", en: ISO }`). El alumno sale de la sesión y la fecha la
pone el servidor: el cliente no puede entregar por otro ni elegir la hora. La tabla
tiene `UNIQUE (actividad_id, alumno_id)`, así que una segunda entrega actualiza la
misma fila y reemplaza sus incidencias, en vez de acumular intentos.

Reglas que aplican los triggers del esquema y que la API respeta antes de tocar filas:
solo actividades publicadas o cerradas dentro de `ventana_inicio`/`ventana_fin` admiten
entrega (borrador responde 400, ventana cerrada 409); la matrícula debe estar activa
(403 si no); la re-entrega se rechaza con 409 cuando ya existe `calificaciones`, sin
tocar la nota, el feedback ni la rúbrica.

La calificación es del docente de la sección (`secciones.docente_id`); otro docente
recibe 404 y un alumno 403. Con rúbrica, `nota_manual` es NULL y hay que enviar
`detalleRubrica` con un puntaje por criterio, cada uno entre 0 y su `maxPuntos`
(incompleto o fuera de rango responde 400). Sin rúbrica, `notaManual` es obligatoria
y va de 0 a 20. El orden interno es `entrega_rubrica` y después `calificaciones`,
porque el trigger valida que el detalle esté completo al insertar la nota.

La lectura usa la vista `v_notas_entregas`: `notaFinal` es la suma de la rúbrica o la
nota manual, y `esTardia` compara `entregado_en` con `ventana_fin`. Las incidencias son
informativas: no descalifican ni bloquean la entrega.

Entrega y calificación bloquean primero la actividad y después la entrega, en ese
orden, para serializar entregas simultáneas y evitar carreras con la edición de la
actividad.

Errores siempre con la forma `{ "error": { "codigo", "mensaje" } }`.

### Tutor RAG (OpenAI)

`POST /tutor/ask` recibe `{ pregunta, seccionId?, classId?, modo }`: `pregunta` de 4 a 500
caracteres, `seccionId` y `classId` numéricos, `modo` solo `estudio` o `practica`.
Responde `{ respuesta, citas: [{ week, classId, seccion, etiqueta }] }`. La sesión debe
ser de un alumno: `consultas_tutor` solo admite filas de alumnos (`fk_consultas_alumno`
+ `ck_consultas_rol`), así que un docente recibe 403. Sin `seccionId` se usa la primera
sección visible de la sesión, igual que `/semanas`; una sección ajena responde 403 y un
`classId` sin material en esa sección responde 404. `modo: "evaluacion"` responde 400
antes de tocar al proveedor: el tutor no existe en la sala de examen.

La recuperación es búsqueda de texto completo en español, sin embeddings ni pgvector:
`plainto_tsquery('spanish', pregunta)` contra `titulo || ' ' || resumen || ' ' || cuerpo`
de `materiales_clase`, acotada a la sección de la sesión (y a la clase, si viene),
ordenada por `ts_rank` descendente con empate por `clase.orden` y `material.orden`, tope
3 materiales. Si no hay coincidencia léxica se envían los primeros materiales de la
sección y la respuesta lo declara. El índice GIN que respalda la consulta lo crea
`db/migrations/0002_tutor_busqueda.sql` (`pnpm --filter api db:migrate`, idempotente).

El prompt es en español y prohíbe inventar fuentes: los materiales listados son el único
contexto permitido. Las citas son los materiales efectivamente enviados como contexto
(agrupados por clase, porque `citas_tutor` tiene `UNIQUE (consulta_id, semana_numero,
clase_id, seccion_id)`), nunca una paráfrasis del modelo. La consulta y sus citas se
guardan en una sola transacción en `consultas_tutor` y `citas_tutor`.

`OPENAI_API_KEY` se usa solo en la cabecera de la petición al proveedor. Cualquier error
que se propague pasa por un saneador que borra la clave y descarta las cabeceras: la
respuesta 503 lleva solo el estado y el código o mensaje del proveedor. Sin
`OPENAI_API_KEY` u `OPENAI_MODEL` el endpoint responde 503 `servicio_no_disponible` con
un mensaje accionable y el resto de la API sigue funcionando. En tests el proveedor se
inyecta con `buildServer({ tutor })`; la suite nunca llama a la red.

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
