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
| `OPENAI_EMBEDDING_MODEL` | `text-embedding-3-small` | Modelo de embeddings del tutor híbrido. La columna `vector(1536)` es fija: un modelo con otra dimensión exige migración y re-embebido (ver «Búsqueda híbrida») |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | Base de la API de OpenAI; el tutor usa la Responses API (`/responses`) |
| `OPENAI_TIMEOUT_MS` | `20000` | Timeout de la llamada al proveedor (`AbortSignal.timeout`); no hay reintento automático |

## Comandos

```bash
pnpm --filter api dev        # servidor con recarga
pnpm --filter api build      # compila a dist/
pnpm --filter api start      # ejecuta dist/index.js
pnpm --filter api test       # tests de integración (base algo_plataforma_test)
pnpm --filter api db:migrate # bootstrap + migraciones pendientes
pnpm --filter api embeddings:backfill # re-embebe lo pendiente (idempotente)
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
| `POST` | `/clases/:claseId/materiales?seccionId=` | docente dueño | Crea un bloque al final de la sección; responde 201 con el bloque |
| `DELETE` | `/clases/:claseId/materiales/:materialId` | docente dueño | Elimina un bloque de su clase y sección; responde 204 |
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
| `POST` | `/tutor/ask` | alumno | Pregunta al tutor RAG: recupera material de su sección, suma la situación del propio alumno (pendientes, notas, prácticas) y responde con citas |

El runner es un intérprete PSeInt **estricto**: toda variable se declara con
`Definir ... Como ...` antes de usarse y su tipo se aplica al asignar y al `Leer`
(`Entero` trunca decimales, `Real` no acepta texto, `Cadena` no acepta números,
`Logico` solo `Verdadero/Falso`, `Caracter` exactamente un carácter). Los nombres no
distinguen mayúsculas. La validación de declaraciones ocurre antes de ejecutar, así que
un error de este tipo no produce salidas parciales.

Ejecuta secuenciales, condicionales, repetitivas, `Segun`, subprocesos y funciones
(resultado por variable homónima o `Retornar`, parámetros `Por Valor` —por defecto— y
`Por Referencia`, recursividad), arreglos 1-based (`Dimension a[5]`, `m[3,4]`, `[ ]`),
`Escribir ... Sin Saltar`, varias instrucciones por línea con `;`, y
`Borrar`/`Limpiar` (con o sin `Pantalla`) y `Esperar` como no-op. Funciones integradas: `Abs`, `RC`,
`Trunc`, `Redon`, `Longitud`, `Mayusculas`, `Minusculas`, `SubCadena`,
`ConvertirANumero`, `ConvertirATexto`, `Aleatorio`, `Azar`, `Sen`, `Cos`, `Tan`, `Exp`
y `Log`.

Límites: código de 8 KB, 20 entradas de hasta 200 caracteres, 500 líneas y 50 000
caracteres de salida, 100 000 pasos, 200 llamadas recursivas y 10 000 elementos por
arreglo. Los errores de ejecución se devuelven en `errores` con `exitCode: 1`; los
errores de validación HTTP conservan el formato de error de la API.

El frontend usa autenticación, secciones, contenido, actividades, runner y entregas HTTP
cuando `VITE_BACKEND_URL` está definido. El tutor ya tiene backend real (`POST /tutor/ask`);
el panel web sigue en mock hasta que su adapter HTTP lo consuma.

### Material de clase

`POST /clases/:claseId/materiales?seccionId=` agrega un bloque al final de la sección
del docente y responde 201 con `{ id, titulo, resumen, cuerpo }`. Sin `seccionId` usa la
primera sección de la sesión, igual que `/semanas`; una sección ajena o inexistente
responde 403 y una clase inexistente 404.

`titulo` (1–160), `resumen` (0–240, opcional) y `cuerpo` (1–20 000) se validan ya
recortados: título o cuerpo vacíos, o cualquier campo fuera de rango, responden 400
sin cambiar ninguna fila. `DELETE /clases/:claseId/materiales/:materialId` responde 204
y exige que el bloque pertenezca a la clase de la ruta y a una sección del docente (un
bloque de otra clase responde 404 y una sección ajena 403).

El `orden` nuevo es `max(orden) + 1` dentro de la transacción que bloquea la fila de
`secciones`, así que dos altas simultáneas sobre la misma clase y sección se serializan
y no chocan con `UNIQUE (clase_id, seccion_id, orden)`. El bloque nace con `embedding`
y `embedding_modelo` en NULL: guardarlo nunca llama al proveedor de embeddings y el
tutor lo re-embebe en su siguiente consulta.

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
Responde `{ respuesta, citas }`: cada cita trae `tipo` (`clase`, `entrega` o
`actividad`), `etiqueta` y `href`. Las de `clase` conservan `week`, `classId` y
`seccion`; las de `entrega` y `actividad`, un `detalle` con el título. La sesión debe
ser de un alumno: `consultas_tutor` solo admite filas de alumnos (`fk_consultas_alumno`
+ `ck_consultas_rol`), así que un docente recibe 403. Sin `seccionId` se usa la primera
sección visible de la sesión, igual que `/semanas`; una sección ajena responde 403 y un
`classId` sin material en esa sección responde 404. `modo: "evaluacion"` responde 400
antes de tocar al proveedor: el tutor no existe en la sala de examen.

La recuperación es híbrida: búsqueda de texto completo en español **más** similitud
vectorial, sin que una reemplace a la otra. El camino léxico es el de siempre
(`tsquery` con el **OR** de los lexemas de la pregunta —con `plainto_tsquery` una
sola palabra ausente anulaba la búsqueda— contra `titulo || ' ' || resumen || ' '
|| cuerpo` de `materiales_clase`, acotado a la sección de la sesión y a la clase si
viene, ordenado por `ts_rank` descendente) y lo respalda el índice GIN de
`db/migrations/0002_tutor_busqueda.sql`. El camino vectorial ordena por distancia
coseno (`embedding <=> $vector`) los materiales que ya tienen vector del modelo
configurado. Las dos listas se fusionan con Reciprocal Rank Fusion (k=60) y se
envían los 3 mejores; si ninguna produjo fuente se envían los primeros materiales
de la sección y la respuesta lo declara (`sinCoincidencia`).

Sin `embedder` (o si el proveedor de embeddings falla, la pregunta no se puede
embeber o el material todavía no tiene vector) la respuesta es exactamente la
léxica: el tutor **nunca** responde 500 por embeddings. Un material sin vector no
participa del camino vectorial: no se inventa similitud. En tests el embedder se
inyecta con `buildServer({ embeddings })` y la suite no toca la red.

El prompt es en español y prohíbe inventar fuentes: los materiales listados son el único
contexto permitido. Las citas de clase son los materiales efectivamente enviados como
contexto (agrupados por clase, porque `citas_tutor` tiene `UNIQUE (consulta_id,
semana_numero, clase_id, seccion_id)`), nunca una paráfrasis del modelo. La consulta y sus
citas de clase se guardan en una sola transacción en `consultas_tutor` y `citas_tutor`.

Las citas dependen de la pregunta (`apps/api/src/tutor/citas.ts`). Una pregunta sobre los
datos del propio alumno —notas, calificaciones, pendientes, entregas, vencimientos,
actividades— cita su expediente: las notas enlazan a `/entregas` y cada pendiente a
`/practica/:id` o `/evaluacion/:id` según su tipo. Esas citas no se persisten en
`citas_tutor` (esa tabla exige semana y clase) porque el expediente ya se deriva de las
tablas; solo se guardan las de material. Una pregunta sobre el contenido del curso cita
las clases cuyo material coincidió; sin coincidencia léxica ni vectorial no se citan
clases de relleno, salvo que la pantalla esté dentro de una clase (`classId`).

La respuesta manda sobre el filtro: si el texto nombra una etiqueta `[S<semana>-C<orden>]`
(con o sin corchetes), esa clase —de entre las recuperadas— se enlaza aunque la intención
hubiera sido del expediente o no hubiera coincidencia. Así nunca hay una clase citada en
el texto sin su enlace en «Fuentes».

#### Situación del alumno en el prompt

El tutor conoce la situación **del alumno de la sesión**: sus exámenes y tareas
pendientes con vencimiento, las notas de sus entregas y el estado de sus prácticas
(`sin_entrega`, `entregada`, `calificada`). `apps/api/src/tutor/expediente.ts` arma ese
expediente con tres consultas acotadas —actividades visibles (`publicada`/`cerrada`)
sin entrega suya, sus entregas con `notaFinal` de `v_notas_entregas` y sus prácticas—
y el proveedor lo recibe como un bloque de texto dentro del mensaje del alumno:

```text
SITUACIÓN DEL ALUMNO (solo sus datos):
Resumen: 5 pendientes · 2 por calificar · 2 calificadas · 4 prácticas.
Pendientes (5):
- [tarea] Tarea pasada: matrices — vence 2026-11-28T21:58:00.000Z (vencida)
  …
