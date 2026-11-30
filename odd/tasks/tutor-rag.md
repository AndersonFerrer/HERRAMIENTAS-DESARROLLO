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

- T1 [S1,S4,S5] Migración `db/migrations/0002_tutor_busqueda.sql` (índice GIN de texto completo en español sobre `materiales_clase`) y recuperación acotada por sección/clase. Route: delegado con superficie API.
- T2 [S1,S2,S7] Módulo `apps/api/src/tutor/{provider,repository,routes,schema}.ts`, inyección opcional del proveedor en `buildServer`, env en `config.ts`, persistencia de consulta y citas, y `POST /tutor/ask` registrado. Route: delegado con superficie API.
- T3 [S1,S5,S7] Pruebas `apps/api/test/tutor.test.ts` con proveedor falso (sin red): recuperación por sección, sección ajena, evaluación rechazada, sin clave 503, persistencia y citas. Route: delegado con superficie API.
- T4 [S3,S6,S7] Web: `HttpTutorAdapter.ask` real, binding del tutor a HTTP en `services.ts`, y ajuste del panel para no mandar sección vacía ni romper con cero citas. Route: inline (superficie web, un solo escritor).
- T5 [S1-S7] Suite completa, builds, verificador independiente (datos, autorización, manejo de clave), guía manual y commits. Route: parent + verificador.

## Log

L1 (user request, verbatim): "actualoza en un commit eso que dices y luego lo de fallos y pendientes sin maquillaje estan correjidos o como? y continuamos con tutor RAG real el proveedor sera openai con gpt-6-luna me dejas para poner la api key en una variable y tambien no se si lo haces con vercel ai sdk y chat sdk para la interfaz porque luego haremos un rediseño de ui/ux porque por ahora esta un poco basica"

L2 (contexto): el commit del puerto quedó en `6cd01dc` (`config.ts` 3000 + tabla del README); los dos templates de entorno siguen diciendo 3001 porque el policy de seguridad me bloquea esas rutas y los edita el usuario. Exploración delegada confirmó: `TutorAnswer`/`TutorRagPort` sin streaming, `HttpTutorAdapter.ask` lanza `notReady`, `MockTutorAdapter` busca subcadenas sólo en títulos de `WEEKS` e ignora `contexto`; `consultas_tutor`/`citas_tutor` ya existen y no tienen código que las escriba; no hay ningún HTTP saliente en la API ni seam para inyectar `fetch`; no existe `tsvector`/GIN/`pgvector` en el esquema; migraciones en `db/migrations/NNNN_*.sql` y los tests las replican. Decisión S3 (sin AI SDK) registrada arriba. Sin cambios de fuente antes de este logbook.
