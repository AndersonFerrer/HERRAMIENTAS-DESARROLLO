# Entregas, notas e incidencias — guía de prueba manual

Feature: `odd/tasks/entregas-notas.md`. Reemplaza la persistencia en `localStorage` por
PostgreSQL sobre el esquema existente. **No requiere migraciones ni `db/rebuild.sh`.**

## Antes de empezar

1. PostgreSQL 17 corriendo y la base `algo_plataforma` con datos de demostración.
2. API en `http://localhost:3000` (`pnpm --filter api dev`) y web en
   `http://localhost:5173` con `VITE_BACKEND_URL=http://localhost:3000`.
3. Usuarios de prueba ya cargados: `docente@utp.edu` (secciones A1 y B2) y
   `alumno@utp.edu` (matriculado en A1), contraseña demo habitual. `lucia.ramos@utp.edu`
   es la docente de otra sección: sirve como control negativo.

## Flujo alumno → docente

1. Entra como `alumno@utp.edu`, ve a **Evaluación** y abre una tarea o examen que tenga
   la ventana abierta. La tarjeta debe decir **ENTREGADA** después de entregar.
2. En la sala, cambia de pestaña una vez. El contador de incidencias sube mientras la
   sala está abierta; las incidencias se envían recién al entregar.
3. Pulsa **Entregar**. Verifica que aparece la fecha y que el contador se mantiene.
4. Ve a **Mis entregas**: la entrega aparece con la nota **Pendiente de revisión
   docente**, su código y el número de incidencias.
5. Cierra sesión y entra como `docente@utp.edu`. El **Panel** muestra las entregas por
   calificar de la sección activa; usa el selector para cambiar A1 ↔ B2.
6. **Pendientes de calificar** lista solo entregas sin nota de la sección activa, con el
   nombre real del alumno y sus incidencias.
7. Abre **Calificar**. Con rúbrica, completa todos los criterios (la suma se muestra en
   vivo); sin rúbrica, escribe la nota de 0 a 20. Guarda y confirma que aparece
   **Nota N** y el mensaje de guardado.
8. Vuelve a **Registro de notas**: la nota aparece en la celda y el promedio se actualiza.
   **Exportar CSV** descarga ese mismo valor.

## Verificaciones de regla

- **Re-entrega antes de calificar**: como alumno, re-entra a la sala y entrega otro
  código. Sigue siendo una sola entrega, con el código nuevo y las incidencias nuevas.
- **Re-entrega después de calificar**: repite el intento. Debe rechazarse con
  `La entrega ya fue calificada; no admite re-entrega.` y la nota debe seguir igual.
- **Rúbrica incompleta**: deja un criterio vacío y guarda. El formulario avisa; en la API
  ese caso responde 400 sin escribir nada.
- **Rúbrica fuera de rango**: escribe un puntaje mayor al máximo del criterio; se rechaza
  con el nombre del criterio.
- **Actividad en borrador o ventana cerrada**: el alumno no puede entregar (400 borrador,
  409 ventana cerrada).
- **Sección ajena**: `lucia.ramos@utp.edu` no ve las entregas de A1 ni puede calificarlas.
- **Persistencia real**: recarga el navegador en **Mis entregas** y **Registro de notas**.
  Los datos siguen ahí porque vienen de PostgreSQL, no de `localStorage`.

## Verificación automatizada

```bash
pnpm test                     # suites de API y web (esta incluye entregas.test.ts)
pnpm --filter web build       # tsc -b + Vite
```

`apps/api/test/entregas.test.ts` cubre entrega con incidencias, autoridad de sesión,
re-entrega bloqueada tras calificar, rúbrica completa y fuera de rango sin cambios,
nota directa y recalificación, sección ajena, y rechazos por borrador/ventana sin crear
filas.
