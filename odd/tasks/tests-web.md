# Feature: tests en la web

Branch: `codex/secciones-actividades` · Delivery: ask-on-risk, local work-unit commits only · Baseline: `25149e8`
Checks: la propia suite nueva, la suite de la API intacta, build de web.

## Specs

S1 (user request, verbatim): "bien quiero que incluyas los tests en web ahora" — `apps/web` debe tener pruebas ejecutables y un comando de test, no sólo build.

S2. Alcance concreto: la lógica pura que puede romperse en silencio — formato de fechas y vencimientos (`lib/fechas.ts`), cálculo de promedios del registro de notas y la guarda de la plantilla del examen. Los componentes se cubren indirectamente; no se monta DOM.

S3. Sin dependencias nuevas: `node:test` con `tsx`, igual que la suite de la API, que ya está probada en este repo. Se evita el riesgo de compatibilidad entre `vitest` y la versión de Vite instalada.

S4. `pnpm test` en la raíz ejecuta **ambas** suites (API y web) y sigue saliendo 0 sólo si las dos pasan. `pnpm --filter web test` corre sólo la web.

S5. Regresión de la suite de la API: sus 199 pruebas siguen verdes y no se modifican para acomodar la nueva.

Limitations declared: sin DOM no se prueban hooks, efectos ni interacción; eso queda para una pasada futura con jsdom o Playwright, y se dice en el README del paquete.

## Tasks

- T1 [S1,S3] Runner: script `test` en `apps/web`, carpeta `test/`, configuración mínima para tsx. Verified: `node --import tsx --test test/*.test.ts`; `tsx` declarado en `apps/web`. Commit: `5ba2a3f`.
- T2 [S2] Pruebas de `lib/fechas.ts` (formatos y límites de vencimiento), promedios y guarda de plantilla. Verified: 40/40 (fechas 19, notas 9, evaluación 12), sensibilidad a mutantes comprobada en copia fuera del repo. Commit: `5ba2a3f`.
- T3 [S4,S5] Script raíz que corre ambas suites; verificar que la de la API sigue intacta. Verified: `pnpm test` corre API y web en paralelo; API 199/199 y web 40/40. Commit: `5ba2a3f`.
- T4 [S1-S5] Documentación y commit. Verified: `apps/web/README.md` declara la limitación sin DOM; `docs/entregas-notas.md` y `docs/tutor-rag.md` actualizados. Commit: `5ba2a3f`.

## Log

L1 (user request, verbatim): "bien quiero que incluyas los tests en web ahora".

L2: Estado previo: `apps/web` no tiene runner ni un solo test; la verificación de cada cambio web fue build + detector + revisión manual, y en esta sesión dos defectos reales (el scroll lateral del índice y el botón invisible) los encontró el usuario en el navegador. Se elige `node:test` + `tsx` porque el repo ya lo usa para la API y evita el riesgo de `vitest` contra la versión de Vite instalada. Sin cambios de fuente antes de este logbook.

L3 (implementado): `apps/web` tiene suite propia con **`node:test` + `tsx`**, sin dependencias nuevas de framework: `test/fechas.test.ts` (19), `test/notas.test.ts` (9) y `test/evaluacion.test.ts` (12). El worker verificó sensibilidad a mutantes en una copia fuera del repo: `estaVencida` con `<=` rompe 3 tests, `promedio` dividiendo por `length` rompe 2, `puedeEntregar` mal definido rompe 6 y quitar la precedencia de `entregada` rompe 2 — o sea, las pruebas muerden, no acompañan. El script raíz pasó a `pnpm --parallel --filter api --filter web test`: corre ambas aunque una falle y sale distinto de cero. Correcciones del padre sobre el trabajo del worker: (a) el worker resolvió el `tsx` **prestándolo de `apps/api`** con un cargador propio; se declaró `tsx` en `devDependencies` de `apps/web` y el cargador se borró — la suite ya no depende de que la API lo use; (b) el docstring de `lib/fechas.ts` decía «5 dic» y la salida real rellena a dos dígitos, corregido; (c) `docs/entregas-notas.md` y `docs/tutor-rag.md` describían `pnpm test` como suite sólo de la API, actualizados; (d) el borde «docente cerró + ventana vencida + sin entrega» no estaba fijado y quedaba en `vencida` por accidente: ahora hay un test que lo declara a propósito. Incidente propio: mi primera versión de ese test usó `it` en un archivo que sólo importa `test`, y la suite quedó «cancelled» en vez de roja; corregido. Verificación final: **web 40/40, API 199/199**, `pnpm -r build` verde. Limitación declarada en `apps/web/README.md`: sin DOM no se cubren hooks, efectos ni interacción.
