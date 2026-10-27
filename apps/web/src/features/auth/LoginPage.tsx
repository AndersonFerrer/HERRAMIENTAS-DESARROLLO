import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button, Card, Field } from "@algo/ui";
import { useAuth } from "../../app/auth";
import "./LoginPage.css";

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="skel" aria-hidden="true">
      {Array.from({ length: lines }).map((_, i) => (
        <span key={i} className="skel__line" style={{ ["--i" as string]: i }} />
      ))}
    </div>
  );
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("alumno@utp.edu");
  const [password, setPassword] = useState("utp1234");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.includes("@")) {
      setError("Ingresa un correo UTP válido, ej: usuario@utp.edu.");
      return;
    }
    if (password.length < 4) {
      setError("La contraseña debe tener al menos 4 caracteres.");
      return;
    }
    setCargando(true);
    try {
      const user = await login(email, password);
      navigate(user.rol === "docente" ? "/docente" : "/inicio", {
        replace: true,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No pudimos iniciar sesión.",
      );
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="login">
      <section className="login__form-col" aria-labelledby="login-title">
        <div className="login__brand">
          <span className="login__dot" aria-hidden="true" />
          <span className="algo-mono">UTP · Principios de Algoritmos</span>
        </div>
        <h1 id="login-title">Ingresa a tu sección y sigue tu semana</h1>
        <p className="login__sub">
          Estudio, práctica y evaluación con pseudocódigo PSeInt. Tu docente
          califica, la plataforma registra.
        </p>

        <Card className="login__card">
          <form onSubmit={onSubmit} noValidate>
            <div className="login__grid">
              <Field label="Correo institucional" error={undefined}>
                <input
                  className="algo-input"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={Boolean(error)}
                  placeholder="usuario@utp.edu"
                />
              </Field>
              <Field
                label="Contraseña"
                hint="Piloto: alumno@utp.edu / docente@utp.edu · clave utp1234"
              >
                <input
                  className="algo-input"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </Field>
            </div>

            {error && (
              <p className="login__error" role="alert">
                {error}{" "}
                <button
                  type="button"
                  className="login__link"
                  onClick={() =>
                    setError(
                      "Piloto sin recuperación real. Pide a tu docente restablecer tu acceso de la sección.",
                    )
                  }
                >
                  ¿Necesitas ayuda con tu acceso?
                </button>
              </p>
            )}

            <Button
              type="submit"
              disabled={cargando}
              style={{ width: "100%", marginTop: "1rem" }}
            >
              <span className="link-icon" style={{ justifyContent: "center" }}>
                {cargando ? "Verificando…" : "Ingresar"}
                {!cargando && <ArrowRight size={16} aria-hidden="true" />}
              </span>
            </Button>
          </form>
        </Card>

        <p className="login__foot algo-mono">
          18 semanas · 3 modos · PSeInt perfil curso
        </p>
        <p className="login__foot algo-mono">
          ¿Primera vez? <Link to="/registro">Crea tu cuenta de alumno</Link>
        </p>
      </section>

      <aside className="login__context" aria-label="Contexto del curso">
        <div className="login__context-inner">
          <h2>Estudia con citas, practica con tutor, rinde sin tutor.</h2>
          <ul className="login__modes">
            <li>
              <strong>Estudio</strong>
              <span>Contenido + tutor RAG con fuentes [S3-C1].</span>
            </li>
            <li>
              <strong>Práctica</strong>
              <span>Editor PSeInt con entradas, salidas y errores.</span>
            </li>
            <li>
              <strong>Evaluación</strong>
              <span>Sin tutor. Entrega registrada, nota manual.</span>
            </li>
          </ul>
          <div className="login__console algo-mono" aria-hidden="true">
            <p>$ Algoritmo ParImpar</p>
            <p>$&nbsp;&nbsp;Leer n</p>
            <p>$&nbsp;&nbsp;Escribir "Revisa tu salida"</p>
            <p>$ FinAlgoritmo</p>
          </div>
        </div>
      </aside>
    </div>
  );
}
