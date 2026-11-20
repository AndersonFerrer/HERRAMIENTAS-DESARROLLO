# Feature: contenido del sílabo y runner real (avance del proyecto integrador)

Branch: `feat/contenido-runner` · Entrega: `apps/api` + PostgreSQL local · Runner de pruebas: `pnpm --filter api test`

## Specs

S1. `semanas` (18) y `clases` (36) reflejan el sílabo **100000I07N**, ciclo 2026-2, con el temario por unidad: Unidad 1 "Estructura secuencial" (semanas 1-6), Unidad 2 "Estructuras condicionales" (semanas 7-12), Unidad 3 "Estructuras repetitivas" (semanas 13-18). Se eliminan las semanas actuales que no pertenecen al curso (arreglos, recursividad, archivos).

S2. `materiales_clase` contiene contenido real por clase y sección (3 secciones), con dos bloques por clase: "Qué estudiar" (teoría del tema) y "Ejemplo ejecutable" o "Reto" (práctica del tema). El contenido se replica por sección para que cada docente lo edite por separado.

S3. El calendario de evaluación del sílabo queda reflejado en el contenido: `(20%)PC1 + (25%)PC2 + (25%)PA + (30%)EXFN`; PC1 semana 6, PC2 semana 12, PA semana 16 (promedio de las sesiones 2, 5, 11 y 16), EXFN semana 18; nota mínima aprobatoria 12.

S4. `GET /semanas?seccionId=` devuelve `Week[]` con semanas, clases y bloques de material de la sección pedida. Requiere sesión y valida la sección con `puedeVerSeccion()`; sin `seccionId` usa la primera sección de la sesión. Código `seccion_invalida` si no es visible.

S5. `GET /clases/:id` devuelve la clase con los bloques de material de las secciones visibles; `404` con código `no_encontrado` si la clase no existe o no es visible.

S6. `PUT /clases/:claseId/materiales/:materialId` (solo docente dueño de la sección del bloque) actualiza `titulo`, `resumen` y `cuerpo`, y devuelve el bloque actualizado. Docente ajeno → `403` código `no_autorizado`; alumno → `403`.

S7. `POST /runner/run` interpreta el subconjunto PSeInt del curso: `Algoritmo/FinAlgoritmo`, `Definir ... Como ...`, asignación `<-`, `Escribir` (con coma), `Leer`, `Si/Entonces/SiNo/FinSi`, `Mientras/Hacer/FinMientras`, `Para ... Hasta ... [Con Paso] Hacer/FinPara`, `Repetir ... Hasta Que`, `Segun ... Hacer/Caso/De Otro Modo/FinSegun`, operadores `+ - * / % ^`, relaciones `= <> < > <= >=`, lógicos `Y O NO`, literales `Verdadero/Falso`, funciones `Abs Trunc Redon Longitud Mayusculas Minusculas`. Errores en español con número de línea; `exitCode` 1 si hay errores.

S8. Límites del runner: código 8 KB, 20 entradas, salida 500 líneas, 100 000 pasos de ejecución. Cada límite devuelve un error legible, nunca un cuelgue ni un 500.

S9. `HttpContentAdapter` implementa `ContentPort` completo y `HttpRunnerAdapter` implementa `PseudocodeRunnerPort`; `services.ts` los usa cuando `VITE_BACKEND_URL` está definido. Ningún contrato de `packages/ports` cambia de forma incompatible.

S10. Verificación: tests de integración de contenido (aislamiento por sesión, edición del dueño, rechazo a docente ajeno y a alumno, 404 de clase invisible) y del intérprete (un caso por estructura del sílabo: secuencial, condicional simple/doble/anidada/múltiple, Para, Mientras, Repetir, más errores y límites). Rebuild limpio de la base, `pnpm --filter api test`, `pnpm --filter api build`, `pnpm --filter web build`.

## Tasks

- T1 [S1, S2, S3] Reescribir el contenido del sílabo en `db/02_seed.sql`. — pendiente
- T2 [S4, S5, S6] Endpoints de contenido y aislamiento por sección. — pendiente
- T3 [S9] `HttpContentAdapter` + `services.ts`. — pendiente
- T4 [S7, S8] Intérprete PSeInt y `POST /runner/run`. — pendiente
- T5 [S9] `HttpRunnerAdapter` + `services.ts`. — pendiente
- T6 [S10] Tests, rebuild, builds y verificación. — pendiente

## Log

L1 (solicitud original, textual):
"Bien esta bieb ty propuesto pero si es un avance del proyecto integrador, asi que vamos por los 2 puertos que dices, ahora te paso el silabo del curso de principios dealgoritmos como para que puedas rellenar el contenido por defecto: [sílabo 100000I07N, 2026 - Ciclo 2 Agosto]"

L2: El runner del mock no interpreta: solo recorre líneas y ecoa `Escribir`. Conectarlo al servidor exige escribir un intérprete real, así que el puerto del runner pasa de falso a real.

L3: El intérprete vive en `apps/api/src/runner/` y no en un paquete compartido: el mock sigue existiendo para el modo sin backend y mover el intérprete a `packages/` exigiría cablear build, alias y workspace sin beneficio para la demo.
