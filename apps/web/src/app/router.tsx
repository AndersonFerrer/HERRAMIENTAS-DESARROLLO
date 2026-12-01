import { createBrowserRouter, Navigate } from "react-router-dom";
import { RequiereAlumno, RequiereDocente, RequiereSesion, Shell } from "./shell";
import LoginPage from "../features/auth/LoginPage";
import RegisterPage from "../features/auth/RegisterPage";
import HomePage from "../features/home/HomePage";
import StudyIndexPage from "../features/study/StudyIndexPage";
import ClassReaderPage from "../features/study/ClassReaderPage";
import PracticeListPage from "../features/practice/PracticeListPage";
import PracticeEditorPage from "../features/practice/PracticeEditorPage";
import EvaluationListPage from "../features/evaluation/EvaluationListPage";
import ExamRoomPage from "../features/evaluation/ExamRoomPage";
import DeliveriesPage from "../features/submissions/DeliveriesPage";
import TeacherDashboard from "../features/teacher/TeacherDashboard";
import SectionsPage from "../features/teacher/SectionsPage";
import MaterialPage from "../features/teacher/MaterialPage";
import GradebookPage from "../features/teacher/GradebookPage";
import ActivitiesPage from "../features/teacher/ActivitiesPage";
import ReviewsPage from "../features/teacher/ReviewsPage";
import ReviewPage from "../features/teacher/ReviewPage";

export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  { path: "/registro", element: <RegisterPage /> },
  {
    element: <RequiereSesion />,
    children: [
      {
        element: <Shell />,
        children: [
          { path: "/inicio", element: <HomePage /> },
          {
            element: <RequiereAlumno />,
            children: [
              { path: "/estudio", element: <StudyIndexPage /> },
              { path: "/estudio/clase/:classId", element: <ClassReaderPage /> },
              { path: "/practica", element: <PracticeListPage /> },
              { path: "/practica/:assignmentId", element: <PracticeEditorPage /> },
              { path: "/evaluacion", element: <EvaluationListPage /> },
              { path: "/evaluacion/:assignmentId", element: <ExamRoomPage /> },
              { path: "/entregas", element: <DeliveriesPage /> },
            ],
          },
          {
            path: "/docente",
            element: <RequiereDocente />,
            children: [
              { index: true, element: <TeacherDashboard /> },
              { path: "secciones", element: <SectionsPage /> },
              { path: "secciones/:seccionId/material", element: <MaterialPage /> },
              { path: "secciones/:seccionId/notas", element: <GradebookPage /> },
              { path: "actividades", element: <ActivitiesPage /> },
              { path: "revisiones", element: <ReviewsPage /> },
              { path: "revision/:assignmentId", element: <ReviewPage /> },
            ],
          },
        ],
      },
    ],
  },
  { path: "*", element: <Navigate to="/login" replace /> },
]);
