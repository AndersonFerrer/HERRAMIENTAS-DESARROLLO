# Feature: chat del tutor con herramientas de consulta (datos primero, ventana en el rediseño)

Branch: `codex/secciones-actividades` · Delivery: ask-on-risk, local work-unit commits only · Baseline: `93cfd68`
Checks: suite aislada con proveedor falso (sin red), builds; sin navegador. RDD off (global).

## Specs

S1 (user request, verbatim): "lo que me gustaria agregar es un chat con una ventana flotante para que pueda preguntar lo mismo en general y aparte sumarle herramientas de consultas por ejemplo de examenes o tareas pendientes, consulta de notas por sus entregas hechas y tambien sobre practicas." — El tutor debe poder responder sobre la situación del propio alumno: (a) exámenes y tareas pendientes, (b) notas de sus entregas hechas, (c) prácticas. La ventana flotante es de UI y queda para el rediseño.

S2 (user decision, verbatim, elegida sobre "ventana flotante ya" y "todo junto dentro del rediseño"): "Datos del chat ahora, ventana en el rediseño" — esta entrega construye sólo la capa de datos y su efecto en la respuesta. Nada de contenedor visual nuevo.

S3 (user constraint, verbatim): "Por ahora no quiero memoria" — Cada consulta es independiente: no se leen consultas anteriores ni se envía historial al proveedor. El chat puede mostrar la última respuesta, pero el modelo no ve turnos previos.

S4. Autoridad y privacidad: el expediente se construye con la sesión, nunca con un id del payload. Sólo datos del alumno en sesión y de sus secciones visibles. Ningún dato de otro alumno puede aparecer en el bloque, ni siquiera agregado.

S5. Honestidad numérica: el bloque de situación es la única fuente permitida para cifras propias (notas, pendientes, fechas). Si un dato no está en el bloque, el tutor lo dice en vez de estimarlo.

S6. Tamaño acotado: topes de filas por sección del expediente (pendientes 10, notas 10, prácticas 10) y textos recortados, para no inflar el prompt ni el costo.

S7. Contratos estables: `POST /tutor/ask` mantiene su forma y su validación; modo mock sin backend sigue funcionando; `TutorAnswer`/`TutorRagPort` sin cambios.

S8 (inherited): "si pero no la compruebes desde el navegador" — verificación por suite con proveedor falso, builds y guía manual.

Assumptions (agent-owned): el expediente viaja como bloque de texto dentro del `input` (no como tool-calling: tres consultas fijas, datos chicos, determinista y auditable); se calcula por consulta con tres queries acotadas; no se agrega endpoint nuevo (`GET /tutor/expediente` queda para cuando la ventana lo necesite); las notas se muestran con `notaFinal` y el estado "por calificar"; las fechas van en ISO y en la zona del servidor.

Contract (fixed seam):
- `apps/api/src/tutor/expediente.ts`: `construirExpediente(pool, { usuarioId, secciones }): Promise<Expediente>` con `{ pendientes: FilaPendiente[], notas: FilaNota[], practicas: FilaPractica[], resumen: {...} }`, topes de S6.
  - pendientes: actividades visibles para el alumno (estado `publicada`/`cerrada`) sin entrega suya, con `titulo`, `tipo`, `ventanaFin`, `vencida`.
  - notas: sus entregas con `notaFinal` (o `null` si sigue sin calificar), `titulo`, `tipo`, `entregadoEn`, `revisada`.
  - practicas: actividades de tipo `practica` con su estado (sin entrega / entregada / calificada).
- `apps/api/src/tutor/provider.ts`: el prompt suma el bloque `SITUACIÓN DEL ALUMNO` y una regla que prohíbe inventar cifras y limita su uso a preguntas sobre el propio alumno.
- `apps/api/src/tutor/routes.ts`: arma el expediente tras validar sesión y sección, antes de llamar al proveedor; un fallo del expediente no rompe la consulta (se responde sin bloque y se registra en el log).

## Tasks

- T1 [S1,S4,S5,S6] `expediente.ts` con las tres consultas acotadas y el resumen. Verified: topes y totales reales por `count(*) over ()`. Commit: `3346808`.
- T2 [S1,S5,S7] Bloque en el prompt + reglas 9 y 10 + wiring con degradación. Verified: sin expediente el mensaje conserva su formato (diferencial del worker). Commit: `3346808`.
- T3 [S1,S4,S5,S8] Pruebas `apps/api/test/tutor-expediente.test.ts` con proveedor falso. Verified: 12/12. Commit: `3346808`.
- T4 [S1-S8] Suite, builds, verificador independiente, docs y commits. Verified: 185/185, builds OK, 48 sondas del verificador sin bloqueadores. Commit: `3346808`.

## Log

L1 (user request, verbatim): "lo que me gustaria agregar es un chat con una ventana flotante para que pueda preguntar lo mismo en general y aparte sumarle herramientas de consultas por ejemplo de examenes o tareas pendientes, consulta de notas por sus entregas hechas y tambien sobre practicas. Por ahora no quiero memoria."

L2 (decision, verbatim): "Datos del chat ahora, ventana en el rediseño".

L3: Decisión de arquitectura: snapshot determinista en el prompt en lugar de tool-calling, porque son tres consultas fijas sobre datos chicos y así el comportamiento es auditable y testeable sin red. El runner (auditado antes de empezar) no ejecuta arreglos ni subalgoritmos, así que el expediente **no** puede basarse en resultados de ejecución: describe estado de entrega y nota, no corrección de código. Sin cambios de fuente antes de este logbook.

L4 (verificación independiente y cierre): el verificador `gentle-ai-verify` corrió 48 sondas propias sobre bases desechables: dos alumnos de la misma sección (uno con 4 entregas y 3 notas, otro sin nada) no se ven entre sí; forzar `alumnoId`/`usuarioId` en el payload devuelve 200 usando el alumno de la sesión (zod descarta las claves); sección con matrícula retirada y sección ajena no entran; los cuerpos de respuesta tienen exactamente las llaves `citas`/`respuesta` y los errores sólo `error`; la degradación forzada de las tres consultas responde 200 sin bloque; no se lee historial (`grep consultas_tutor` sólo encuentra el insert); `notaFinal` coincide con `v_notas_entregas`, una nota 0 no se informa como "por calificar" y una actividad entregada no aparece como pendiente. Advisory aplicado: las listas vienen recortadas a 10 pero el resumen cuenta 12, así que el bloque ahora rotula «(12, se listan 10)» y la regla 10 prohíbe contar guiones. Advisory aceptado sin cambio: `pendientes` incluye actividades cuya ventana aún no abre, porque el contrato las define así. Suite final 185/185; build de API sin errores. Siguiente paso: la ventana flotante, dentro del rediseño.
