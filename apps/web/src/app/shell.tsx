import { Navigate, Outlet, useNavigate } from "react-router-dom";
import { Button } from "@algo/ui";
import { useAuth } from "./auth";
import "./shell.css";

export function RequiereSesion() {
  const { user, listo } = useAuth();
  if (!listo) return <p className="shell__cargando">Cargando sesión…</p>;
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}

export function Shell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function salir() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="shell">
      <aside className="shell__side">
        <p className="algo-mono shell__brand">ALGO · UTP</p>
        <nav className="shell__nav">
          <a href="/inicio">Inicio</a>
          <a href="/estudio">Estudio</a>
          <a href="/practica">Práctica</a>
          <a href="/evaluacion">Evaluación</a>
          <a href="/entregas">Entregas</a>
          {user?.rol === "docente" && <a href="/docente">Docente</a>}
        </nav>
        <div className="shell__user">
          <strong>{user?.nombre}</strong>
          <span className="algo-mono">
            {user?.rol} · {user?.seccionIds.join(", ")}
          </span>
          <Button variant="ghost" onClick={salir}>
            Salir
          </Button>
        </div>
      </aside>
      <main className="shell__main">
        <Outlet />
      </main>
    </div>
  );
}
