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
Rutas docente: `/docente` (resumen), `/docente/secciones`,
`/docente/actividades`, `/docente/revisiones`,
`/docente/revision/:assignmentId`.

Regla dura: el alumno solo accede a información y actividades de su sección. El docente administra solo sus secciones.

## 3. Modos

- **Estudio:** índice 18 semanas → clase → sección. Lector + tutor con referencias a fuentes (semana/clase/sección). Toda respuesta del tutor trae citas.
- **Práctica:** ejercicios libres, editor pseudocódigo ejecutable perfil PSeInt, entradas/salidas/errores visibles, retroalimentación formativa (no nota).
- **Evaluación:** lista de tareas/exámenes con ventana y tiempo máximo visible.
  Sala de examen: editor SIN tutor, countdown con auto-entrega al agotarse,
  entrega registrada con timestamp, nota manual posterior del docente.
  Cambios de visibilidad (tab switch / blur) se registran como
  **incidencias para revisión**, jamás descalificación automática.

## 4. Entidades de dominio

`User(id, nombre, email, rol, seccionId[])` · `Section(id, codigo, docenteId)` · `Week(numero 1-18, titulo)` · `CourseClass(id, week, titulo, secciones[])` · `Assignment(id, tipo: practica|tarea|examen, seccionId, ventana, reglas)` · `Submission(id, assignmentId, alumnoId, codigo, entregadoEn, notaManual?, feedback?)` · `VisibilityIncident(id, submissionId, tipo: blur|tab-hide, en)`.

## 5. Contratos (ports) — listos para backend real

Viven en `packages/ports`. Hoy los implementa `packages/adapters-mock`. Mañana los implementa `packages/adapters-http` sin tocar UI:

- `AuthPort.login(email, password) → Session` / `logout()` / `me()`
- `ContentPort.listWeeks(seccionId)` / `getClass(id)` — filtra por sección en el adapter, no en la UI.
- `TutorRagPort.ask(pregunta, contexto{seccionId, classId?}, modo) → {respuesta, citas[]}` — en modo `evaluacion` el adapter rechaza.
- `PseudocodeRunnerPort.run(codigo, entradas) → {salidas, errores[], exitCode}` — subset PSeInt estricto-flexible del curso.
- `AssignmentPort.listForAlumno(alumnoId)` / `listForDocente(docenteId)` / `create(input)` / `get(id)`

## 6. Mocks actuales

- Usuarios: `alumno@utp.edu / utp1234` (sección A1), `docente@utp.edu / utp1234` (secciones A1, B2).
- Contenido: 18 semanas generadas, semanas 1–3 con detalle real (algoritmia, secuencias, condicionales), resto esqueleto tipado.
- Tutor mock: búsqueda por keywords sobre el contenido + citas `[S{semana}-C{clase}]`. Sin LLM.
- Runner mock: subset `Algoritmo/FinAlgoritmo, Escribir, Leer, Si/Entonces/SiNo/FinSi, Mientras/FinMientras, Para/FinPara, // comentario`. Errores en español con línea.

## 7. Orden de pantallas (roadmap)

1. Login ✅ (esta iteración)
2. Shell + Home por rol
3. Estudio: índice + lector + tutor
4. Práctica: lista + editor con tutor
5. Evaluación: lista + sala examen + entrega
6. Entregas alumno
7. Docente: secciones + crear actividad + revisión/nota + incidencias

## 8. Criterios de aceptación del piloto

- Login por rol redirige al home correcto; credenciales inválidas muestran error inline con recuperación.
- Alumno no ve secciones ajenas ni tutor en examen (verificable en código + UI).
- Toda respuesta del tutor muestra al menos una cita.
- Runner muestra entradas, salidas y errores por separado.
- Cada entrega guarda timestamp; cada blur en examen guarda incidencia visible para el docente.
