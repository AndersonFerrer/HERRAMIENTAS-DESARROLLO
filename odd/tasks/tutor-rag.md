# Feature: tutor RAG real (OpenAI + recuperación sobre el contenido del curso)

Branch: `codex/secciones-actividades` · Delivery: ask-on-risk, local work-unit commits only · Baseline: `6cd01dc`
Checks: suite aislada de la API con proveedor inyectado (sin red), builds de API/web; sin navegador, sin rebuild de la base existente. RDD off (global); verificación ordinaria + verificador independiente.

## Specs

S1. "continuamos con tutor RAG real el proveedor sera openai con gpt-6-luna" — el tutor deja de ser plantilla: recupera material real del curso persistido en PostgreSQL, lo envía a un proveedor OpenAI y devuelve respuesta con fuentes. El identificador de modelo NO se cablea: se lee de `OPENAI_MODEL`. No puedo verificar que `gpt-6-luna` exista en la API de OpenAI; si el identificador es inválido, el error del proveedor se devuelve tal cual (503) y se corrige cambiando la variable, no el código.

S2. "me dejas para poner la api key en una variable" — la clave va en `OPENAI_API_KEY`, leída sólo en `apps/api`. Nunca se envía al navegador, no se registra en logs, no se commitea. Sin clave, el endpoint responde 503 `servicio_no_disponible` con mensaje accionable; el resto de la app sigue funcionando.

S3. "tambien no se si lo haces con vercel ai sdk y chat sdk para la interfaz porque luego haremos un rediseño de ui/ux porque por ahora esta un poco basica" — decisión del agente, documentada: **sin Vercel AI SDK ni Chat SDK en esta entrega**. El contrato del port es petición/respuesta (`ask(pregunta, contexto, modo)`), sin streaming; el panel actual es un input con un párrafo y una lista de fuentes. El SDK agregaría una dependencia y una capa de estado que el rediseño va a reemplazar igual. La llamada al proveedor vive aislada en un módulo (`apps/api/src/tutor/provider.ts`), así que adoptar AI SDK después (o cambiar de proveedor) es cambio local, no reescritura. Cuando el rediseño pida chat con streaming, se evalúa `@ai-sdk/react` + `streamText` y se reemplaza ese módulo y el panel.

S4. "recuerda que es un proyecto academico nomas." — sin embeddings ni `pgvector`: recuperación por búsqueda de texto completo en español (`to_tsvector('spanish', …)` + índice GIN) sobre `materiales_clase`, acotada por la sección de la sesión. Sin frameworks nuevos en el front. Sin servicios externos de retrieval.

S5. Exclusión en evaluación: `modo: "evaluacion"` se rechaza con 400 antes de llamar al proveedor, y `consultas_tutor` tiene su propio CHECK que ya no admite ese valor. El tutor no aparece en la sala de examen.

S6. "si pero no la compruebes desde el navegador solo dejame los datos de los usuarios para poder ingresar y probar." — sin automatización de navegador. Verificación por suite aislada con proveedor falso inyectado (nunca red real en tests), builds, y guía manual con los datos de prueba.

S7. Los contratos existentes no cambian de forma incompatible: `TutorAnswer`/`TutorRagPort` quedan igual, `Services` mantiene sus llaves, y el modo mock sigue funcionando sin `VITE_BACKEND_URL`. `BuildServerOptions` gana un campo opcional `tutor` para inyectar el proveedor en tests; los llamadores existentes no cambian.

Assumptions (agent-owned): las citas devueltas son los materiales efectivamente enviados como contexto (máximo 3), no una paráfrasis del modelo — evita inventar fuentes; se persiste la consulta y sus citas en `consultas_tutor`/`citas_tutor` dentro de una transacción; si el retrieval no devuelve nada, se envían los primeros materiales de la sección y la respuesta lo declara; timeout del proveedor por variable (`OPENAI_TIMEOUT_MS`, 20 s) y un reintento no se hace automáticamente.

