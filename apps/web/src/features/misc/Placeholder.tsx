import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Card } from "@algo/ui";

export default function Placeholder({
  titulo,
  detalle,
}: {
  titulo: string;
  detalle: string;
}) {
  return (
    <Card>
      <p className="algo-mono" style={{ color: "var(--slate)", margin: 0 }}>
        Próxima en el roadmap
      </p>
      <h1 style={{ margin: "0.3rem 0" }}>{titulo}</h1>
      <p style={{ color: "var(--steel)", lineHeight: 1.65 }}>{detalle}</p>
      <Link to="/inicio" className="link-icon">
        Volver al inicio <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </Card>
  );
}
