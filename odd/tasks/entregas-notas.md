# Feature: entregas, notas e incidencias reales (persistencia PostgreSQL)

Branch: `codex/secciones-actividades` · Delivery: ask-on-risk, local work-unit commits only · Baseline: `99e7878`
Commits: `08f8f05` (seam), `db850df` (API), `ca256bc` (web) · Checks: suite aislada de la API, builds de API/web, sondas independientes de integridad; sin navegador, sin rebuild de la base existente. RDD off (global); verificación ordinaria.

## Specs

S1. "vayamos por el punto 2." — Punto 2 del plan aceptado: las entregas de alumnos, las calificaciones docentes y las incidencias de visibilidad dejan de vivir en `localStorage` del navegador (`apps/web/src/features/evaluation/store.ts`) y pasan a persistir en PostgreSQL sobre el esquema existente (`entregas`, `calificaciones`, `entrega_rubrica`, `incidencias_visibilidad`). Sin rebuild ni migración destructiva; los usuarios y datos actuales se conservan.

S2. "Bloquear re-entrega solo si ya está calificada" — Un alumno puede re-entregar mientras la entrega no tenga fila en `calificaciones`: se actualiza `codigo` y se reemplazan sus incidencias, sin crear una segunda entrega (`UNIQUE (actividad_id, alumno_id)`). Si ya existe calificación, la re-entrega se rechaza con 409 y la nota, el feedback y la rúbrica quedan intactos.

S3. "recuerda que es un proyecto academico nomas." — Se conserva la arquitectura actual (React + Fastify + pg, un solo esquema, sin tenancy por sección). La autoridad es la sesión, nunca el payload: el alumno solo entrega y lee lo suyo; el docente solo lee y califica entregas de secciones que le pertenecen (`secciones.docente_id`).

S4. Reglas de dominio: el esquema impone lo estructural (matrícula activa y actividad no borrador en `fn_validar_entrega`; rúbrica completa, `nota_manual` NULL con rúbrica y docente dueño en `fn_validar_calificacion`; `puntaje <= max_puntos` en `fn_validar_entrega_rubrica`), y la API aplica la ventana `inicio/fin` antes de escribir. Las calificaciones se escriben en orden `entrega_rubrica` → `calificaciones` porque el trigger exige el detalle completo al insertar la nota.

S5. "si pero no la compruebes desde el navegador solo dejame los datos de los usuarios para poder ingresar y probar." — Sin automatización de navegador. Las pantallas que hoy muestran banners de "conexión pendiente" (ReviewsPage, ReviewPage, GradebookPage, ActivitiesPage, TeacherDashboard) pasan a mostrar datos reales; la verificación es por suite aislada y builds, más una guía manual.

S6. Las 103 pruebas actuales y los contratos existentes siguen pasando sin ediciones incompatibles: `Services` gana una llave nueva, ningún método existente cambia de firma, y el modo mock sigue funcionando cuando `VITE_BACKEND_URL` no está definido.

Assumptions (agent-owned, revisables): `entregado_en` lo fija el servidor (`now()`), no el cliente; la entrega se rechaza fuera de la ventana `inicio/fin` de la actividad aunque el estado sea `publicada`; el docente puede recalificar cuantas veces quiera (upsert sobre `calificaciones`); `"tab-hide"` del puerto se mapea a `'tab_hide'` de la base; las incidencias se envían dentro del payload de entrega y se reemplazan en cada re-entrega.

Contract (fixed seam):
- `packages/ports`: `EntregaPort` con `registrarEntrega({assignmentId, codigo, incidencias})`, `listarEntregas()` (alumno), `listarEntregasPorSeccion(seccionId)` (docente), `obtenerEntrega(id)`, `calificarEntrega(id, {notaManual?, feedback?, detalleRubrica?})`.
- HTTP: `POST /entregas` → 201 Submission · `GET /entregas/mias` → Submission[] · `GET /entregas?seccionId=` → EntregaResumen[] · `GET /entregas/:id` → EntregaDetalle · `PUT /entregas/:id/calificacion` → EntregaDetalle.
- Reutiliza `exigirSesion`, `seccionesDeSesion`, `puedeVerSeccion`, `ID_RE`, `parsear`, `errores.*`, el patrón transaccional y el mapeo de errores PG de `actividades/repository.ts`.

## Tasks

- T1 [S1,S6] Puertos, tipos compartidos, adapters mock/http y wiring de `Services`. Route: inline (dueño del seam compartido). Verified: adapter tests RED (módulo inexistente) → GREEN 8/8, build completo. Commit: `08f8f05`.
- T2 [S1,S3,S4] Dominio API `apps/api/src/entregas/*` con repositorio transaccional y rutas, más pruebas funcionales e integridad. Route: inline (superficie backend, un solo escritor). Verified: `entregas.test.ts` 7/7. Commit: `db850df`.
- T3 [S1,S2,S5] Consumidores web reales: entrega de examen con incidencias, revisiones, calificación, registro de notas, contadores de actividades y retiro de banners. Route: inline para las pantallas de listado + writer delegado para `ExamRoomPage` (context backstop). Verified: build web, `store.ts` eliminado sin importadores. Commit: `ca256bc`.
- T4 [S1-S6] Suite completa aislada, builds, verificador independiente, guía manual y commits de unidad. Route: parent + verificador independiente. Verified: 117/117, builds API/web, 27 sondas independientes. Commits: los tres anteriores.

