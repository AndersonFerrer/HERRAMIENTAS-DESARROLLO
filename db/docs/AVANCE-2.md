# Avance 2 — Base de Datos

## Plataforma Principios de Algoritmos (Algo Plataforma)

**Curso:** Herramientas de Desarrollo · **Ciclo:** 9.º · **Motor:** PostgreSQL 17.10
**Base de datos:** `algo_plataforma` · **Autor:** Anderson Ferrer · **Fecha:** octubre 2026

---

## Contenido

1. [Requerimientos que soporta la base de datos](#1-requerimientos-que-soporta-la-base-de-datos)
2. [Modelo conceptual: diagrama entidad-relación](#2-modelo-conceptual-diagrama-entidad-relación)
3. [Modelo lógico: modelo relacional](#3-modelo-lógico-modelo-relacional)
4. [Diccionario de datos](#4-diccionario-de-datos)
5. [Normalización](#5-normalización)
6. [Relaciones entre tablas](#6-relaciones-entre-tablas)
7. [Integridad de datos](#7-integridad-de-datos)
8. [Base de datos implementada](#8-base-de-datos-implementada)
9. [Datos de prueba](#9-datos-de-prueba)
10. [Consultas SQL y resultados](#10-consultas-sql-y-resultados)
11. [Coherencia con el proyecto web](#11-coherencia-con-el-proyecto-web)
12. [Checklist de la rúbrica](#12-checklist-de-la-rúbrica)

---

## 1. Requerimientos que soporta la base de datos

La base de datos se diseñó a partir de `PRODUCT.md` y de los contratos de `packages/ports/src/index.ts` del proyecto web. Cada requerimiento funcional queda cubierto por tablas y restricciones concretas:

| ID | Requerimiento del sistema | Soporte en la base de datos |
|---|---|---|
| R1 | Autenticación por email y contraseña, con dos roles: alumno y docente | `usuarios` (email único, hash bcrypt, rol), `sesiones` (token, expiración) |
| R2 | El alumno solo accede a su sección; el docente administra sus secciones | `secciones.docente_id`, `matriculas`, FK compuestas de rol y consultas filtradas por matrícula |
| R3 | Contenido de 18 semanas, organizado por clase y por sección | `semanas` (1-18), `clases`, `materiales_clase` (N:M clase-sección) |
| R4 | Tutor RAG en estudio y práctica, siempre con citas; bloqueado en evaluación | `consultas_tutor` (CHECK de modo), `citas_tutor` (1:N) |
| R5 | Actividades de tipo práctica, tarea o examen, con estado y ventana de tiempo | `actividades` (tipo, estado, ventana_inicio/fin, duracion_min) |
| R6 | Rúbricas por criterios, con un máximo de 20 puntos | `rubrica_criterios` (CHECK `0 < max_puntos <= 20`, UNIQUE por actividad) |
| R7 | Entrega de código con timestamp, una entrega por alumno y actividad | `entregas` (entregado_en, UNIQUE `(actividad_id, alumno_id)`) |
| R8 | Nota manual del docente o nota derivada de la rúbrica | `calificaciones` (1:1), `entrega_rubrica` (N:M) y vista `v_notas_entregas` |
| R9 | Incidencias de visibilidad (blur / cambio de pestaña) sin descalificación automática | `incidencias_visibilidad` (tipo, ocurrido_en) |
| R10 | Duplicar una actividad a otra sección como borrador | `actividades` permite insertar una copia con `estado = 'borrador'` y otra `seccion_id` |
| R11 | Registro de notas por sección, promedios y exportación | Vista `v_notas_entregas` + consultas de agregación (Q8, Q9) |
| R12 | Trazabilidad de quién crea, edita y califica | `creado_por`, `actualizado_por`, `calificada_por`, `creado_en`, `calificada_en` |

---

## 2. Modelo conceptual: diagrama entidad-relación

El diagrama usa notación *crow's foot*. Cada entidad muestra sus atributos principales, con `PK` (clave primaria), `FK` (clave foránea) y `UK` (clave única). Las cardinalidades se leen desde el extremo: `||--o{` significa uno a muchos.

![Diagrama entidad-relación](../diagrams/er.png)

- Versión vectorial: [`db/diagrams/er.svg`](../diagrams/er.svg)
- Fuente editable: [`db/diagrams/er.mmd`](../diagrams/er.mmd)
- Existen tres relaciones N:M, resueltas con tablas intermedias: `matriculas`, `materiales_clase` y `entrega_rubrica`.
- Existe una relación 1:1 explícita: `entregas` ↔ `calificaciones`.

---

## 3. Modelo lógico: modelo relacional

Notación: `tabla(columna PK, columna FK → tabla, ...)`. Todas las claves foráneas se declaran en la base implementada.

### 3.1 Tablas

| # | Tabla | Estructura | Claves |
|---|---|---|---|
| 1 | `usuarios` | `(id, nombre, email, password_hash, rol, activo, creado_en)` | PK `id`; UNIQUE `email`; UNIQUE `(id, rol)` |
| 2 | `secciones` | `(id, codigo, horario, docente_id, rol_docente, creado_en)` | PK `id`; UNIQUE `codigo`; FK `(docente_id, rol_docente) → usuarios(id, rol)` |
| 3 | `matriculas` | `(usuario_id, seccion_id, rol_alumno, estado, matriculado_en)` | PK `(usuario_id, seccion_id)`; FK `usuario_id → usuarios`, FK `seccion_id → secciones` |
| 4 | `semanas` | `(numero, titulo, descripcion)` | PK `numero`; CHECK `1..18` |
| 5 | `clases` | `(id, semana_numero, titulo, orden)` | PK `id`; UNIQUE `(semana_numero, orden)`; FK `semana_numero → semanas` |
| 6 | `materiales_clase` | `(id, clase_id, seccion_id, titulo, resumen, cuerpo, orden, actualizado_por, actualizado_en)` | PK `id`; UNIQUE `(clase_id, seccion_id, orden)`; FK `clase_id → clases`, FK `seccion_id → secciones` |
| 7 | `actividades` | `(id, tipo, estado, titulo, seccion_id, instrucciones, ventana_inicio, ventana_fin, duracion_min, creado_por, rol_autor, creado_en, actualizado_en)` | PK `id`; FK `seccion_id → secciones`, FK `(creado_por, rol_autor) → usuarios(id, rol)` |
| 8 | `rubrica_criterios` | `(id, actividad_id, nombre, descripcion, max_puntos, orden)` | PK `id`; UNIQUE `(actividad_id, nombre)` y `(actividad_id, orden)`; FK `actividad_id → actividades` |
| 9 | `entregas` | `(id, actividad_id, alumno_id, rol_alumno, codigo, entregado_en)` | PK `id`; UNIQUE `(actividad_id, alumno_id)`; FK `actividad_id → actividades`, FK `alumno_id → usuarios` |
| 10 | `calificaciones` | `(entrega_id, nota_manual, feedback, calificada_por, rol_docente, calificada_en)` | PK/FK `entrega_id → entregas` (1:1); FK `calificada_por → usuarios` |
| 11 | `entrega_rubrica` | `(entrega_id, criterio_id, puntaje)` | PK `(entrega_id, criterio_id)`; FK `entrega_id → entregas`, FK `criterio_id → rubrica_criterios` |
| 12 | `incidencias_visibilidad` | `(id, entrega_id, tipo, ocurrido_en)` | PK `id`; FK `entrega_id → entregas` |
| 13 | `sesiones` | `(token, usuario_id, creada_en, expira_en, cerrada_en)` | PK `token`; FK `usuario_id → usuarios` |
| 14 | `consultas_tutor` | `(id, usuario_id, rol_alumno, seccion_id, clase_id, modo, pregunta, respuesta, creada_en)` | PK `id`; UNIQUE `(id, seccion_id)`; FK `usuario_id → usuarios`, FK `seccion_id → secciones`, FK `clase_id → clases` |
| 15 | `citas_tutor` | `(id, consulta_id, semana_numero, clase_id, seccion_id, etiqueta)` | PK `id`; FK `(clase_id, semana_numero) → clases`, FK `(consulta_id, seccion_id) → consultas_tutor` |

### 3.2 Decisiones de diseño

- **Claves primarias:** `bigint` con identidad para entidades; `smallint` para la semana; `uuid` para el token de sesión; claves compuestas en las tablas puente.
- **Fechas:** todas con zona horaria (`timestamptz`) para registrar ventanas y entregas sin ambigüedad.
- **Notas:** `numeric(4,2)` (0.00 a 20.00), no `float`, para evitar errores de redondeo.
- **Columnas de rol (`rol_docente`, `rol_alumno`, `rol_autor`):** columnas técnicas constantes que permiten una FK compuesta contra `usuarios(id, rol)`. Garantizan que solo un docente sea dueño de una sección o cree actividades, y que solo un alumno se matricule, entregue o consulte al tutor. No son redundancia de negocio: son un mecanismo declarativo de integridad y están fijadas con CHECK.
- **La nota con rúbrica no se almacena dos veces:** se deriva de `entrega_rubrica`; `nota_manual` solo existe para actividades sin rúbrica.

---

## 4. Diccionario de datos

Generado directamente desde el catálogo de PostgreSQL (`pg_class`, `pg_attribute`, `pg_constraint`, `information_schema`), por lo que coincide exactamente con la base implementada. Script: `db/05_diccionario.sql`.

| Tabla | Campo | Tipo de dato | Tamaño | PK/FK | Permite nulos | Descripción |
|---|---|---|---|---|---|---|
| actividades | id | bigint | — | PK | NO | Identificador interno de la actividad. |
| actividades | tipo | varchar | 10 | — | NO | Tipo: practica, tarea o examen. |
| actividades | estado | varchar | 10 | — | NO | Estado: borrador (oculta), publicada (entregable) o cerrada. |
| actividades | titulo | varchar | 160 | — | NO | Título visible de la actividad. |
| actividades | seccion_id | bigint | — | FK | NO | Sección a la que pertenece (FK a secciones). |
| actividades | instrucciones | text | — | — | NO | Enunciado completo para el alumno. |
| actividades | ventana_inicio | timestamptz | — | — | NO | Inicio de la ventana de disponibilidad. |
| actividades | ventana_fin | timestamptz | — | — | NO | Fin de la ventana; después la entrega es tardía. |
| actividades | duracion_min | smallint | — | — | SÍ | Tiempo máximo en minutos en sala; NULL = sin límite. |
| actividades | creado_por | bigint | — | FK | NO | Docente autor de la actividad (FK a usuarios). |
| actividades | rol_autor | varchar | 10 | FK | NO | Columna técnica para la FK compuesta: siempre "docente". |
| actividades | creado_en | timestamptz | — | — | NO | Fecha y hora de creación. |
| actividades | actualizado_en | timestamptz | — | — | NO | Fecha y hora de la última modificación. |
| calificaciones | entrega_id | bigint | — | PK, FK | NO | Entrega calificada (PK y FK a entregas). |
| calificaciones | nota_manual | numeric | 4,2 | — | SÍ | Nota directa 0-20; solo para actividades sin rúbrica. |
| calificaciones | feedback | text | — | — | SÍ | Retroalimentación escrita del docente. |
| calificaciones | calificada_por | bigint | — | FK | NO | Docente que calificó (FK a usuarios). |
| calificaciones | rol_docente | varchar | 10 | FK | NO | Columna técnica para la FK compuesta: siempre "docente". |
| calificaciones | calificada_en | timestamptz | — | — | NO | Fecha y hora de la calificación. |
| citas_tutor | id | bigint | — | PK | NO | Identificador interno de la cita. |
| citas_tutor | consulta_id | bigint | — | FK | NO | Consulta citante (FK a consultas_tutor). |
| citas_tutor | semana_numero | smallint | — | FK | NO | Semana de la fuente citada (FK a semanas). |
| citas_tutor | clase_id | bigint | — | FK | NO | Clase de la fuente citada (FK a clases). |
| citas_tutor | seccion_id | bigint | — | FK | NO | Sección del contexto citado; debe coincidir con la consulta. |
| citas_tutor | etiqueta | varchar | 40 | — | NO | Etiqueta legible de la cita, por ejemplo [S1-C1]. |
| clases | id | bigint | — | PK | NO | Identificador interno de la clase. |
| clases | semana_numero | smallint | — | FK | NO | Semana a la que pertenece la clase (FK a semanas). |
| clases | titulo | varchar | 160 | — | NO | Título de la clase. |
| clases | orden | smallint | — | — | NO | Orden de la clase dentro de la semana. |
| consultas_tutor | id | bigint | — | PK | NO | Identificador interno de la consulta. |
| consultas_tutor | usuario_id | bigint | — | FK | NO | Alumno que consulta (FK a usuarios). |
| consultas_tutor | rol_alumno | varchar | 10 | FK | NO | Columna técnica para la FK compuesta: siempre "alumno". |
| consultas_tutor | seccion_id | bigint | — | FK | NO | Sección en cuyo contexto se consulta (FK a secciones). |
| consultas_tutor | clase_id | bigint | — | FK | SÍ | Clase de referencia, si el alumno está leyendo una (FK a clases). |
| consultas_tutor | modo | varchar | 10 | — | NO | Modo de la consulta: estudio o practica (evaluacion bloqueado). |
| consultas_tutor | pregunta | text | — | — | NO | Pregunta escrita por el alumno. |
| consultas_tutor | respuesta | text | — | — | NO | Respuesta generada por el tutor. |
| consultas_tutor | creada_en | timestamptz | — | — | NO | Fecha y hora de la consulta. |
| entrega_rubrica | entrega_id | bigint | — | PK, FK | NO | Entrega evaluada (PK/FK a entregas). |
| entrega_rubrica | criterio_id | bigint | — | PK, FK | NO | Criterio aplicado (PK/FK a rubrica_criterios). |
| entrega_rubrica | puntaje | numeric | 5,2 | — | NO | Puntaje obtenido, entre 0 y el máximo del criterio. |
| entregas | id | bigint | — | PK | NO | Identificador interno de la entrega. |
| entregas | actividad_id | bigint | — | FK | NO | Actividad entregada (FK a actividades). |
| entregas | alumno_id | bigint | — | FK | NO | Alumno que entrega (FK a usuarios). |
| entregas | rol_alumno | varchar | 10 | FK | NO | Columna técnica para la FK compuesta: siempre "alumno". |
| entregas | codigo | text | — | — | NO | Código de pseudocódigo entregado. |
| entregas | entregado_en | timestamptz | — | — | NO | Timestamp del registro de la entrega. |
| incidencias_visibilidad | id | bigint | — | PK | NO | Identificador interno de la incidencia. |
| incidencias_visibilidad | entrega_id | bigint | — | FK | NO | Entrega en la que ocurrió (FK a entregas). |
| incidencias_visibilidad | tipo | varchar | 10 | — | NO | Tipo: blur (pierde foco) o tab_hide (cambia de pestaña). |
| incidencias_visibilidad | ocurrido_en | timestamptz | — | — | NO | Momento exacto del evento. |
| materiales_clase | id | bigint | — | PK | NO | Identificador interno del bloque de material. |
| materiales_clase | clase_id | bigint | — | FK | NO | Clase a la que pertenece el bloque (FK a clases). |
| materiales_clase | seccion_id | bigint | — | FK | NO | Sección que ve este bloque (FK a secciones). |
| materiales_clase | titulo | varchar | 160 | — | NO | Título del bloque: "Qué estudiar", "Ejemplo ejecutable"... |
| materiales_clase | resumen | varchar | 240 | — | NO | Resumen corto mostrado en el índice. |
| materiales_clase | cuerpo | text | — | — | NO | Contenido completo del bloque (texto o pseudocódigo). |
| materiales_clase | orden | smallint | — | — | NO | Orden del bloque dentro de la clase y sección. |
| materiales_clase | actualizado_por | bigint | — | FK | SÍ | Docente que editó el bloque por última vez. |
| materiales_clase | actualizado_en | timestamptz | — | — | NO | Fecha y hora de la última edición. |
| matriculas | usuario_id | bigint | — | PK, FK | NO | Alumno matriculado (FK a usuarios). |
| matriculas | seccion_id | bigint | — | PK, FK | NO | Sección en la que se matricula (FK a secciones). |
| matriculas | rol_alumno | varchar | 10 | FK | NO | Columna técnica para la FK compuesta: siempre "alumno". |
| matriculas | estado | varchar | 12 | — | NO | Estado de la matrícula: activo o retirado. |
| matriculas | matriculado_en | timestamptz | — | — | NO | Fecha y hora de la matrícula. |
| rubrica_criterios | id | bigint | — | PK | NO | Identificador interno del criterio. |
| rubrica_criterios | actividad_id | bigint | — | FK | NO | Actividad a la que pertenece el criterio (FK a actividades). |
| rubrica_criterios | nombre | varchar | 120 | — | NO | Nombre del criterio evaluado. |
| rubrica_criterios | descripcion | text | — | — | SÍ | Descripción opcional del criterio. |
| rubrica_criterios | max_puntos | numeric | 5,2 | — | NO | Puntaje máximo del criterio (máximo 20). |
| rubrica_criterios | orden | smallint | — | — | NO | Orden de presentación del criterio. |
| secciones | id | bigint | — | PK | NO | Identificador interno de la sección. |
| secciones | codigo | varchar | 10 | — | NO | Código corto y único de la sección (A1, B2, C3). |
| secciones | horario | varchar | 60 | — | NO | Día y hora de clase, en texto legible. |
| secciones | docente_id | bigint | — | FK | NO | Docente responsable de la sección. |
| secciones | rol_docente | varchar | 10 | FK | NO | Columna técnica para la FK compuesta: siempre "docente". |
| secciones | creado_en | timestamptz | — | — | NO | Fecha y hora de creación de la sección. |
| semanas | numero | smallint | — | PK | NO | Número de semana (PK natural, 1-18). |
| semanas | titulo | varchar | 160 | — | NO | Título oficial de la semana. |
| semanas | descripcion | text | — | — | SÍ | Descripción opcional del tema de la semana. |
| sesiones | token | uuid | — | PK | NO | Token único de sesión (UUID). |
| sesiones | usuario_id | bigint | — | FK | NO | Usuario autenticado (FK a usuarios). |
| sesiones | creada_en | timestamptz | — | — | NO | Fecha y hora de inicio de sesión. |
| sesiones | expira_en | timestamptz | — | — | NO | Fecha y hora de expiración del token. |
| sesiones | cerrada_en | timestamptz | — | — | SÍ | Fecha de cierre explícito; NULL si sigue vigente. |
| usuarios | id | bigint | — | PK | NO | Identificador interno del usuario. |
| usuarios | nombre | varchar | 120 | — | NO | Nombre completo visible en la plataforma. |
| usuarios | email | varchar | 160 | — | NO | Correo institucional; único y en minúsculas. |
| usuarios | password_hash | varchar | 255 | — | NO | Hash bcrypt de la contraseña (nunca texto plano). |
| usuarios | rol | varchar | 10 | — | NO | Rol del usuario: alumno o docente. |
| usuarios | activo | boolean | — | — | NO | Indica si la cuenta puede iniciar sesión. |
| usuarios | creado_en | timestamptz | — | — | NO | Fecha y hora de creación de la cuenta. |

En los tipos de tamaño fijo (`bigint`, `smallint`, `boolean`, `timestamptz`, `uuid`) la columna **Tamaño** muestra `—` porque el propio tipo ya lo define; en `varchar` y `numeric` se indica la longitud o precisión declarada.

**Resumen:** 15 tablas, 92 columnas, 82 restricciones declarativas (15 PK, 24 FK, 11 UNIQUE, 32 CHECK), 4 triggers y 1 vista.

---

## 5. Normalización

### 5.1 Primera forma normal (1FN)

Todos los atributos son atómicos: no hay listas, arreglos ni valores multivaluados. Los arreglos que aparecían en los contratos del frontend se convirtieron en tablas:

| Estructura del frontend (`ports`) | Tabla que la normaliza |
|---|---|
| `User.seccionIds[]` | `matriculas` (una fila por alumno y sección) |
| `CourseClass.secciones[]` | `materiales_clase` (una fila por bloque, clase y sección) |
| `Assignment.rubrica[]` | `rubrica_criterios` (una fila por criterio) |
| `Submission.detalleRubrica[]` | `entrega_rubrica` (una fila por entrega y criterio) |

### 5.2 Segunda forma normal (2FN)

En las tablas con clave compuesta, todos los atributos no clave dependen de la clave completa:

- `matriculas(usuario_id, seccion_id) → estado, matriculado_en`: el estado depende de la pareja alumno-sección, no de uno solo.
- `entrega_rubrica(entrega_id, criterio_id) → puntaje`: el puntaje depende de la entrega y del criterio aplicados.
- `materiales_clase` usa `id` como clave sustituta, pero su clave natural es `(clase_id, seccion_id, orden)`; `titulo`, `resumen` y `cuerpo` dependen de esa terna completa.

### 5.3 Tercera forma normal (3FN) y BCNF

No existen dependencias transitivas: ningún atributo no clave determina a otro atributo no clave.

- `secciones` guarda solo `docente_id`; el nombre y el email del docente viven en `usuarios` (no se duplican).
- `actividades` guarda `seccion_id`; el código y el horario de la sección no se repiten en cada actividad.
- `entregas` guarda `alumno_id`; el nombre del alumno no se copia en cada entrega.
- `calificaciones.feedback` y `calificada_por` dependen de la entrega, no de la actividad.
- **Datos derivados no almacenados:** `nota_final`, `es_tardia`, `criterios_calificados` y los promedios se calculan en la vista `v_notas_entregas` o en las consultas. Guardar la nota total además del detalle de rúbrica sería redundante y podría quedar inconsistente.
- Las dependencias funcionales tienen como determinante una clave candidata (id, email, código, token o clave compuesta), por lo que el esquema cumple 3FN y, en la práctica, BCNF.

### 5.4 Evidencia de ausencia de redundancia

- Un alumno en dos secciones no duplica sus datos: se agrega una fila en `matriculas` (Mateo: A1 y B2).
- Un criterio de rúbrica pertenece a una sola actividad y se reutiliza en cada entrega mediante `entrega_rubrica`.
- Cambiar el nombre de un docente o de un alumno se hace en una sola fila de `usuarios` y se refleja en todas las consultas.
- La nota se obtiene de una única fuente según el tipo de actividad; el trigger `trg_calificaciones_validar` impide llenar ambas.

---

## 6. Relaciones entre tablas

| Relación | Cardinalidad | Implementación | Ejemplo en los datos |
|---|---|---|---|
| `usuarios` — `secciones` | 1:N | `secciones.docente_id` | Anderson Ferrer dicta A1 y B2 |
| `usuarios` — `secciones` | N:M | `matriculas` | Mateo cursa A1 y B2 |
| `secciones` — `actividades` | 1:N | `actividades.seccion_id` | A1 tiene 5 actividades |
| `semanas` — `clases` | 1:N | `clases.semana_numero` | Semana 1 tiene 2 clases |
| `clases` — `secciones` | N:M | `materiales_clase` | Cada clase tiene material en A1, B2 y C3 |
| `actividades` — `rubrica_criterios` | 1:N | `rubrica_criterios.actividad_id` | Tarea 1 tiene 3 criterios |
| `actividades` — `entregas` | 1:N | `entregas.actividad_id` | Tarea 1 recibe 3 entregas |
| `usuarios` (alumno) — `entregas` | 1:N | `entregas.alumno_id` | Valeria tiene 3 entregas |
| `entregas` — `calificaciones` | **1:1** | `calificaciones.entrega_id` es PK y FK | Cada entrega tiene como máximo una calificación |
| `entregas` — `rubrica_criterios` | **N:M** | `entrega_rubrica` | Una entrega recibe puntaje en 3 criterios |
| `entregas` — `incidencias_visibilidad` | 1:N | `incidencias_visibilidad.entrega_id` | La entrega 4 tiene 2 incidencias |
| `usuarios` — `sesiones` | 1:N | `sesiones.usuario_id` | Valeria tiene una sesión vigente |
| `consultas_tutor` — `citas_tutor` | 1:N | `citas_tutor.consulta_id` | La consulta 1 cita S1-C1 y S1-C2 |
| `consultas_tutor` — `secciones` / `clases` | N:1 (opcional en clase) | `seccion_id`, `clase_id` | Cada consulta se hace en el contexto de una sección |

La regla de negocio «una entrega por alumno y actividad» es un UNIQUE, no un 1:1: una actividad recibe muchas entregas de alumnos distintos, pero cada alumno entrega una sola vez.

---

## 7. Integridad de datos

### 7.1 Restricciones declarativas

| Tipo | Cantidad | Ejemplos |
|---|---|---|
| PRIMARY KEY | 15 | `usuarios.id`, `matriculas(usuario_id, seccion_id)`, `calificaciones.entrega_id` |
| FOREIGN KEY | 24 | `actividades.seccion_id → secciones.id`, `entrega_rubrica.criterio_id → rubrica_criterios.id` |
| UNIQUE | 11 | `usuarios.email`, `entregas(actividad_id, alumno_id)`, `clases(semana_numero, orden)` |
| CHECK | 32 | rol válido, email con formato, nota 0-20, ventana coherente, modo de tutor permitido |
| NOT NULL | Todas las columnas obligatorias | nombre, email, fechas de ventana, código de entrega |

Además de las claves simples, hay **claves foráneas compuestas** que refuerzan reglas de rol: `secciones(docente_id, rol_docente) → usuarios(id, rol)`, `matriculas(usuario_id, rol_alumno) → usuarios(id, rol)`, `entregas(alumno_id, rol_alumno)`, `calificaciones(calificada_por, rol_docente)`, `actividades(creado_por, rol_autor)` y `consultas_tutor(usuario_id, rol_alumno)`.

### 7.2 Reglas semánticas con triggers

| Trigger | Regla que garantiza |
|---|---|
| `trg_entregas_validar` | No se entrega a una actividad en borrador y el alumno debe estar matriculado activo en la sección de la actividad. |
| `trg_entrega_rubrica_validar` | El criterio debe pertenecer a la misma actividad y el puntaje no puede superar el máximo del criterio. |
| `trg_rubrica_total` | La suma de los criterios de una actividad no puede superar los 20 puntos. |
| `trg_calificaciones_validar` | Solo el docente de la sección califica; con rúbrica se exige el detalle completo y no se admite nota manual; sin rúbrica la nota manual es obligatoria. |

### 7.3 Pruebas negativas ejecutadas

`db/04_integrity_tests.sql` intenta 22 operaciones inválidas. Todas fueron rechazadas:

| # | Resultado observado |
|---|---|
| T1 | OK — email duplicado rechazado: duplicate key value violates unique constraint "uq_usuarios_email" |
| T2 | OK — email inválido rechazado: new row for relation "usuarios" violates check constraint "ck_usuarios_email_formato" |
| T3 | OK — rol inválido rechazado: new row for relation "usuarios" violates check constraint "ck_usuarios_rol" |
| T4 | OK — contraseña sin hash rechazada: new row for relation "usuarios" violates check constraint "ck_usuarios_password_bcrypt" |
| T5 | OK — sección inexistente rechazada: insert or update on table "actividades" violates foreign key constraint "fk_actividades_seccion" |
| T6 | OK — sección con docente inválido rechazada: insert or update on table "secciones" violates foreign key constraint "fk_secciones_docente" |
| T7 | OK — matrícula de docente rechazada: insert or update on table "matriculas" violates foreign key constraint "fk_matriculas_usuario" |
| T8 | OK — entrega sin matrícula rechazada: El alumno 5 no está matriculado (activo) en la sección 1 |
| T9 | OK — entrega a borrador rechazada: No se puede entregar la actividad 7 porque está en borrador |
| T10 | OK — entrega duplicada rechazada: duplicate key value violates unique constraint "uq_entregas_actividad_alumno" |
| T11 | OK — puntaje fuera de rango rechazado: Puntaje 9.00 supera el máximo 8.00 del criterio 4 |
| T12 | OK — criterio de otra actividad rechazado: El criterio 1 pertenece a otra actividad (entrega 1) |
| T13 | OK — nota manual con rúbrica rechazada: La actividad 2 usa rúbrica: la nota se obtiene del detalle, no de nota_manual |
| T14 | OK — rúbrica incompleta rechazada: Rúbrica incompleta en la entrega 8: 0 de 3 criterios calificados |
| T15 | OK — docente ajeno rechazado: Solo el docente de la sección (1) puede calificar la entrega 8 |
| T16 | OK — nota fuera de 0-20 rechazada: new row for relation "calificaciones" violates check constraint "ck_calificaciones_nota" |
| T17 | OK — tutor en evaluación rechazado: new row for relation "consultas_tutor" violates check constraint "ck_consultas_modo" |
| T18 | OK — cita incoherente rechazada: insert or update on table "citas_tutor" violates foreign key constraint "fk_citas_clase_semana" |
| T19 | OK — borrado de sección con actividades rechazado: update or delete on table "secciones" violates foreign key constraint "fk_actividades_seccion" on table "actividades" |
| T20 | OK — ventana inválida rechazada: new row for relation "actividades" violates check constraint "ck_actividades_ventana" |
| T21 | OK — rúbrica con más de 20 puntos rechazada: La rúbrica de la actividad 2 supera 20 puntos (20.00 + 1.00) |
| T22 | OK — autor alumno rechazado: insert or update on table "actividades" violates foreign key constraint "fk_actividades_autor" |

La vista `v_notas_entregas` no almacena datos: solo lee y deriva la nota final y la marca de tardanza, de modo que no puede quedar desincronizada.

---

## 8. Base de datos implementada

- **Gestor:** PostgreSQL 17.10 (Postgres.app, `aarch64-apple-darwin23.6.0`).
- **Base:** `algo_plataforma`, UTF-8, propietario `andersonferrer`.
- **Conexión local:** socket `/tmp`, puerto `5432`.
- **Extensiones:** `pgcrypto` (hash bcrypt de contraseñas con `crypt` y `gen_salt`).
- **Objetos:** 15 tablas, 92 columnas, 41 índices (26 de PK/UNIQUE y 15 explícitos), 82 restricciones, 4 triggers, 1 vista.

### 8.1 Scripts

| Archivo | Contenido |
|---|---|
| `db/01_schema.sql` | Extensiones, tablas, restricciones, índices, triggers y vista |
| `db/02_seed.sql` | Datos de prueba (transacción única) |
| `db/03_queries.sql` | 17 consultas de demostración |
| `db/04_integrity_tests.sql` | 22 pruebas negativas de integridad |
| `db/05_diccionario.sql` | Generador del diccionario y del resumen de filas |
| `db/rebuild.sh` | Reconstrucción completa en un comando |
| `db/docs/AVANCE-2.md` | Este informe |

### 8.2 Reproducción

```bash
export PATH="/Applications/Postgres.app/Contents/Versions/17/bin:$PATH"

cd "/ruta/al/proyecto"
./db/rebuild.sh
```

Equivalente manual:

```bash
psql -d postgres -c "CREATE DATABASE algo_plataforma;"
psql -d algo_plataforma -v ON_ERROR_STOP=1 -f db/01_schema.sql
psql -d algo_plataforma -v ON_ERROR_STOP=1 -f db/02_seed.sql
psql -d algo_plataforma -f db/03_queries.sql
psql -d algo_plataforma -f db/04_integrity_tests.sql
psql -d algo_plataforma -At -f db/05_diccionario.sql
```

Verificación rápida:

```sql
SELECT count(*) AS tablas
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE';   -- 15

SELECT count(*) AS entregas_con_nota
FROM v_notas_entregas WHERE nota_final IS NOT NULL;             -- 7
```

---

## 9. Datos de prueba

Los datos son coherentes con los mocks del frontend y cubren todos los caminos del sistema:

| Tabla | Filas |
|---|---|
| actividades | 7 |
| calificaciones | 7 |
| citas_tutor | 4 |
| clases | 36 |
| consultas_tutor | 3 |
| entrega_rubrica | 18 |
| entregas | 10 |
| incidencias_visibilidad | 3 |
| materiales_clase | 117 |
| matriculas | 8 |
| rubrica_criterios | 15 |
| secciones | 3 |
| semanas | 18 |
| sesiones | 3 |
| usuarios | 8 |

**Escenarios cubiertos:**

| Escenario | Evidencia |
|---|---|
| Dos docentes y tres secciones | Anderson (A1, B2) y Lucía (C3) |
| Alumno en dos secciones (N:M) | Mateo Salazar en A1 y B2 |
| Matrícula retirada | Diego Huamán retirado de B2 |
| Actividad en borrador | Tarea 4: bucles (no visible al alumno) |
| Actividad cerrada | Examen parcial B2 |
| Calificación con rúbrica | Valeria 19/20, Diego 14/20, Camila 18/20 |
| Calificación manual sin rúbrica | Valeria 15.50 en Tarea 3 |
| Entregas pendientes de revisión | Mateo (Tarea 1), Ana y Mateo (Tarea 1 B2) |
| Entregas tardías | Valeria (examen, 16:02) y Mateo (Tarea 1, 21/10) |
| Incidencias de visibilidad | 2 en la entrega de Valeria y 1 en la de Mateo |
| Tutor con citas | 3 consultas y 4 citas; ninguna en modo evaluación |
| Sesiones | 2 vigentes y 1 cerrada |

### 9.1 Cuentas de prueba

Todas las contraseñas son `utp1234` (almacenadas como hash bcrypt).

| Rol | Email | Nombre |
|---|---|---|
| Docente | `docente@utp.edu` | Prof. Anderson Ferrer |
| Docente | `lucia.ramos@utp.edu` | Prof. Lucía Ramos |
| Alumno | `alumno@utp.edu` | Valeria Quispe |
| Alumno | `diego.human@utp.edu` | Diego Huamán |
| Alumno | `camila.rojas@utp.edu` | Camila Rojas |
| Alumno | `mateo.salazar@utp.edu` | Mateo Salazar |

---

## 10. Consultas SQL y resultados

Salidas reales de `psql` sobre la base implementada. El archivo completo es `db/03_queries.sql`.

### Q1. Inicio de sesión: verificación de credenciales con hash bcrypt

```sql
SELECT u.id, u.nombre, u.email, u.rol
FROM usuarios u
WHERE u.email = 'alumno@utp.edu'
  AND u.activo
  AND u.password_hash = crypt('utp1234', u.password_hash);
```

**Resultado**

```text
id |     nombre     |     email      |  rol   
----+----------------+----------------+--------
  3 | Valeria Quispe | alumno@utp.edu | alumno
(1 row)
```

### Q2. Secciones del docente con cantidad de alumnos activos

```sql
SELECT s.codigo,
       s.horario,
       u.nombre AS docente,
       count(m.usuario_id) FILTER (WHERE m.estado = 'activo') AS alumnos_activos
FROM secciones s
JOIN usuarios u ON u.id = s.docente_id
LEFT JOIN matriculas m ON m.seccion_id = s.id
WHERE s.docente_id = (SELECT id FROM usuarios WHERE email = 'docente@utp.edu')
GROUP BY s.id, s.codigo, s.horario, u.nombre
ORDER BY s.codigo;
```

**Resultado**

```text
codigo |    horario    |        docente        | alumnos_activos 
--------+---------------+-----------------------+-----------------
 A1     | Lun/Mié 08:00 | Prof. Anderson Ferrer |               3
 B2     | Mar/Jue 19:00 | Prof. Anderson Ferrer |               3
(2 rows)
```

### Q3. Contenido de la semana 1 para la sección A1

```sql
SELECT c.semana_numero,
       c.orden AS clase,
       c.titulo AS clase_titulo,
       mc.orden AS bloque,
       mc.titulo AS material,
       left(mc.cuerpo, 60) || '...' AS extracto
FROM clases c
JOIN materiales_clase mc ON mc.clase_id = c.id
JOIN secciones s ON s.id = mc.seccion_id
WHERE c.semana_numero = 1 AND s.codigo = 'A1'
ORDER BY c.orden, mc.orden;
```

**Resultado**

```text
semana_numero | clase |        clase_titulo         | bloque |      material      |                            extracto                             
---------------+-------+-----------------------------+--------+--------------------+-----------------------------------------------------------------
             1 |     1 | Clase 1 — Fundamentos       |      1 | Qué estudiar       | Contenido autorizado de la semana 1. Define entradas, proces...
             1 |     1 | Clase 1 — Fundamentos       |      2 | Ejemplo ejecutable | Algoritmo S1_Ejemplo                                           +
               |       |                             |        |                    |   Escribir "Semana 1"                                          +
               |       |                             |        |                    | FinAlgoritmo...
             1 |     2 | Clase 2 — Práctica dirigida |      1 | Qué estudiar       | Contenido autorizado de la semana 1. Define entradas, proces...
(3 rows)
```

### Q4. Actividades visibles para Valeria Quispe (matrícula activa)

```sql
SELECT a.tipo,
       a.titulo,
       a.estado,
       a.ventana_inicio::date AS desde,
       a.ventana_fin::date    AS hasta,
       a.duracion_min
FROM actividades a
JOIN matriculas m ON m.seccion_id = a.seccion_id AND m.estado = 'activo'
JOIN usuarios u ON u.id = m.usuario_id
WHERE u.email = 'alumno@utp.edu'
  AND a.estado IN ('publicada', 'cerrada')
ORDER BY a.ventana_fin, a.titulo;
```

**Resultado**

```text
tipo   |                   titulo                   |  estado   |   desde    |   hasta    | duracion_min 
----------+--------------------------------------------+-----------+------------+------------+--------------
 examen   | Examen parcial: secuencias + condicionales | publicada | 2026-10-13 | 2026-10-13 |           90
 tarea    | Tarea 1: condicionales                     | publicada | 2026-10-06 | 2026-10-20 |           60
 tarea    | Tarea 3: subalgoritmos                     | publicada | 2026-10-15 | 2026-10-29 |             
 practica | Práctica libre: promedios                  | publicada | 2026-10-01 | 2026-12-31 |             
(4 rows)
```

### Q5. Rúbrica de la Tarea 1 con el total máximo

```sql
SELECT r.orden, r.nombre, r.max_puntos,
       sum(r.max_puntos) OVER () AS total_max
FROM rubrica_criterios r
WHERE r.actividad_id = 2
ORDER BY r.orden;
```

**Resultado**

```text
orden |            nombre             | max_puntos | total_max 
-------+-------------------------------+------------+-----------
     1 | Condición par/impar           |       8.00 |     20.00
     2 | Casos borde (cero, negativos) |       6.00 |     20.00
     3 | Legibilidad PSeInt            |       6.00 |     20.00
(3 rows)
```

### Q6. Entregas y nota final de la Tarea 1 (vista derivada)

```sql
SELECT v.alumno,
       v.entregado_en::date AS fecha,
       v.es_tardia,
       v.criterios_calificados || '/' || v.criterios AS rubrica,
       v.nota_final
FROM v_notas_entregas v
WHERE v.actividad_id = 2
ORDER BY v.entregado_en;
```

**Resultado**

```text
alumno     |   fecha    | es_tardia | rubrica | nota_final 
----------------+------------+-----------+---------+------------
 Valeria Quispe | 2026-10-18 | f         | 3/3     |      19.00
 Diego Huamán   | 2026-10-20 | f         | 3/3     |      14.00
 Mateo Salazar  | 2026-10-21 | t         | 0/3     |           
(3 rows)
```

### Q7. Entregas pendientes de revisión (sin calificación)

```sql
SELECT a.titulo AS actividad,
       u.nombre AS alumno,
       e.entregado_en::date AS fecha,
       (e.entregado_en > a.ventana_fin) AS tardia
FROM entregas e
JOIN actividades a ON a.id = e.actividad_id
JOIN usuarios u ON u.id = e.alumno_id
LEFT JOIN calificaciones c ON c.entrega_id = e.id
WHERE c.entrega_id IS NULL
ORDER BY e.entregado_en;
```

**Resultado**

```text
actividad              |    alumno     |   fecha    | tardia 
-------------------------------------+---------------+------------+--------
 Tarea 1: condicionales              | Mateo Salazar | 2026-10-21 | t
 Tarea 1: condicionales (sección B2) | Ana Torres    | 2026-10-21 | f
 Tarea 1: condicionales (sección B2) | Mateo Salazar | 2026-10-21 | f
(3 rows)
```

### Q8. Libreta de notas de la sección A1 (promedio por alumno)

```sql
SELECT u.nombre AS alumno,
       count(v.entrega_id) AS entregas,
       count(v.nota_final) AS calificadas,
       round(avg(v.nota_final), 2) AS promedio
FROM matriculas m
JOIN usuarios u ON u.id = m.usuario_id
LEFT JOIN v_notas_entregas v
       ON v.alumno_id = u.id AND v.seccion_id = m.seccion_id
WHERE m.seccion_id = 1 AND m.estado = 'activo'
GROUP BY u.id, u.nombre
ORDER BY promedio DESC NULLS LAST, u.nombre;
```

**Resultado**

```text
alumno     | entregas | calificadas | promedio 
----------------+----------+-------------+----------
 Valeria Quispe |        3 |           3 |    17.50
 Mateo Salazar  |        2 |           1 |    17.00
 Diego Huamán   |        1 |           1 |    14.00
(3 rows)
```

### Q9. Promedio y cantidad de calificadas por actividad

```sql
SELECT a.titulo,
       count(e.id) AS entregas,
       count(v.nota_final) AS calificadas,
       round(avg(v.nota_final), 2) AS promedio
FROM actividades a
LEFT JOIN entregas e ON e.actividad_id = a.id
LEFT JOIN v_notas_entregas v ON v.entrega_id = e.id
WHERE a.estado <> 'borrador'
GROUP BY a.id, a.titulo
ORDER BY a.id;
```

**Resultado**

```text
titulo                   | entregas | calificadas | promedio 
--------------------------------------------+----------+-------------+----------
 Práctica libre: promedios                  |        0 |           0 |         
 Tarea 1: condicionales                     |        3 |           2 |    16.50
 Examen parcial: secuencias + condicionales |        2 |           2 |    17.50
 Tarea 1: condicionales (sección B2)        |        3 |           1 |    18.00
 Examen parcial B2                          |        1 |           1 |    19.00
 Tarea 3: subalgoritmos                     |        1 |           1 |    15.50
(6 rows)
```

### Q10. Entregas tardías (después de la ventana)

```sql
SELECT v.actividad, v.alumno, v.entregado_en, v.ventana_fin
FROM v_notas_entregas v
WHERE v.es_tardia
ORDER BY v.entregado_en;
```

**Resultado**

```text
actividad                  |     alumno     |      entregado_en      |      ventana_fin       
--------------------------------------------+----------------+------------------------+------------------------
 Examen parcial: secuencias + condicionales | Valeria Quispe | 2026-10-13 16:02:00-05 | 2026-10-13 16:00:00-05
 Tarea 1: condicionales                     | Mateo Salazar  | 2026-10-21 09:00:00-05 | 2026-10-20 23:59:59-05
(2 rows)
```

### Q11. Incidencias de visibilidad durante exámenes

```sql
SELECT a.titulo AS examen,
       u.nombre AS alumno,
       i.tipo,
       i.ocurrido_en
FROM incidencias_visibilidad i
JOIN entregas e ON e.id = i.entrega_id
JOIN actividades a ON a.id = e.actividad_id
JOIN usuarios u ON u.id = e.alumno_id
ORDER BY a.titulo, u.nombre, i.ocurrido_en;
```

**Resultado**

```text
examen                   |     alumno     |   tipo   |      ocurrido_en       
--------------------------------------------+----------------+----------+------------------------
 Examen parcial: secuencias + condicionales | Mateo Salazar  | blur     | 2026-10-13 15:02:00-05
 Examen parcial: secuencias + condicionales | Valeria Quispe | blur     | 2026-10-13 15:10:00-05
 Examen parcial: secuencias + condicionales | Valeria Quispe | tab_hide | 2026-10-13 15:35:00-05
(3 rows)
```

### Q12. Consultas al tutor con sus citas (toda respuesta cita fuentes)

```sql
SELECT c.id,
       u.nombre AS alumno,
       c.modo,
       c.pregunta,
       count(ci.id) AS citas,
       string_agg(ci.etiqueta, ', ' ORDER BY ci.id) AS referencias
FROM consultas_tutor c
JOIN usuarios u ON u.id = c.usuario_id
JOIN citas_tutor ci ON ci.consulta_id = c.id
GROUP BY c.id, u.nombre, c.modo, c.pregunta
ORDER BY c.id;
```

**Resultado**

```text
id |     alumno     |   modo   |            pregunta            | citas |   referencias    
----+----------------+----------+--------------------------------+-------+------------------
  1 | Valeria Quispe | estudio  | ¿Qué es un algoritmo?          |     2 | [S1-C1], [S1-C2]
  2 | Valeria Quispe | practica | ¿Cómo leo tres notas con Leer? |     1 | [S2-C1]
  3 | Camila Rojas   | estudio  | ¿Cuándo uso SiNo?              |     1 | [S3-C1]
(3 rows)
```

### Q13. Integridad de rúbricas: criterios calificados vs. definidos

```sql
SELECT v.actividad,
       v.alumno,
       v.criterios_calificados || '/' || v.criterios AS avance,
       v.puntos_rubrica,
       v.nota_final,
       (v.criterios_calificados = v.criterios) AS rubrica_completa
FROM v_notas_entregas v
WHERE v.criterios > 0
ORDER BY v.entrega_id;
```

**Resultado**

```text
actividad                  |     alumno     | avance | puntos_rubrica | nota_final | rubrica_completa 
--------------------------------------------+----------------+--------+----------------+------------+------------------
 Tarea 1: condicionales                     | Valeria Quispe | 3/3    |          19.00 |      19.00 | t
 Tarea 1: condicionales                     | Diego Huamán   | 3/3    |          14.00 |      14.00 | t
 Tarea 1: condicionales                     | Mateo Salazar  | 0/3    |              0 |            | f
 Examen parcial: secuencias + condicionales | Valeria Quispe | 3/3    |          18.00 |      18.00 | t
 Examen parcial: secuencias + condicionales | Mateo Salazar  | 3/3    |          17.00 |      17.00 | t
 Tarea 1: condicionales (sección B2)        | Camila Rojas   | 3/3    |          18.00 |      18.00 | t
 Tarea 1: condicionales (sección B2)        | Ana Torres     | 0/3    |              0 |            | f
 Tarea 1: condicionales (sección B2)        | Mateo Salazar  | 0/3    |              0 |            | f
 Examen parcial B2                          | Camila Rojas   | 3/3    |          19.00 |      19.00 | t
(9 rows)
```

### Q14. Alumnos matriculados en más de una sección (relación N:M)

```sql
SELECT u.nombre,
       count(*) AS secciones,
       string_agg(s.codigo, ', ' ORDER BY s.codigo) AS codigos
FROM matriculas m
JOIN usuarios u ON u.id = m.usuario_id
JOIN secciones s ON s.id = m.seccion_id
WHERE m.estado = 'activo'
GROUP BY u.id, u.nombre
HAVING count(*) > 1;
```

**Resultado**

```text
nombre     | secciones | codigos 
---------------+-----------+---------
 Mateo Salazar |         2 | A1, B2
(1 row)
```

### Q15. Cantidad de material por sección y por semana

```sql
SELECT s.codigo,
       count(*) AS bloques,
       count(DISTINCT c.semana_numero) AS semanas_cubiertas
FROM materiales_clase mc
JOIN secciones s ON s.id = mc.seccion_id
JOIN clases c ON c.id = mc.clase_id
GROUP BY s.codigo
ORDER BY s.codigo;
```

**Resultado**

```text
codigo | bloques | semanas_cubiertas 
--------+---------+-------------------
 A1     |      39 |                18
 B2     |      39 |                18
 C3     |      39 |                18
(3 rows)
```

### Q16. Consistencia: toda entrega corresponde a una matrícula activa

```sql
SELECT count(*) AS inconsistencias
FROM entregas e
JOIN actividades a ON a.id = e.actividad_id
LEFT JOIN matriculas m
       ON m.usuario_id = e.alumno_id
      AND m.seccion_id = a.seccion_id
      AND m.estado = 'activo'
WHERE m.usuario_id IS NULL;
```

**Resultado**

```text
inconsistencias 
-----------------
               0
(1 row)
```

### Q17. Sesiones vigentes

```sql
SELECT u.nombre, u.rol, s.creada_en, s.expira_en
FROM sesiones s
JOIN usuarios u ON u.id = s.usuario_id
WHERE s.cerrada_en IS NULL AND s.expira_en > now()
ORDER BY s.expira_en;
```

**Resultado**

```text
nombre         |   rol   |       creada_en        |       expira_en        
-----------------------+---------+------------------------+------------------------
 Valeria Quispe        | alumno  | 2026-10-22 08:00:00-05 | 2026-10-29 08:00:00-05
 Prof. Anderson Ferrer | docente | 2026-10-22 09:00:00-05 | 2026-10-29 09:00:00-05
(2 rows)
```

---

## 11. Coherencia con el proyecto web

| Puerto / pantalla del frontend | Tablas y objetos que la soportan |
|---|---|
| `AuthPort.login / me / logout` | `usuarios`, `sesiones` (Q1, Q17) |
| `ContentPort.listWeeks(seccionId)` y lectura de clase | `semanas`, `clases`, `materiales_clase` filtrados por `seccion_id` (Q3) |
| Tutor RAG con citas (`TutorRagPort`) | `consultas_tutor`, `citas_tutor`; el CHECK de modo impide `evaluacion` (Q12, T17) |
| Lista de prácticas (`AssignmentPort.listForAlumno`) | `actividades` + `matriculas` (Q4) |
| Crear / editar / duplicar / cerrar actividad | `actividades` (estado, ventana, duración) y `rubrica_criterios` (Q5) |
| Sala de examen con countdown y auto-entrega | `actividades.duracion_min`, `ventana_fin`, `entregas.entregado_en` (Q10) |
| Incidencias blur / tab-hide | `incidencias_visibilidad` (Q11) |
| Revisión y nota manual | `calificaciones`, `entrega_rubrica` y `v_notas_entregas` (Q6, Q13) |
| Registro de notas y promedio por sección | `v_notas_entregas` + agregación por sección (Q8, Q9) |
| Regla «el alumno solo ve su sección» | `matriculas` + filtros por `seccion_id`; entrega validada por trigger (Q16, T8) |

La base no califica automáticamente ni descalifica por incidencias: solo registra hechos y el docente decide la nota, tal como define `PRODUCT.md`.

---

## 12. Checklist de la rúbrica

| Criterio | Evidencia |
|---|---|
| 1. Modelo conceptual | Diagrama ER con 15 entidades, atributos y cardinalidades (sección 2) |
| 2. Modelo lógico | Modelo relacional con PK/FK (sección 3) y diccionario generado (sección 4) |
| 3. Normalización | 1FN, 2FN, 3FN/BCNF y eliminación de arreglos y datos derivados (sección 5) |
| 4. Relaciones | 1:1, 1:N y N:M documentadas e implementadas (sección 6) |
| 5. Integridad | 82 restricciones, 4 triggers, 1 vista y 22 pruebas negativas aprobadas (sección 7) |
| 6. Implementación | PostgreSQL 17.10, script reproducible y rebuild verificado (sección 8) |
| 7. Datos de prueba | 15 tablas pobladas, 8 usuarios, 10 entregas y escenarios completos (sección 9) |
| 8. Coherencia con el proyecto web | Mapeo puerto ↔ tabla y consultas que reproducen cada flujo (sección 11) |
