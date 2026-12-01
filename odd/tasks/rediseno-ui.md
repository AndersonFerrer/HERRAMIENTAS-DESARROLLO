# Feature: rediseño UI/UX por pantallas (piloto: panel del docente)

Branch: `codex/secciones-actividades` · Delivery: ask-on-risk, local work-unit commits only · Baseline: `be40a8a`
Checks: builds de web, contraste medido (WCAG AA), detector de Impeccable sobre el código cambiado; sin navegador automatizado.

## Specs

S1 (user request, verbatim): "bien vamos por el panel del docente, pero quiero que uses tailwindcss o alguna libreria de componentes con buenos contrastes visuales usa la skill de impecabble para el rediseño total pero por partes claro como dices, y tambien frontend-design" — El rediseño es total en dirección, pero se implementa pantalla por pantalla. La primera pantalla es el **panel del docente**. Se usan las skills `impeccable`, `frontend-design` y `gentle-ui-design`, con `gentle-design` como dueña de la entrega (artboards en `design/`).

S2. Direcciones visuales antes de código: cada pantalla se aprueba en artboards autocontenidos (1440 px), con contenido real del curso y contraste AA verificado. No se escribe código de producción sobre una dirección sin aprobar.

S3. Contraste: todo texto normal cumple 4.5:1 y todo elemento de UI 3:1. Hallazgo medido en el sistema vigente: el botón primario (blanco sobre `#3b82f6`) da 3.7:1 y no cumple AA; el rediseño usa `#1d4ed8` como relleno primario (6.6:1). Las etiquetas semánticas en texto usan variantes oscuras (`#047857`, `#b45309`).

S4. Stack: la dirección aprobada se implementa con **Tailwind CSS v4** como sistema de estilos, mapeando los tokens existentes en `@theme`. La decisión sobre una librería de componentes (HeroUI u otra) se toma al iniciar la implementación, no antes; los artboards no usan frameworks.

S5. Alcance por partes: el panel del docente es la pantalla piloto que fija el lenguaje visual. Las demás pantallas (estudio, práctica, evaluación, entregas, registro de notas, chat del tutor) se migran después, una por una, reutilizando los componentes que salgan del piloto.

S6. Reglas vigentes que se conservan: densidad 7, un solo acento, números en mono, cards sin anidar, sin emojis, sin negro puro, sin tres columnas iguales, `min-height: 100dvh`, focus visible, `prefers-reduced-motion`.

S7. "si pero no la compruebes desde el navegador" — la verificación es build, contraste calculado y detector; la comprobación visual fina queda en el canvas de diseño que revisa el usuario.

## Tasks

- T1 [S1,S2,S3] Design system sync + tres direcciones del panel del docente. Verified: `design/system.md` y `design/system.html` sincronizados desde `tokens.css` + `DESIGN.md`; 3 artboards 1440px.
- T2 [S1,S2,S3] Aprobación de dirección. Verified: usuario eligió **01 · Cockpit de sección** en el canvas.
- T3 [S3,S4] Stack y tokens. Verified: Tailwind v4 (`@tailwindcss/vite`) con `@theme` mapeando los tokens del proyecto; primario pasa a `#1d4ed8`.
- T4 [S1,S5,S6] Implementación del panel del docente con la dirección aprobada. Verified: `TeacherDashboard.tsx` reescrito (franja única de cifras, cola en tabla con divisores, panel «Esta semana»), `TeacherDashboard.css` eliminado.
- T5 [S3,S6,S7] Contraste, detector, build y commit. Verified: detector de Impeccable `[]`, build web OK, suite 185/185.
- T6 [S5] Migración de las pantallas restantes con los componentes del piloto (fuera de esta entrega).

## Log

L1 (user request, verbatim): "bien vamos por el panel del docente, pero quiero que uses tailwindcss o alguna libreria de componentes con buenos contrastes visuales usa la skill de impecabble para el rediseño total pero por partes claro como dices, y tambien frontend-design"

L2: Sincronización del sistema de diseño ejecutada (`design/system.md`, `design/system.html`) desde `apps/web/src/styles/tokens.css` y `DESIGN.md`; sin ella el gate de `gentle-design` no permite diseñar. Se midieron los contrastes y se documentaron tres fallas AA del sistema vigente (botón primario, emerald y amber como texto). Direcciones escritas en `design/panel-docente/`: `01-cockpit-seccion.html`, `02-bandeja-calificacion.html`, `03-bitacora-seccion.html`; las dos últimas quedan como alternativas de la elegida. Sin cambios de código de producción antes de este logbook.

