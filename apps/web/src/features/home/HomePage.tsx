import { Link } from "react-router-dom";
import { Card } from "@algo/ui";
import { useAuth } from "../../app/auth";
import "./HomePage.css";

const MODOS = [
  {
    to: "/estudio",
    nombre: "Estudio",
    desc: "18 semanas por clase y sección + tutor con citas a fuentes.",
  },
  {
    to: "/practica",
    nombre: "Práctica",
    desc: "Ejercicios libres y editor PSeInt con retroalimentación.",
  },
  {
    to: "/evaluacion",
    nombre: "Evaluación",
    desc: "Sin tutor. Entrega registrada y nota manual del docente.",
  },
];

export default function HomePage() {
  const { user } = useAuth();
  return (
    <div className="home">
      <p className="algo-mono home__kicker">
        {user?.rol === "docente" ? "Panel docente" : "Panel alumno"} ·{" "}
        {user?.seccionIds.join(" · ")}
      </p>
      <h1>Hola, {user?.nombre?.split(" ")[0]}. Esta es tu semana 03.</h1>
      <p className="home__sub">
        Continúa donde quedaste. El material y las actividades están filtrados
        por tu sección.
      </p>
      <div className="home__grid">
        {MODOS.map((m, i) => (
          <Card key={m.to} className="home__card" >
            <span className="algo-mono home__idx" style={{ ["--index" as string]: i }}>
              0{i + 1}
            </span>
            <h2>{m.nombre}</h2>
            <p>{m.desc}</p>
            <Link to={m.to}>Entrar →</Link>
          </Card>
        ))}
      </div>
    </div>
  );
}
