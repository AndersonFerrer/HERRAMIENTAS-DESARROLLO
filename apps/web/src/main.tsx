import { StrictMode, useMemo } from "react";
import { createRoot } from "react-dom/client";
import "@algo-ui-css";
import "./styles/tailwind.css";
import "./styles/tokens.css";
import "./index.css";
import App from "./App.tsx";
import { AuthProvider } from "./app/auth";
import { ServicesProvider } from "./app/service-context";
import { createServices } from "./app/services.ts";

function Raiz() {
  const services = useMemo(() => createServices(), []);
  return (
    <ServicesProvider services={services}>
      <AuthProvider services={services}>
        <App />
      </AuthProvider>
    </ServicesProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Raiz />
  </StrictMode>,
);
