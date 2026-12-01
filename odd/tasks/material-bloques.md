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

- T1 [S1,S2,S3,S4] API: rutas, repositorio transaccional y pruebas de crear/borrar con propiedad, orden y rechazos sin efectos. Route: worker delegado.
- T2 [S1,S5] Contratos: `ContentPort` + adapter HTTP + adapter mock. Route: worker delegado (misma unidad que T1).
- T3 [S1] UI: botón «Nuevo bloque» con formulario y borrado por bloque con confirmación en la página de material. Route: worker delegado.
- T4 [S1-S6] Suite completa, builds, detector, documentación y commits. Route: parent.

## Log

L1 (user decision, verbatim): "Crear y borrar bloques de material".

L2: Origen del hueco: la auditoría de datos encontró que `apps/api/src/contenido/routes.ts` sólo expone `GET /semanas`, `GET /clases/:claseId` y `PUT` de material, así que `MaterialPage` no puede crear ni borrar y lo dice en pantalla. El contrato existente ya resuelve la sección con `seccionVisible` y exige docente dueño en `actualizarMaterial`, y la tabla tiene `UNIQUE (clase_id, seccion_id, orden)`, así que el orden nuevo se calcula dentro de la transacción. Sin cambios de fuente antes de este logbook.