Contract (fixed seam):
- `POST /tutor/ask` — sesión requerida. Body: `{ pregunta (4–500), seccionId? (ID_RE), classId? (ID_RE), modo: "estudio"|"practica" }`. `seccionId` omitido → primera sección visible de la sesión (`seccionesDeSesion`), igual que `/semanas`. Sección ajena → 403. `classId` de otra sección → 404. `modo="evaluacion"` → 400. Sin proveedor configurado → 503.
- Respuesta: `{ respuesta: string, citas: TutorCitation[] }` con `{ week, classId, seccion: título del material, etiqueta: "S{semana}-C{orden}" }`.
- Recuperación: materiales de la sección (y clase, si viene), `plainto_tsquery('spanish', pregunta)` contra `titulo || resumen || cuerpo`, `ts_rank` descendente, tope 3; empate por `clase.orden, material.orden`.
- Env: `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_BASE_URL` (default `https://api.openai.com/v1`), `OPENAI_TIMEOUT_MS` (default 20000). `config.ts` los expone como opcionales para no romper los `loadConfig({...})` de los tests.

## Tasks

- T1 [S1,S4,S5] Migración `db/migrations/0002_tutor_busqueda.sql` (índice GIN de texto completo en español sobre `materiales_clase`) y recuperación acotada por sección/clase. Route: delegado con superficie API. Verified: `EXPLAIN` usa `idx_materiales_busqueda_es`. Commit: `30c47e6`.
- T2 [S1,S2,S7] Módulo `apps/api/src/tutor/{provider,repository,routes,schema}.ts`, inyección opcional del proveedor en `buildServer`, env en `config.ts`, persistencia de consulta y citas, y `POST /tutor/ask` registrado. Route: delegado con superficie API. Commit: `30c47e6`.
- T3 [S1,S5,S7] Pruebas `apps/api/test/tutor.test.ts` con proveedor falso (sin red). Route: delegado con superficie API. Verified: 19/19. Commit: `30c47e6`.
- T4 [S3,S6,S7] Web: `HttpTutorAdapter.ask` real, binding del tutor a HTTP en `services.ts`, y ajuste del panel. Route: inline. Verified: build web y test de adapter. Commit: `64b2c00`.
- T5 [S1-S7] Suite completa, builds, verificador independiente, guía manual y commits. Route: parent + verificador. Verified: 150/150, builds OK, S1-S7 met. Commits: `30c47e6`, `64b2c00`, `a2c05e8`.

## Log

L1 (user request, verbatim): "actualoza en un commit eso que dices y luego lo de fallos y pendientes sin maquillaje estan correjidos o como? y continuamos con tutor RAG real el proveedor sera openai con gpt-6-luna me dejas para poner la api key en una variable y tambien no se si lo haces con vercel ai sdk y chat sdk para la interfaz porque luego haremos un rediseño de ui/ux porque por ahora esta un poco basica"

L2 (contexto): el commit del puerto quedó en `6cd01dc` (`config.ts` 3000 + tabla del README); los dos templates de entorno siguen diciendo 3001 porque el policy de seguridad me bloquea esas rutas y los edita el usuario. Exploración delegada confirmó: `TutorAnswer`/`TutorRagPort` sin streaming, `HttpTutorAdapter.ask` lanza `notReady`, `MockTutorAdapter` busca subcadenas sólo en títulos de `WEEKS` e ignora `contexto`; `consultas_tutor`/`citas_tutor` ya existen y no tienen código que las escriba; no hay ningún HTTP saliente en la API ni seam para inyectar `fetch`; no existe `tsvector`/GIN/`pgvector` en el esquema; migraciones en `db/migrations/NNNN_*.sql` y los tests las replican. Decisión S3 (sin AI SDK) registrada arriba. Sin cambios de fuente antes de este logbook.

L3 (T1-T3 evidence): worker delegado. RED en dos etapas (`ERR_MODULE_NOT_FOUND src/tutor/provider.js`; luego 15/17 fallos con la ruta sin registrar) → GREEN 19/19. Migración `0002` idempotente y verificada con `EXPLAIN` (`Bitmap Index Scan on idx_materiales_busqueda_es`). Desviación forzada por el esquema: `consultas_tutor` exige `rol_alumno='alumno'` (CHECK + FK compuesta), así que un docente recibe 403 en lugar de un 500 de base; queda documentado como límite del esquema, no como bug.