Notas (4):
- [practica] Práctica 2: condicionales — entregada 2026-11-30T13:00:00.000Z — por calificar
  …
Prácticas (4):
- Práctica 3: bucles — calificada — vence 2026-11-25T21:58:00.000Z
  …
```

- **De la sesión, nunca del payload:** el alumno sale del token (igual que en el resto
de la API) y las secciones de `seccionesDeSesion()`; no hay parámetro para pedir el
expediente de otro alumno y ninguna consulta puede leer sus filas.
- **Acotado:** 10 filas por lista (pendientes, notas, prácticas), ordenadas por
vencimiento más cercano y entrega más reciente. El resumen lleva los totales reales,
así que una lista recortada no cambia las cifras. Los títulos se recortan a 100
caracteres para no inflar el prompt.
- **Solo en el prompt:** el expediente no se devuelve al cliente. `POST /tutor/ask`
sigue respondiendo `{ respuesta, citas }` y no hay endpoint de expediente; la ventana
flotante del rediseño lo consumirá cuando exista.
- **Honestidad numérica:** una regla del sistema limita las cifras propias a ese
bloque; si un dato no está, el tutor dice que no lo tiene en vez de estimarlo.
- **Sin memoria de conversación:** cada consulta es independiente. No se leen
consultas anteriores ni se envía historial al proveedor; el chat puede mostrar la
última respuesta, pero el modelo no ve turnos previos.
- **Degradación:** si construir el expediente falla, la consulta se responde sin el
bloque y el motivo queda en el log del servidor; la consulta nunca se cae por ello.

`OPENAI_API_KEY` se usa solo en la cabecera de la petición al proveedor. Cualquier error
que se propague pasa por un saneador que borra la clave y descarta las cabeceras: la
respuesta 503 lleva solo el estado y el código o mensaje del proveedor. Sin
`OPENAI_API_KEY` u `OPENAI_MODEL` el endpoint responde 503 `servicio_no_disponible` con
un mensaje accionable y el resto de la API sigue funcionando. En tests el proveedor se
inyecta con `buildServer({ tutor })`; la suite nunca llama a la red.

### Búsqueda híbrida (pgvector)

`db/migrations/0003_tutor_embeddings.sql` crea la extensión `vector` y agrega a
`materiales_clase` tres columnas nullable —`embedding vector(1536)`,
`embedding_modelo text`, `embedding_actualizado_en timestamptz`— más el índice HNSW
parcial `idx_materiales_embedding` (`vector_cosine_ops`, `where embedding is not null`).
Es aditiva e idempotente, no toca datos ni columnas existentes y se aplica con
`pnpm --filter api db:migrate`. El índice GIN léxico de la migración 0002 sigue siendo
el que resuelve los términos exactos del curso (`Definir`, `Como Real`, `<-`,
`Escribir`); el vector cubre sinónimos y paráfrasis.

Los vectores se piden con el paquete oficial `openai` (`client.embeddings.create`,
`encoding_format: "float"` para recibir arreglos numéricos) con la misma `OPENAI_API_KEY`,
`OPENAI_BASE_URL` y `OPENAI_TIMEOUT_MS` del tutor y `OPENAI_EMBEDDING_MODEL` como modelo
(default `text-embedding-3-small`). El texto que se embebe es el mismo que indexa el GIN:
`titulo + resumen + cuerpo`.

- **Degradación:** sin clave, sin red o con el proveedor caído la recuperación sigue
  siendo léxica y `POST /tutor/ask` responde igual; los errores de embeddings se
  sanean y se descartan. Si el material no tiene vector, no entra al ranking vectorial.
- **Auto-curación:** al editar un bloque (`PUT /clases/:claseId/materiales/:materialId`)
  su embedding se invalida en la misma sentencia (`embedding = null`), y al crear uno
  (`POST /clases/:claseId/materiales`) nace sin vector: ningún guardado del docente
  llama al proveedor. La siguiente consulta del tutor re-embebe
  hasta 10 materiales pendientes de la sección antes de buscar.
- **Backfill completo:** `pnpm --filter api embeddings:backfill` embebe en lotes todo lo
  que no tenga vector o tenga un `embedding_modelo` distinto al configurado, e imprime
  cuántos materiales procesó (`sin pendientes` si no había nada). Es idempotente y se
  niega a correr sin `OPENAI_API_KEY`; nunca imprime la clave.
- **Cambiar de modelo:** `OPENAI_EMBEDDING_MODEL` identifica el modelo y se guarda en
  `embedding_modelo`, pero la columna tiene 1536 dimensiones fijas. Cambiar a un modelo
  con otra dimensión exige una migración nueva y volver a embeber todo; con la misma
  dimensión basta el modelo nuevo y el backfill, que re-embebe los vectores del modelo
  anterior (un vector de otro modelo se trata como ausente).

**No ejecutar `db/rebuild.sh` para activar esta funcionalidad**: basta la migración.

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
