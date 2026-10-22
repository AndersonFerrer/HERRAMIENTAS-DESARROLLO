# Design System: Algo Plataforma — Principios de Algoritmos

> Fuente: skill `stitch-design-taste`. Este archivo es la única fuente de verdad visual. Toda pantalla nueva debe seguirlo sin excepción.

## Configuración — Diales del proyecto

| Dial | Nivel | Decisión |
|------|-------|----------|
| Creatividad | `5` | Equilibrado con personalidad. App educativa, no landing editorial. Sin imágenes inline en titulares. |
| Densidad | `7` | Alta. Cockpit de editor + consola. Números siempre en mono. |
| Varianza | `5` | Offsets sutiles. Login asimétrico, app interna consistente. |
| Motion | `4` | Sutil: hovers, entradas, skeletons. Sin coreografía. |

## 1. Visual Theme & Atmosphere

Interfaz clínica pero cálida, como un laboratorio bien iluminado. Superficies claras, un solo acento confiable, jerarquía por peso y espaciado, no por decoración. El editor de pseudocódigo es el cockpit: denso, monoespaciado, con consola I/O siempre visible. Densidad 7, varianza 5, motion 4.

## 2. Color Palette & Roles

- **Canvas White** (`#F9FAFB`) — Fondo principal de app.
- **Pure Surface** (`#FFFFFF`) — Cards, paneles, editor.
- **Charcoal Ink** (`#18181B`) — Texto primario. Nunca `#000000`.
- **Steel Secondary** (`#4B5563`) — Texto cuerpo, descripciones. Contraste ≥ 4.5:1 sobre canvas.
- **Muted Slate** (`#6B7280`) — Metadata y mono secundario. Contraste ≥ 4.5:1; el `#94A3B8` anterior no pasaba AA.
- **Whisper Border** (`rgba(15,23,42,0.10)`) — Bordes 1px estructurales.
- **Diffused Shadow** (`0 12px 28px -18px rgba(15,23,42,0.25)`) — Elevación única: borde O sombra suave, nunca halo coloreado sin offset.
- **Electric Blue** (`#3B82F6`) — ÚNICO acento. CTAs, foco, estado activo, enlaces. Saturación < 80%.
- **Emerald Signal** (`#059669`) — Solo semántico: éxito / aprobado.
- **Deep Rose** (`#E11D48`) — Solo semántico: error / entrega tardía.
- **Amber Warmth** (`#D97706`) — Solo semántico: advertencia / incidencia.

Baneados: gradientes neón morados, negro puro, más de un acento por pantalla, grises cálidos/fríos mezclados.

## 3. Typography Rules

- **Display:** `Outfit`, fallback `system-ui` — Track-tight `-0.025em`, leading `1.1`, peso 700–800. Escala `clamp(1.75rem, 3.5vw, 2.75rem)` en app interna (no hero marketing).
- **Body:** `Outfit` 400 — Leading `1.65`, max `65ch`, color Steel.
- **Mono:** `JetBrains Mono`, fallback `ui-monospace` — Pseudocódigo, consola, notas, metadata, timestamps. Todo número con densidad >= 7 va en mono.
- **Banned:** `Inter` en contextos premium, serif genéricas (`Times`, `Georgia`, `Garamond`). Serif siempre baneada en dashboards y editor.

## 4. Component Stylings

- **Buttons:** Planos, sin glow. Primario: Electric Blue fill + texto blanco. Secundario: ghost/outline. Active: `translateY(-1px)` o `scale(0.98)`. Hover: cambio de fondo sutil. Altura mínima `44px`. En móvil, primario full-width.
- **Cards:** Radio `1rem` (12–16px). Fill blanco, borde whisper 1px, sombra difusa única. Padding `1.25–1.5rem`. Sin cards anidadas. En listas densas preferir divisores `border-top`.
- **Inputs/Forms:** Label arriba, helper opcional, error abajo en Deep Rose. Focus ring Electric Blue `2px` offset. Sin floating labels. Gap `0.5rem` en stack label-input-error. Altura `44px`, cuerpo `1rem` (evita auto-zoom iOS). Números con `tabular-nums`.
- **Navegación:** Sidebar con `NavLink` y estado activo (fondo accent-soft + texto accent-strong). Sin recargas completas entre vistas.
- **Iconos:** Set único `lucide-react`, stroke 2. Tamaños 18 (nav), 20 (tarjetas home sobre fondo accent-soft), 15–16 (links y botones), 14 (acciones en fila). Siempre con `aria-hidden` y etiqueta de texto visible — nunca icono solo. Sin emojis ni glifos Unicode (→, ←, ▸) como iconos.
- **Jerarquía:** Sin kickers/eyebrows sobre títulos. El h1 habla solo; la metadata (`sección`, `ventana`, `conteos`) va debajo en `.algo-meta` mono `0.78rem`.
- **Editor:** Fondo Surface, header con selector perfil PSeInt + botones Ejecutar/Limpiar, gutter con números mono Muted Slate, área código JetBrains Mono `0.875rem`, consola dividida Entradas / Salidas / Errores con tabs o paneles.
- **Loaders:** Skeleton shimmer con las dimensiones exactas del layout. Prohibidos spinners circulares.
- **Empty States:** Composición con icono + guía de acción ("Crea tu primera práctica"), nunca solo "Sin datos".
- **Error States:** Inline y contextual, borde o subrayado Deep Rose + acción de recuperación.

## 5. Layout Principles

- **Grid-First:** CSS Grid para estructura. Prohibido `calc()` percentage hacks en flex.
- **Login:** Split asimétrico 55/45 desktop. Izquierda formulario, derecha panel contexto. En móvil colapsa a columna única, panel contexto compacto arriba.
- **App interna:** Sidebar fija `260px` + contenido `max-width 1400px`. Consola del editor siempre visible sin scroll perdido.
- **Feature rows:** Prohibido "3 cards iguales horizontales". Usar Zig-Zag 2 col, bento asimétrico o scroll horizontal.
- **Full-height:** `min-height: 100dvh`, nunca `h-screen`.
- **Contención:** Contenido centrado `max-width 1400px`, padding `1rem` móvil / `2rem` tablet / `2.5rem` desktop.

## 6. Motion & Interaction

- Física spring `stiffness 100, damping 20` en interacciones. Sin easing lineal.
- Stagger en listas: `animation-delay: calc(var(--index) * 60ms)`, cascada, nunca montaje instantáneo.
- Micro-loops perpetuos solo en: dot de estado examen en vivo, cursor del editor, shimmer de skeletons.
- Animar SOLO `transform` y `opacity`. Nunca `top/left/width/height`.
- Respetar `prefers-reduced-motion`.

## 7. Responsive Rules

Verificar SIEMPRE en `375px / 768px / 1440px`. Colapso a columna única < `768px`. Sin scroll horizontal. Body mínimo `14px`. Touch targets `44px`. Navegación desktop horizontal colapsa a menú móvil overlay. Grids bento → stack full-width con padding `1rem`.

## 8. Anti-Patterns (Banned)

Sin emojis, sin `Inter`, sin negro puro, sin glows neón, sin gradientes en headers grandes, sin cursores custom, sin elementos solapados, sin 3-columnas iguales, sin hero centrado en login, sin "Scroll to explore", sin nombres genéricos (Acme/Nexus/John Doe), sin números fake redondos, sin clichés IA (Elevate/Seamless/Unleash/Next-Gen), sin links rotos de Unsplash (usar `picsum.photos/seed/{id}`), sin defaults crudos de shadcn, sin `z-index` spam, sin `h-screen`, sin spinners circulares.
