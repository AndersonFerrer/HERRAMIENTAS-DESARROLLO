# Sistema de diseño — Algo Plataforma (sincronizado)

Sincronizado desde `apps/web/src/styles/tokens.css` y `DESIGN.md`. Sólo se registran valores
que existen en esas fuentes. Las filas marcadas **propuesta** son correcciones de contraste
medidas, no tokens vigentes: se aplican cuando se apruebe el rediseño.

## Color

| Token | Valor | Uso | Fuente |
|---|---|---|---|
| `--canvas` | `#f9fafb` | Fondo de app | `apps/web/src/styles/tokens.css` |
| `--surface` | `#ffffff` | Cards, paneles, editor | `apps/web/src/styles/tokens.css` |
| `--ink` | `#18181b` | Texto primario | `apps/web/src/styles/tokens.css` |
| `--steel` | `#4b5563` | Texto cuerpo | `apps/web/src/styles/tokens.css` |
| `--slate` | `#6b7280` | Metadata, mono secundario | `apps/web/src/styles/tokens.css` |
| `--border` | `rgba(15, 23, 42, 0.1)` | Bordes 1px estructurales | `apps/web/src/styles/tokens.css` |
| `--accent` | `#3b82f6` | Acento único: foco, bordes, fills suaves | `apps/web/src/styles/tokens.css` |
| `--accent-strong` | `#1d4ed8` | Texto de enlace, texto sobre accent-soft | `apps/web/src/styles/tokens.css` |
| `--accent-soft` | `rgba(59, 130, 246, 0.1)` | Fondo de estado activo | `apps/web/src/styles/tokens.css` |
| `--rose` | `#e11d48` | Error, entrega tardía | `apps/web/src/styles/tokens.css` |
| `--emerald` | `#059669` | Éxito, aprobado | `apps/web/src/styles/tokens.css` |
| `--amber` | `#d97706` | Advertencia, incidencia | `apps/web/src/styles/tokens.css` |
| `--emerald-strong` | `#047857` | **propuesta**: texto semántico de éxito | Contraste medido sobre `#ffffff` |
| `--amber-strong` | `#b45309` | **propuesta**: texto semántico de advertencia | Contraste medido sobre `#ffffff` |

Contraste medido (AA exige 4.5:1 en texto normal, 3:1 en texto grande y elementos de UI):

| Combinación | Ratio | Veredicto |
|---|---|---|
| `#18181b` sobre `#f9fafb` | ≈ 16.9:1 | AAA |
| `#4b5563` sobre `#ffffff` | ≈ 8.6:1 | AAA |
| `#6b7280` sobre `#ffffff` | ≈ 4.8:1 | AA |
| `#1d4ed8` sobre `#ffffff` | ≈ 7.0:1 | AAA |
| `#ffffff` sobre `#3b82f6` | ≈ 3.7:1 | **falla AA** en texto normal; válido sólo ≥ 18.66px bold |
| `#ffffff` sobre `#1d4ed8` | ≈ 6.6:1 | AAA |
| `#e11d48` sobre `#ffffff` | ≈ 5.9:1 | AA |
| `#059669` sobre `#ffffff` | ≈ 3.9:1 | **falla AA** en texto normal |
| `#047857` sobre `#ffffff` | ≈ 6.0:1 | AA |
| `#d97706` sobre `#ffffff` | ≈ 3.9:1 | **falla AA** en texto normal |
| `#b45309` sobre `#ffffff` | ≈ 5.1:1 | AA |

Consecuencia: el botón primario del sistema usa relleno `--accent` con texto blanco y no pasa AA.
El rediseño propone relleno `--accent-strong` para el primario y reserva `--accent` para foco y
bordes. Las etiquetas semánticas en texto usan las variantes `-strong`.

## Tipografía

| Token | Valor | Uso | Fuente |
|---|---|---|---|
| `--font-display` | `Outfit, system-ui, -apple-system, sans-serif` | Títulos y cuerpo | `apps/web/src/styles/tokens.css` |
| `--font-mono` | `"JetBrains Mono", ui-monospace, SFMono-Regular, monospace` | Código, consola, notas, fechas, conteos | `apps/web/src/styles/tokens.css` |

Reglas de `DESIGN.md`: display tracking `-0.025em`, leading `1.1`, peso 700–800; cuerpo leading
`1.65`, máximo `65ch`, color Steel; todo número de densidad ≥ 7 va en mono. Escala de `h1`
`clamp(1.5rem, 2.5vw + 1rem, 2.25rem)` en app interna. `DESIGN.md` banea `Inter` y cualquier serif.

## Espaciado y formas

| Token | Valor | Uso | Fuente |
|---|---|---|---|
| `--radius` | `1rem` | Cards y contenedores | `apps/web/src/styles/tokens.css` |
| `--shadow` | `0 12px 28px -18px rgba(15, 23, 42, 0.25)` | Elevación única | `apps/web/src/styles/tokens.css` |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Salidas de transición | `apps/web/src/styles/tokens.css` |
| `--speed-fast` | `150ms` | Micro-interacciones | `apps/web/src/styles/tokens.css` |

De `DESIGN.md`: padding de card `1.25–1.5rem`, altura mínima de control `44px`, focus ring 2px
con offset 2, sidebar `260px`, contenido `max-width 1400px`, padding `1rem/2rem/2.5rem`
(móvil/tablet/desktop), `min-height: 100dvh`.

## Reglas de componentes

| Componente | Regla | Fuente |
|---|---|---|
| Botón primario | Plano, sin glow, altura mínima 44px, hover con cambio de fondo, `translateY(-1px)` al activar | `DESIGN.md` |
| Botón secundario | Ghost u outline | `DESIGN.md` |
| Card | Radio 1rem, superficie blanca, borde 1px, sombra única, sin cards anidadas | `DESIGN.md` |
| Input | Label arriba, error abajo en Deep Rose, focus ring 2px, sin floating labels, 44px | `DESIGN.md` |
| Navegación | Sidebar con estado activo `accent-soft` + texto `accent-strong` | `DESIGN.md` |
| Iconos | `lucide-react` stroke 2, tamaños 18/20/15–16/14, siempre con `aria-hidden` y texto visible | `DESIGN.md` |
| Metadata | Mono `0.78rem` en Slate, debajo del título, nunca como kicker sobre el h1 | `DESIGN.md` / `tokens.css` |
| Loaders | Skeleton con las dimensiones del layout; prohibido spinner circular | `DESIGN.md` |
| Empty state | Icono + guía de acción concreta | `DESIGN.md` |
| Motion | Sólo `transform` y `opacity`, stagger `60ms`, `prefers-reduced-motion` respetado | `DESIGN.md` |
| Prohibido | Emojis, `Inter`, negro puro, glows, 3 columnas iguales, `h-screen`, `z-index` spam | `DESIGN.md` |
