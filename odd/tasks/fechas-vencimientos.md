# Feature: fechas legibles y vencimientos validados

Branch: `codex/secciones-actividades` · Delivery: ask-on-risk, local work-unit commits only · Baseline: `25149e8`
Checks: suite de la API, build de web, detector; sin navegador.

## Specs

S1 (user request, verbatim): "encargate de no mostrar horas en timestamps en web porque por ahi vi en el tutor que lo hacias encargate de todas las fechas u horarios se muestren respectivamente como debe ser al usuario" — toda fecha u hora que vea el alumno o el docente debe estar formateada para leerse, no cruda. Donde la hora no aporta (fecha de una actividad vencida, vencimiento de una tarea) se muestra sólo la fecha; donde sí aporta (una entrega, una incidencia, un reloj) se muestra la hora. Nunca ISO, nunca `Z`, nunca milisegundos.

S2 (user request, verbatim): "encargues de validar las evaluaciones osea practicas exmenes o tareas si es que tienen fecha de vencimiento mostrarlos como vencidas y que no puedan volver a entregarlas porque por ahora nse valida creo en frontend aunque imagino si es que haces una entrega debe fallar por el backend" — la lista de evaluación debe marcar **Vencida** cuando la ventana cerró, y la sala debe impedir entregar en ese estado mostrando por qué. El backend ya rechaza con 409 ("La ventana de entrega de esta actividad está cerrada") y esa sigue siendo la autoridad; la UI no lo duplica, lo refleja.

S3. Una única fuente de formato en el cliente (`apps/web/src/lib/fechas.ts`) usada por todas las pantallas, en lugar de `toLocaleString`/`toLocaleDateString` dispersos con criterios distintos. Los tests de la otra feature la cubren.

S4. El bloque del expediente que recibe el tutor deja de viajar en ISO: las fechas van en formato legible y el prompt prohíbe explícitamente devolver ISO, `T` o `Z` al alumno.

S5. Contratos estables: ningún endpoint cambia de forma; el rechazo del backend por ventana cerrada se mantiene y se prueba.

Assumptions (agent-owned): formato `es-PE` con mes abreviado (`30 nov 2026`), hora de 24 h (`17:02`), zona del navegador; `estaVencida` compara contra `ventanaFin` y la UI refresca al montar (no hay reloj global); la sala bloquea el envío manual cuando la ventana cerró y deja intacta la auto-entrega por tiempo dentro de la ventana.

## Tasks

- T1 [S1,S3,S4] `lib/fechas.ts` con `fechaHora`, `fecha`, `hora`, `vencimiento`, `estaVencida`; adopción en todas las pantallas; fechas legibles en el expediente y regla del prompt. Verified: grep de `toLocale*` vacío en `apps/web/src`, suite verde. Commit: `2393e54`.
- T2 [S2] Estado **Vencida** en la lista de evaluación y bloqueo de envío en la sala, con el motivo visible. Verified: `lib/evaluacion.ts` decide el estado y la sala deshabilita el envío; cubierto por `apps/web/test/evaluacion.test.ts`. Commit: `2393e54`.
- T3 [S2,S5] Prueba de la API que confirma que una entrega fuera de ventana sigue respondiendo 409 y no escribe filas. Verified: ya cubierta por `apps/api/test/entregas.test.ts` (ventana vencida y futura, sin escribir filas); sin cambios nuevos.
- T4 [S1-S5] Suite, builds, detector, documentación y commits. Verified: API 199/199, web 40/40, builds de API y web verdes, detector `[]` en las tres pantallas revisadas. Commits: `2393e54`, suite web en `5ba2a3f`.

## Log

L1 (user request, verbatim): "bien quiero que incluyas los tests en web ahora y tambien encargate de no mostrar horas en timestamps en web porque por ahi vi en el tutor que lo hacias encargate de todas las fechas u horarios se muestren respectivamente como debe ser al usuario y tambien te encargues de validar las evaluaciones osea practicas exmenes o tareas si es que tienen fecha de vencimiento mostrarlos como vencidas y que no puedan volver a entregarlas porque por ahora nse valida creo en frontend aunque imagino si es que haces una entrega debe fallar por el backend pero ves eso de paso que agregas los tests en web."

L2: Diagnóstico: el formato está disperso entre `toLocaleString("es-PE")` (entregas, revisiones, sala) y `fechaCorta`/`soloFecha` locales del panel; el expediente que recibe el tutor manda ISO y el modelo lo repite en la respuesta. La API ya valida la ventana (`apps/api/src/entregas/repository.ts`, 409) y tiene prueba propia; lo que falta es que la lista marque Vencida y que la sala bloquee el envío. Sin cambios de fuente antes de este logbook.

L3 (implementado): `apps/web/src/lib/fechas.ts` es la única fuente de formato (`es-PE`, 24 h, mes abreviado sin punto): `fecha`, `hora`, `fechaHora`, `vencimiento`, `estaVencida`, con `—` para valores inválidos o ausentes. Se adoptó en inicio, entregas, panel, revisiones, detalle, actividades, lista de evaluación y sala; el grep de `toLocaleString|toLocaleDateString|toLocaleTimeString` en `apps/web/src` quedó **vacío**. Nuevos módulos puros: `lib/notas.ts` (`promedio`, `promedioTexto`, `SIN_NOTA`) ya consumido por el registro de notas, y `lib/evaluacion.ts` (`estadoActividad`, `puedeEntregar`) que decide abierta/proxima/cerrada/vencida/entregada. La lista de evaluación muestra **Vencida** y la sala no arranca el reloj, deshabilita el envío y explica el motivo con la fecha; la auto-entrega por tiempo sigue igual dentro de la ventana y el 409 del backend sigue siendo la autoridad (`entregas.test.ts:251` ya lo cubre: ventana vencida y futura, sin escribir filas). En la API, `bloqueExpediente` formatea las fechas a texto legible (sólo fecha para vencimientos, fecha y hora para entregas) y el prompt gana la regla 11 que prohíbe ISO, `T` y `Z`. Incidente propio en el camino: mi primera inserción dejó un `export` suelto delante del helper nuevo y `bloqueExpediente` perdió su export, lo que rompió la carga del test del expediente; detectado por la suite y corregido antes de commitear. Verificación: suite **199/199**, builds sin errores TS, detector `[]` en las tres pantallas revisadas.

L4 (cierre documental, 2026-12-09): se completaron las marcas de T1–T4 con su evidencia. Re-verificado hoy: suite API **199/199**, suite web **40/40** (incluye `test/fechas.test.ts` con 19 casos y `test/evaluacion.test.ts` con 12) y `pnpm -r build` verde. Persisten dos verificaciones que no cubren las pruebas: la adopción visual del formato en pantallas no ejercitadas por los tests puros y la validación manual en navegador.