L3 (implementación del piloto): dirección aprobada `01-cockpit-seccion.html` (las otras dos quedan como alternativas). Implementado en `apps/web/src/features/teacher/TeacherDashboard.tsx` con Tailwind v4: tokens en `apps/web/src/styles/tailwind.css` vía `@theme`, plugin en `vite.config.ts`. La franja de cifras es una sola pieza con divisores (no tres cards iguales), la cola de calificación es una tabla con encabezados semánticos y enlaces a la revisión, y el panel «Esta semana» ordena por vencimiento y marca las vencidas en rojo. Contraste: el botón primario usa `#1d4ed8` (6.6:1) en lugar de `#3b82f6` (3.7:1) y las etiquetas de incidencias usan `#b45309` (5.1:1). El rail de navegación queda como está: pertenece al shell compartido con el alumno y se migra cuando se aborde el layout común, no en el piloto. Verificación: `pnpm --filter web build` OK, detector de Impeccable sobre el archivo cambiado devuelve `[]`, suite 185/185 sin cambios de API. Costo: el bundle pasa de 160 kB a 162 kB gzip por Tailwind.

L4 (shell implementado, parte 2): dirección aprobada `02-rail-iconos-topbar.html` (01 y 03 quedan como alternativas). `apps/web/src/app/shell.tsx` reescrito con Tailwind: rail de 72px con tooltip accesible por hover y foco, estado activo con `aria-current=page`, barra superior pegajosa con el selector de sección como pastillas (`aria-pressed`), ruta actual en mono, acción primaria solo para docente y menú de cuenta con `details/summary` (sin estado extra) para cerrar sesión. En móvil, barra inferior con los mismos destinos. `shell.css` eliminado y `TeacherSectionSelector` retirado por quedar sin uso (el control vive ahora en la barra superior). Incidente de build: tras el `pnpm add` de Tailwind, `packages/ui` dejó de resolver los tipos de React (TS2875 en `react/jsx-runtime`) porque es un paquete sólo-fuente con `peerDependencies`; se declararon `react` y `@types/react` como devDependencies de `packages/ui`. Verificación: build web OK, detector de Impeccable `[]` sobre shell y panel, suite 185/185.

L5 (defecto reportado por el usuario): el botón «Nueva actividad» no mostraba su texto hasta el hover. Causa real: **capas CSS**, no especificidad — `tokens.css` estaba sin capa y una regla sin capa gana sobre cualquier `@layer`, incluidas las utilidades de Tailwind. `a{color:var(--accent-strong)}` vencía a `text-white`, así que el texto quedaba `#1d4ed8` sobre fondo `#1d4ed8`; en hover entraba `a:hover` y se veía mal. Corregido envolviendo `tokens.css` y la regla de `body` de `index.css` en `@layer base` (el `@import` de Google Fonts queda fuera, donde CSS lo exige). Verificado en el CSS emitido por el build: `a{color}`, `h1`, `button` y `.algo-meta` viven ahora dentro de `@layer base`. Commit `0855b24`.

L6 (estudio, parte 3): tres direcciones en `design/estudio/`: `01-lector-rail-semanas.html`, `02-lector-muelle-tutor.html`, `03-modo-cuaderno.html`. Contenido real de la semana 4 (declaración, asignación, intercambio con temporal) y la pregunta que el usuario reportó como fallo de recuperación, con sus fuentes `S4-C1`/`S4-C2`. El índice de 18 semanas queda para cuando se apruebe la dirección, reutilizando su lenguaje.

L7 (estudio implementado): dirección aprobada `01-lector-rail-semanas.html`. `ClassReaderPage` quedó en tres zonas (índice 236px pegajoso con las 18 semanas y la activa desplegada en clases, columna de lectura a 760px, tutor 372px), `StudyIndexPage` como entrada al curso sin franja de cifras —conteos reales por semana, 1/2 columnas— y `TutorPanel` reestilado conservando su API y su llamada al puerto. Las tres hojas CSS se borraron. Hallazgo del worker que evitó una regresión: `.skel__line--short` sólo vivía en `StudyIndexPage.css` y la usan cinco pantallas; se movió a `tokens.css` dentro de `@layer base` como primitivo global de skeleton. Desviaciones honestas del artboard, sin inventar datos: no hay campo «unidad» ni entradilla de clase, así que el meta va debajo del h1 y la entradilla usa el resumen real del primer bloque; se omitió el botón «Ejecutar en el editor» porque ningún material enlaza a una actividad; el índice enlaza a la primera clase de cada semana porque el router no tiene ruta de semana.

L8 (defecto reportado en el lector): el índice de semanas tenía scroll horizontal y recortaba los títulos. Causa: `lg:overflow-y-auto` habilita también `overflow-x`, y los títulos de clase no envolvían, así que el contenido desbordaba los 236px; el número de semana quedaba empujado fuera de la ventana visible y por eso las semanas 2–18 parecían ítems de clase sin numerar. Corregido en `ClassReaderPage.tsx`: `overflow-x-clip` en el índice, títulos con `break-words` y `leading-snug` en vez de `truncate`, número con `shrink-0`, y columnas fluidas (`minmax(200px,248px)` para el índice, `minmax(320px,372px)` para el tutor, el centro absorbe el resto) con la columna de lectura centrada en su franja para no dejar un hueco a un lado. Verificado: build web OK y detector `[]`.
