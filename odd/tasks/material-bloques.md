# Feature: crear y borrar bloques de material

Branch: `codex/secciones-actividades` · Delivery: ask-on-risk, local work-unit commits only · Baseline: `3a6800f`
Checks: suite aislada de la API (base desechable), builds de API y web, detector sobre la UI tocada; sin navegador.

## Specs

S1 (user decision, verbatim, elegida sobre tests de web, recuperación de contraseña y consolidar): "Crear y borrar bloques de material" — la página de material del docente debe permitir **agregar** un bloque a una clase y **eliminarlo**, no sólo editar los existentes.

S2 (contexto de producto): el material vive en `materiales_clase` por `(clase_id, seccion_id, orden)`, con `UNIQUE` sobre esa terna. Crear debe asignar el siguiente `orden` dentro de esa clase y sección, y sólo puede hacerlo el docente dueño de la sección; borrar sólo el dueño y sólo si el bloque pertenece a esa clase.

S3. El bloque creado entra sin embedding (`embedding = null`), así la recuperación híbrida lo re-embebe sola en la siguiente consulta; nada llama al proveedor desde el guardado del docente.

S4. Rechazos sin efectos: título vacío, resumen mayor a 240 caracteres, cuerpo vacío, sección ajena, clase ajena o bloque ajeno responden 4xx y no cambian ninguna fila.

S5. Contratos estables: `ContentPort` crece con dos métodos; ninguna firma existente cambia; el modo mock sigue funcionando sin backend.

S6 (inherited): "si pero no la compruebes desde el navegador" — verificación por suite, builds y detector; la comprobación visual queda al usuario.

Assumptions (agent-owned): `POST /clases/:claseId/materiales?seccionId=` devuelve 201 con el bloque y `DELETE /clases/:claseId/materiales/:materialId` responde 204; `seccionId` es opcional y, sin él, se usa la primera sección del docente, igual que en `GET /semanas`; el `orden` se calcula con `max(orden)+1` dentro de una transacción; borrar un bloque con puntajes de rúbrica ligados no aplica (la FK es a `rubrica_criterios`, no a material) y no hay FKs que apunten a `materiales_clase`.

Contract (fixed seam):
- `packages/ports`: `crearMaterial(claseId, seccionId, input: {titulo: string; resumen?: string; cuerpo: string}): Promise<ClassSection>` y `eliminarMaterial(claseId, materialId): Promise<void>` en `ContentPort`.
- HTTP: `POST /clases/:claseId/materiales?seccionId=` → 201 `ClassSection`; `DELETE /clases/:claseId/materiales/:materialId` → 204.
- Validación: `titulo` 1–160 (trim), `resumen` ≤ 240, `cuerpo` 1–20 000 (trim, no vacío).

## Tasks

- T1 [S1,S2,S3,S4] API: rutas, repositorio transaccional y pruebas. Verified: 10 pruebas nuevas, RED 0/10 → GREEN; suite 197.
- T2 [S1,S5] Contratos: `ContentPort` + adapter HTTP + adapter mock. Verified: adapter HTTP cubierto por prueba; mock actualiza sus semanas clonadas.
- T3 [S1] UI: «Nuevo bloque» con formulario y borrado por bloque con confirmación. Verified: build web OK, detector `[]`.
- T4 [S1-S6] Suite completa, builds, documentación y commits. Verified: 199/199, builds sin errores, logbook al día.

## Log

L1 (user decision, verbatim): "Crear y borrar bloques de material".

L2: Origen del hueco: la auditoría de datos encontró que `apps/api/src/contenido/routes.ts` sólo expone `GET /semanas`, `GET /clases/:claseId` y `PUT` de material, así que `MaterialPage` no puede crear ni borrar y lo dice en pantalla. El contrato existente ya resuelve la sección con `seccionVisible` y exige docente dueño en `actualizarMaterial`, y la tabla tiene `UNIQUE (clase_id, seccion_id, orden)`, así que el orden nuevo se calcula dentro de la transacción. Sin cambios de fuente antes de este logbook.

L3 (implementado): API con `POST /clases/:claseId/materiales?seccionId=` (201) y `DELETE /clases/:claseId/materiales/:materialId` (204), sólo el docente dueño; el `orden` se calcula con `max+1` dentro de una transacción que bloquea la sección con `FOR NO KEY UPDATE` —elegido para no chocar con los `FOR KEY SHARE` que ya usan las actividades—, así dos creaciones concurrentes no violan `UNIQUE (clase_id, seccion_id, orden)` (probado sosteniendo el lock). Los bloques nuevos quedan sin embedding y la re-embebida perezosa los toma en la siguiente consulta. Contratos: `ContentPort.crearMaterial`/`eliminarMaterial`, implementados en los dos adapters. UI: «Nuevo bloque» con formulario (título, resumen opcional, cuerpo), creación con la sección activa, recarga de la clase y errores del servidor literales; «Eliminar» por bloque con confirmación que nombra el bloque; el estado vacío ahora invita a crear el primero. **Inconsistencia corregida de paso**: el `PUT` de material aceptaba cuerpos de hasta 8 000 caracteres y el alta hasta 20 000, así que un bloque grande no se podía volver a guardar; ambos quedaron en 20 000 con una prueba que crea 12 000 y lo edita. Verificación: suite **199/199** (197 + 10 de la feature + 1 de adapter + 1 del límite), builds de API y web sin errores TS, detector `[]` en la página.
