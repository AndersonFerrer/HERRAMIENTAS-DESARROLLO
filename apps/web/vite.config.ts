import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const root = dirname(fileURLToPath(import.meta.url));
const pkg = (name: string, entry: string) =>
  resolve(root, "..", "..", "packages", name, entry);

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@algo/ports": pkg("ports", "src/index.ts"),
      "@algo/mock-data": pkg("mock-data", "src/index.ts"),
      "@algo/adapters-mock": pkg("adapters-mock", "src/index.ts"),
      "@algo/adapters-http": pkg("adapters-http", "src/index.ts"),
      "@algo/ui": pkg("ui", "src/index.tsx"),
      "@algo-ui-css": pkg("ui", "src/ui.css"),
    },
  },
});
