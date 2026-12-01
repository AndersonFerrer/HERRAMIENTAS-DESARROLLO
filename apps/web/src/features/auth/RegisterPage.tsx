import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button, Card, Field } from "@algo/ui";
import type { SeccionResumen, Sexo } from "@algo/ports";
import { useAuth } from "../../app/auth";
import { useServices } from "../../app/service-context";
import "./LoginPage.css";

const SEXOS: Array<{ valor: Sexo; etiqueta: string }> = [
  { valor: "femenino", etiqueta: "Femenino" },
  { valor: "masculino", etiqueta: "Masculino" },
  { valor: "otro", etiqueta: "Otro" },
];

function dosDigitos(n: number): string {
  return String(n).padStart(2, "0");
}

/** Fecha máxima de nacimiento: hoy menos 17 años. */
function fechaMaximaNacimiento(): string {
  const hoy = new Date();
  return `${hoy.getFullYear() - 17}-${dosDigitos(hoy.getMonth() + 1)}-${dosDigitos(hoy.getDate())}`;
}

export default function RegisterPage() {
  const { register } = useAuth();
  const { secciones } = useServices();
  const navigate = useNavigate();

  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [seccionId, setSeccionId] = useState("");
  const [sexo, setSexo] = useState<Sexo | "">("");
  const [fechaNacimiento, setFechaNacimiento] = useState("");
  const [lista, setLista] = useState<SeccionResumen[]>([]);
  const [cargandoSecciones, setCargandoSecciones] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vigente = true;
    secciones
      .listarSecciones()
      .then((data) => {
        if (!vigente) return;
        setLista(data);
        setSeccionId(data[0]?.id ?? "");
      })
      .catch((err: unknown) => {
        if (!vigente) return;
        setError(
          err instanceof Error
            ? err.message
            : "No pudimos cargar las secciones disponibles.",
        );
      })
      .finally(() => {
        if (vigente) setCargandoSecciones(false);
      });
    return () => {
      vigente = false;
    };
  }, [secciones]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (nombre.trim().length < 2) {
      setError("Escribe tu nombre completo.");
      return;
    }
    if (!email.includes("@")) {
      setError("Ingresa un correo UTP válido, ej: usuario@utp.edu.");
      return;
    }
    if (password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (!sexo) {
      setError("Selecciona tu sexo.");
      return;
    }
    if (!fechaNacimiento) {
      setError("Ingresa tu fecha de nacimiento.");
      return;
    }
    if (fechaNacimiento > fechaMaximaNacimiento()) {
      setError("Debes tener al menos 17 años para crear una cuenta.");
      return;
    }
    if (!seccionId) {
      setError("Elige la sección en la que estás matriculado.");
      return;
    }

    setEnviando(true);
    try {
      await register({
        nombre: nombre.trim(),
        email: email.trim().toLowerCase(),
        password,
        seccionId,
        sexo,
        fechaNacimiento,
      });
      navigate("/inicio", { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No pudimos crear tu cuenta.",
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="login">
      <section className="login__form-col" aria-labelledby="registro-title">
        <div className="login__brand">
          <span className="login__dot" aria-hidden="true" />
          <span className="algo-mono">UTP · Principios de Algoritmos</span>
        </div>
        <h1 id="registro-title">Crea tu cuenta y entra a tu sección</h1>
        <p className="login__sub">
          Regístrate como alumno, elige la sección en la que estás matriculado y
          empieza por la semana 1. Tu docente califica; la plataforma registra.
        </p>

        <Card className="login__card">
          <form onSubmit={onSubmit} noValidate>
            <div className="login__grid">
              <Field label="Nombre completo">
                <input
                  className="algo-input"
                  type="text"
                  autoComplete="name"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Nombre y apellidos"
                />
              </Field>
              <Field label="Correo institucional">
                <input
                  className="algo-input"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="usuario@utp.edu"
                />
              </Field>
              <Field label="Contraseña" hint="Mínimo 8 caracteres.">
                <input
                  className="algo-input"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </Field>
              <Field label="Sexo" hint="No se muestra a otros alumnos.">
                <select
                  className="algo-input"
                  value={sexo}
                  onChange={(e) => setSexo(e.target.value as Sexo | "")}
                >
                  <option value="">Selecciona una opción</option>
                  {SEXOS.map((opcion) => (
                    <option key={opcion.valor} value={opcion.valor}>
                      {opcion.etiqueta}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="Fecha de nacimiento"
                hint="Debes tener al menos 17 años."
              >
                <input
                  className="algo-input"
                  type="date"
                  autoComplete="bday"
                  max={fechaMaximaNacimiento()}
                  value={fechaNacimiento}
                  onChange={(e) => setFechaNacimiento(e.target.value)}
                />
              </Field>
              <Field label="Sección" hint="La sección donde el docente te matriculó.">
                <select
                  className="algo-input"
                  value={seccionId}
                  onChange={(e) => setSeccionId(e.target.value)}
                  disabled={cargandoSecciones || lista.length === 0}
                >
                  {lista.length === 0 && (
                    <option value="">
                      {cargandoSecciones
                        ? "Cargando secciones…"
                        : "No hay secciones abiertas"}
                    </option>
                  )}
                  {lista.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.codigo} · {s.horario} · {s.docente}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            {error && (
              <p className="login__error" role="alert">
                {error}
              </p>
            )}

            <Button
              type="submit"
              disabled={enviando || cargandoSecciones}
              style={{ width: "100%", marginTop: "1rem" }}
            >
              <span className="link-icon" style={{ justifyContent: "center" }}>
                {enviando ? "Creando cuenta…" : "Crear cuenta"}
                {!enviando && <ArrowRight size={16} aria-hidden="true" />}
              </span>
            </Button>
          </form>
        </Card>

        <p className="login__foot algo-mono">
          ¿Ya tienes cuenta?{" "}
          <Link to="/login">Inicia sesión</Link>
        </p>
      </section>

      <aside className="login__context" aria-label="Cómo funciona la matrícula">
        <div className="login__context-inner">
          <h2>La universidad crea la sección. Tú entras a la tuya.</h2>
          <ul className="login__modes">
            <li>
              <strong>Una sección, un docente</strong>
              <span>Cada sección tiene un docente asignado por la universidad.</span>
            </li>
            <li>
              <strong>Alumnos matriculados</strong>
              <span>
                Solo ves el contenido de las secciones donde estás matriculado.
              </span>
            </li>
            <li>
              <strong>Aislamiento real</strong>
              <span>
                Tu docente ve únicamente a los alumnos de sus propias secciones.
              </span>
            </li>
          </ul>
          <div className="login__console algo-mono" aria-hidden="true">
            <p>$ Algoritmo Bienvenida</p>
            <p>$&nbsp;&nbsp;Escribir "Sección A1"</p>
            <p>$ FinAlgoritmo</p>
          </div>
        </div>
      </aside>
    </div>
  );
}
