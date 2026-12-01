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

- T1 [S1,S3,S4] `lib/fechas.ts` con `fechaHora`, `fecha`, `hora`, `vencimiento`, `estaVencida`; adopción en todas las pantallas; fechas legibles en el expediente y regla del prompt.
- T2 [S2] Estado **Vencida** en la lista de evaluación y bloqueo de envío en la sala, con el motivo visible.
- T3 [S2,S5] Prueba de la API que confirma que una entrega fuera de ventana sigue respondiendo 409 y no escribe filas.
- T4 [S1-S5] Suite, builds, detector, documentación y commits.

## Log

L1 (user request, verbatim): "bien quiero que incluyas los tests en web ahora y tambien encargate de no mostrar horas en timestamps en web porque por ahi vi en el tutor que lo hacias encargate de todas las fechas u horarios se muestren respectivamente como debe ser al usuario y tambien te encargues de validar las evaluaciones osea practicas exmenes o tareas si es que tienen fecha de vencimiento mostrarlos como vencidas y que no puedan volver a entregarlas porque por ahora nse valida creo en frontend aunque imagino si es que haces una entrega debe fallar por el backend pero ves eso de paso que agregas los tests en web."

L2: Diagnóstico: el formato está disperso entre `toLocaleString("es-PE")` (entregas, revisiones, sala) y `fechaCorta`/`soloFecha` locales del panel; el expediente que recibe el tutor manda ISO y el modelo lo repite en la respuesta. La API ya valida la ventana (`apps/api/src/entregas/repository.ts`, 409) y tiene prueba propia; lo que falta es que la lista marque Vencida y que la sala bloquee el envío. Sin cambios de fuente antes de este logbook.
