# PRODUCT.md — Plataforma Principios de Algoritmos (Piloto)

## 1. Qué es / qué no es

Plataforma web del curso Principios de Algoritmos. Organiza el material autorizado de 18 semanas por clase y sección. Tres modos: **estudio** (contenido + tutor RAG con citas), **práctica** (ejercicios + retroalimentación formativa) y **evaluación** (editor sin tutor, entrega registrada, nota manual). NO es un juez automático: no califica sola, no descalifica sola.

## 2. Roles y permisos

| Capacidad | Alumno | Docente |
|---|---|---|
| Ver contenido de su sección | Sí (solo su sección) | Sí (sus secciones, con edición) |
| Tutor RAG en estudio/práctica | Sí | No (el docente no se evalúa) |
| Tutor en evaluación | NO (bloqueado a nivel UI + puerto) | NO |
| Vistas de práctica/evaluación/entregas alumno | Sí | NO (espacio docente separado) |
| Prácticas libres | Sí | Ver |
| Entregar tarea/examen | Sí | No aplica |
| Crear/programar/eliminar prácticas, tareas y exámenes con ventana y tiempo máximo | No | Sí |
| Editar actividades y cambiar estado borrador/publicada/cerrada | No | Sí |
| Definir rúbricas por criterios (máx 20 pts) y calificar con desglose | No | Sí |
| Duplicar actividades entre secciones (llega como borrador) | No | Sí |
| Registro de notas por sección con promedio y exporte CSV | No | Sí |
| Modificar secciones (código/horario) y sesiones de material | No | Sí |
| Revisar entregas, poner nota manual, ver incidencias | No | Sí |

Navegación separada por rol con guards en router: el alumno nunca
monta vistas docentes y viceversa (`RequiereAlumno` / `RequiereDocente`).
Rutas docente: `/docente` (resumen), `/docente/secciones`, `/docente/secciones/:seccionId/material`,
`/docente/actividades`, `/docente/revisiones`, `/docente/revision/:assignmentId`.

Regla dura: el alumno solo accede a información y actividades de su sección. El docente administra solo sus secciones.

## 3. Modos

- **Estudio:** índice 18 semanas → clase → sección. Lector + tutor con referencias a fuentes de la clase o del propio expediente (notas, entregas y actividades con enlace directo).
- **Práctica:** ejercicios libres, editor pseudocódigo ejecutable en modo **estricto** (toda variable se declara con `Definir` y su tipo se aplica: Entero trunca, Cadena/Logico rechazan otros valores), con resaltado de sintaxis (palabras reservadas, cadenas, números, comentarios y funciones), entradas/salidas/errores visibles y retroalimentación formativa (no nota). El intérprete cubre condicionales, bucles, `Segun`, arreglos 1-based, subprocesos, funciones y recursividad.
- **Evaluación:** lista de tareas/exámenes con ventana y tiempo máximo visible.
  Sala de examen: editor SIN tutor, countdown con auto-entrega al agotarse,
  entrega registrada con timestamp, nota manual posterior del docente.
  Cambios de visibilidad (tab switch / blur) se registran como
  **incidencias para revisión**, jamás descalificación automática.

## 4. Entidades de dominio

`User(id, nombre, email, rol, seccionIds[], sexo?, fechaNacimiento?)` — el registro exige al menos 17 años cumplidos (CHECK + trigger) · `Section(id, codigo, horario, docenteId)` · `Week(numero 1-18, titulo)` · `CourseClass(id, week, titulo, secciones[])` · `Assignment(id, tipo: practica|tarea|examen, seccionId, ventana, reglas)` · `MaterialClase(id, claseId, seccionId, orden, titulo, resumen, cuerpo, embedding?)` · `Submission(id, assignmentId, alumnoId, codigo, entregadoEn, notaManual?, feedback?)` · `VisibilityIncident(id, submissionId, tipo: blur|tab-hide, en)`.

## 5. Contratos (ports)

Viven en `packages/ports` y los implementan dos paquetes: `packages/adapters-http` (contra la API real) y `packages/adapters-mock` (datos de ejemplo). Con `VITE_BACKEND_URL` definido, `apps/web/src/app/services.ts` cablea **las siete puertas** a HTTP; sin esa variable todo cae a mock y el shell lo anuncia como «Datos de ejemplo locales».