## Log

L1 (user request, verbatim): "vayamos por el punto 2."

L2 (product rule, verbatim): "Bloquear re-entrega solo si ya está calificada" — elegido sobre "Permitir siempre, conservando la nota" y "Permitir siempre, borrando la calificación".

L3 (contexto y evidencia): Punto 2 proviene del plan consolidado de la feature anterior (`odd/tasks/secciones-actividades.md` L10 y memoria Engram obs. 2476): "Later deliveries/grades/incidents backend and tutorRAG". Exploración delegada confirmó que el esquema ya soporta el dominio completo (tablas, triggers y vista `v_notas_entregas`) y que hoy no existe ningún puerto de entregas: el estado vive en `apps/web/src/features/evaluation/store.ts` con claves `algo.submissions.v1` / `algo.incidents.v1`. RDD leído: off (global). Sin cambios de fuente antes de este logbook.

L4 (T1 evidence): Adapter tests written first against a missing module → RED (`HttpEntregaAdapter` no exportado) → GREEN 8/8, con los 6 casos previos intactos (mismas URLs, `credentials: include`, token, `null` en 404 y mensaje de conflicto). `pnpm -r build` exit 0 con `tsc` de api y `tsc -b`+Vite de web.

L5 (T2 evidence): `apps/api/src/entregas/{schema,repository,routes}.ts` + registro en `server.ts`. `entregas.test.ts` RED inicial (import inexistente) → 6/7 → corrección de expectativa de código de estado (docente ajeno responde 404, no 403, para no filtrar existencia) → GREEN 7/7. El trigger de calificaciones obliga a insertar `entrega_rubrica` antes de `calificaciones`; se respeta en el repositorio.

L6 (T3 evidence): pantallas de listado migradas inline (DeliveriesPage, ReviewsPage, TeacherDashboard, ReviewPage, GradebookPage, ActivitiesPage, EvaluationListPage). `ExamRoomPage` reescrito por writer delegado por context backstop: incidencias en buffer de estado hasta la entrega, `entregar()` async, rechazo visible. El writer reportó un consumidor extra de `store.ts` (`EvaluationListPage.tsx:8`) que mi grep previo no cubrió; el parent lo migró inline y después borró `store.ts`. Build web exit 0.

L7 (verificación independiente): verificador `gentle-ai-verify` con 27 sondas propias sobre base desechable (nunca `algo_plataforma`). S1-S4 met; Risk items 1, 2 y 4 met. Integridad por `sha256(jsonb_agg)` de las cuatro tablas antes/después de 16 mutaciones rechazadas: hash idéntico. Concurrencia: 2 entregas simultáneas → 1 fila y 201/201; 8 rondas calificar‖re-entregar → `codigo` final siempre coherente; 2 calificaciones simultáneas → 1 nota, rúbrica sin duplicar; cero 500 y cero deadlocks. Sus 5 sondas de concurrencia quedaron como `apps/api/test/entregas-concurrencia.test.ts`.

L8 (closed): suite completa 117/117, 0 skipped (103 previas + 7 de entregas + 2 de adapter + 5 de concurrencia); builds de api y web; `store.ts` eliminado y sin importadores. Commits de unidad: `08f8f05` seam (5 archivos), `db850df` API + docs, `ca256bc` web. El aviso de slice de la rama está inflado por `65ff2d2` (borrado de `node_modules`), no por esta feature; frontera real: seam / API / web. `apps/api/src/config.ts` (puerto 3000) sigue sin stagear por decisión del usuario, y `.atl/*` queda fuera. Advisories abiertos: la fila `PORT` del README de la API sigue documentando 3001 hasta que ese cambio se commitee; `lockActividad` serializa entregas y calificaciones de una misma actividad (throughput acotado por actividad, sin fallos). Siguiente paso del usuario: probar el flujo A1/B2 con `docs/entregas-notas.md`. Fuera de alcance: tutor RAG real.

L9 (incidente en prueba manual del usuario): el navegador bloqueaba `PUT /entregas/:id/calificacion` con `Method PUT is not allowed by Access-Control-Allow-Methods in preflight response`. Causa: `apps/api/src/server.ts` registraba `@fastify/cors` sin `methods` y el plugin usa `GET,HEAD,POST` por defecto, así que **todo** PUT/DELETE del frontend fallaba en el preflight, incluidos `/actividades`, `/secciones` y materiales: defecto preexistente, invisible porque la feature anterior no verificó en navegador. Corrección: `methods: ["GET","HEAD","POST","PUT","DELETE"]` explícito (sin PATCH: no hay rutas PATCH).

Evidencia: `apps/api/test/cors.test.ts` RED con `PUT falta en Access-Control-Allow-Methods ("GET,HEAD,POST")` → GREEN. Verificador independiente: diferencial base `0bf87fa` vs candidato con **solo** `access-control-allow-methods` distinto; ACAO/credenciales/headers ecoados idénticos; origen ajeno nunca reflejado; preflight + PUT real 200 con la nota persistida; base 117/117, candidato 125/125; build exit 0. Sondas del verificador incorporadas como tests (métodos exactos, segundo `CORS_ORIGIN`, headers en respuestas reales, preflight inválido) más un caso de punta a punta en `entregas.test.ts`. Commit: `a78dd80`. Sin cambios de esquema; `apps/api/src/config.ts` sigue sin stagear.
