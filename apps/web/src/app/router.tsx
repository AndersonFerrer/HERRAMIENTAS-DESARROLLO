import { createBrowserRouter, Navigate } from "react-router-dom";
import { RequiereSesion, Shell } from "./shell";
import LoginPage from "../features/auth/LoginPage";
import HomePage from "../features/home/HomePage";
import Placeholder from "../features/misc/Placeholder";

export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  {
    element: <RequiereSesion />,
    children: [
      {
        element: <Shell />,
        children: [
          { path: "/inicio", element: <HomePage /> },
          {
            path: "/estudio",
            element: (
              <Placeholder
                titulo="Estudio"
                detalle="Siguiente pantalla: índice de 18 semanas + lector + tutor RAG con citas."
              />
            ),
          },
          {
            path: "/practica",
            element: (
              <Placeholder
                titulo="Práctica"
                detalle="Siguiente pantalla: ejercicios + editor PSeInt con tutor formativo."
              />
            ),
          },
          {
            path: "/evaluacion",
            element: (
              <Placeholder
                titulo="Evaluación"
                detalle="Siguiente pantalla: tareas/exámenes + sala sin tutor con entrega registrada."
              />
            ),
          },
          {
            path: "/entregas",
            element: (
              <Placeholder
                titulo="Entregas"
                detalle="Historial del alumno con notas manuales del docente."
              />
            ),
          },
          {
            path: "/docente",
            element: (
              <Placeholder
                titulo="Panel docente"
                detalle="Secciones, crear actividad, revisar entregas, nota manual e incidencias."
              />
            ),
          },
        ],
      },
    ],
  },
  { path: "*", element: <Navigate to="/login" replace /> },
]);