- `AuthPort.login(email, password)` / `logout()` / `me()` / `register(input)` — registro público de alumno con matrícula en sección.
- `SeccionPort.listarSecciones()` / `listarMias()` / `listarAlumnos(seccionId)` / `actualizar(seccionId, {codigo?, horario?})` — el docente sólo administra sus secciones.
- `ContentPort.listWeeks(seccionId)` / `getClass(id, seccionId?)` / `updateClassSection(...)` / `crearMaterial(...)` / `eliminarMaterial(...)` — filtra por sección en el adapter, no en la UI.
- `TutorRagPort.ask(pregunta, contexto{seccionId, classId?}, modo) → {respuesta, citas[]}` — en modo `evaluacion` el adapter rechaza.
- `PseudocodeRunnerPort.run(codigo, entradas) → {salidas, errores[], exitCode}` — intérprete PSeInt del curso, ejecutado en la API.
- `AssignmentPort.listForAlumno(alumnoId, seccionId?)` / `listForDocente(docenteId, seccionId?)` / `create(input)` / `actualizar(id, patch)` / `duplicar(id, seccionDestinoId)` / `eliminar(id)` / `get(id)`.
- `EntregaPort.registrarEntrega(input)` / `listarEntregas()` / `listarEntregasPorSeccion(seccionId)` / `obtenerEntrega(id)` / `calificarEntrega(id, nota)`.

## 6. Backend real y modo de ejemplo

Stack: `apps/api` (Fastify + `pg`) sobre **PostgreSQL 17** con migraciones `0001`–`0003`; `apps/web` (React 19 + Vite 8 + Tailwind v4) consumiendo la API por HTTP.

Base de datos: seed con 18 semanas, 36 clases y 216 bloques de material; pgvector 0.8.2 con vectores de 1536 dimensiones. Migraciones: perfil de usuario (sexo, fecha de nacimiento, mínimo 17 años), índice GIN de texto completo en español y búsqueda vectorial.

- **Auth real**: contraseñas con `bcryptjs`, sesiones persistidas en base y cookie `algo_session`; `/auth/me`, login, logout y registro de alumno.
- **Contenido real**: semanas, clases y material por sección; el docente dueño crea, edita y elimina bloques dentro de una transacción que protege el orden.
- **Tutor RAG real**: recuperación **híbrida** (léxica en español + `pgvector`, fusión con prioridad léxica, tope 3) y proveedor OpenAI a través del SDK oficial (`client.responses.create`). Sin clave, sin modelo o ante fallo del proveedor degrada al léxico y nunca responde 500 por embeddings; en modo `evaluacion` se rechaza. Las citas son de la clase del material que coincidió o del expediente del alumno según la pregunta.
- **Runner real**: intérprete PSeInt estricto en la API (declaración obligatoria, tipos aplicados, arreglos 1-based, subprocesos, funciones y recursividad), con entradas/salidas/errores separados y límites publicados en `packages/ports` (`LIMITES_RUNNER`).
- **Actividades y entregas reales**: CRUD de actividades con ventana, duración, rúbrica, duplicación entre secciones, entrega con incidencias, calificación y registro de notas con CSV.
- **Modo de ejemplo**: sin `VITE_BACKEND_URL`, `packages/adapters-mock` sirve los mismos puertos con datos locales. Usuarios `alumno@utp.edu / utp1234` (sección A1) y `docente@utp.edu / utp1234` (A1, B2); contenido de 18 semanas; tutor por keywords sin LLM; runner PSeInt en el navegador. El shell muestra «Datos de ejemplo locales» para que nadie confunda el ejemplo con producción.

## 7. Orden de pantallas

1. Login ✅
2. Shell + Home por rol ✅
3. Estudio: índice + lector + tutor ✅
4. Práctica: lista + editor con tutor ✅
5. Evaluación: lista + sala examen + entrega ✅
6. Entregas alumno ✅
7. Docente: secciones + crear actividad + revisión/nota + incidencias ✅
8. Perfil de usuario en el registro (sexo, fecha de nacimiento, mínimo 17 años) ✅
9. Secciones con contexto de sección activa, actividades y material por bloque ✅
10. Fechas legibles y estado **Vencida** con bloqueo de entrega ✅
11. Tutor híbrido con pgvector y backfill de embeddings ✅
12. Chat del tutor acoplado al layout ✅
13. Auditoría de datos estáticos/mockeados y corrección ✅
14. Suite de pruebas del frontend (`node:test` + `tsx`) ✅

## 8. Criterios de aceptación del piloto

- Login por rol redirige al home correcto; credenciales inválidas muestran error inline con recuperación.
- Alumno no ve secciones ajenas ni tutor en examen (verificable en código + UI).
- Toda respuesta del tutor cita el material recuperado o el expediente del alumno cuando la pregunta lo pide; nunca cita clases de relleno sin coincidencia.
- Runner muestra entradas, salidas y errores por separado.
- Cada entrega guarda timestamp; cada blur en examen guarda incidencia visible para el docente.
- Una actividad fuera de ventana se muestra como **Vencida** y no se puede entregar; la API responde 409 sin escribir filas.

## 9. Estado de verificación

- Suite: API **199/199**, web **40/40**; `pnpm -r build` sin errores.
- Base local: migraciones `0001`–`0003` aplicadas y 216/216 materiales con embedding.
- Verificación manual en navegador pendiente de tu parte: las pruebas web cubren lógica pura, no DOM, hooks ni interacción.
- El camino real del tutor LLM no se ejercita en la suite (usa proveedor falso); requiere `OPENAI_API_KEY` y `OPENAI_MODEL` válidos en `apps/api/.env`.