L4 (T4 evidence): `HttpTutorAdapter.ask` real (POST `/tutor/ask`, omite `seccionId` vacío), `services.ts` bindea tutor HTTP, panel sin bloque de fuentes vacío y sin colisiones de key. Test de adapter añadido (9/9 en el archivo). Build web OK.

L5 (verificación independiente): verificador `gentle-ai-verify`, S1-S7 **met**, sin bloqueadores. Clave: 6 escenarios con stub en loopback (401 con eco de la clave, 500 HTML, 200 HTML, JSON roto, 200 con la clave en el contenido, red/timeout) → 0 filtraciones en cuerpo, cabeceras, logs y mensajes. Autorización: sección ajena 403, docente 403 (imposible en el esquema, confirmado insertando a mano), `evaluacion` 400 con **0** llamadas al proveedor, `classId` ajeno 404, sin sesión 401, límites 3/4/500/501 chars. Citas = material enviado (≤3), nada inventado; el fallback sin coincidencia cita los primeros materiales. Datos: éxito +1 consulta +3 citas; 403/400/503 sin cambios; rollback probado rompiendo `citas_tutor` a propósito. Regresión: `GET /semanas`, `GET /clases/1`, `POST /entregas`, `GET /entregas/mias` byte-idénticos contra `6cd01dc`.

L6 (advisories y corrección): el verificador reportó que el mensaje 503 arrastraba hasta 300 caracteres del cuerpo del proveedor (HTML incluido). `apps/api/test/tutor-proveedor.test.ts` escrito primero → RED con el marcado en el mensaje → `sanearMensaje` ahora quita etiquetas y recorta a 160 → GREEN 5/5. Segundo advisory aceptado: las citas se agrupan por clase porque `citas_tutor` no admite dos filas de la misma clase, así que 3 materiales de 2 clases devuelven 2 citas; se documenta en vez de migrar el esquema.

L7 (closed): suite 150/150, 0 skipped; builds api/web sin errores TS; commits `30c47e6` (API + migración + docs), `64b2c00` (web), `a2c05e8` (tracking y guía). Fuera del repositorio y a cargo del usuario: colocar `OPENAI_API_KEY` y `OPENAI_MODEL` en el entorno de `apps/api` y correr `pnpm --filter api db:migrate` sobre su base; los dos templates de entorno siguen con el puerto 3001 porque el policy bloquea esas rutas. `gpt-6-luna` no se puede validar desde el código: si OpenAI lo rechaza, se cambia la variable. Siguiente paso natural: rediseño UI/UX del panel, y ahí se decide si el chat pasa a streaming con Vercel AI SDK.

L8 (defecto de recuperación reportado por el usuario): preguntó «¿cómo se declaran y usan las variables?» y el tutor respondió que no había material, aunque la semana 4 sí lo tiene. Medido en base desechable con el seed real: lexemas de la pregunta `com, decl, usan, variabl`; `usan` no aparece en ningún material, y `plainto_tsquery` (AND) exige todos → **0 filas**, así que se caía al fallback de los primeros materiales. `websearch_to_tsquery` también da 0. Con OR: 5 filas, semana 4 primera (rank 0.0531). Corregido en `apps/api/src/tutor/retrieval.ts`: el tsquery ahora es el OR de los lexemas (`string_agg` sobre `tsvector_to_array`, vacío si la pregunta es sólo stopwords) y el ranking mantiene `ts_rank`. Verificado con `EXPLAIN`: sigue usando `Bitmap Index Scan on idx_materiales_busqueda_es`. Pruebas nuevas `apps/api/test/tutor-recuperacion.test.ts` (4): RED en la primera (caía al fallback) → GREEN 4/4; cubre el caso reportado, coincidencia exacta, sin coincidencia y aislamiento por sección. Suite 159/159. No se agregó pgvector: el fallo era de semántica de la consulta, no de representación vectorial.
