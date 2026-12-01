# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## Tests

La lógica pura de la app —`src/lib/fechas.ts`, `src/lib/notas.ts` y
`src/lib/evaluacion.ts`— tiene suite propia con `node:test`, ejecutada con `tsx`
igual que la de la API y sin dependencias nuevas:

```sh
pnpm --filter web test
```

Desde la raíz del repositorio, `pnpm test` corre esta suite y la de la API, y
sale distinto de cero si alguna falla.

Limitación declarada: esta suite no tiene DOM (ni `jsdom` ni navegador), así que
hooks, efectos e interacción **no** están cubiertos. Lo que los componentes
pintan se sigue verificando con `pnpm --filter web build`; cubrirlo con pruebas
queda para una pasada futura con `jsdom` o Playwright.

El runner toma `tsx` del paquete de la API (`test/tsx-cargador.mjs`), porque
`apps/web` no lo declara: pnpm no comparte `node_modules` entre paquetes.

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
