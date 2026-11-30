import {
  MockAssignmentAdapter,
  MockAuthAdapter,
  MockContentAdapter,
  MockEntregaAdapter,
  MockRunnerAdapter,
  MockSeccionAdapter,
  MockTutorAdapter,
} from "@algo/adapters-mock";
import {
  HttpAssignmentAdapter,
  HttpAuthAdapter,
  HttpContentAdapter,
  HttpEntregaAdapter,
  HttpRunnerAdapter,
  HttpSeccionAdapter,
} from "@algo/adapters-http";
import type {
  AssignmentPort,
  AuthPort,
  ContentPort,
  EntregaPort,
  PseudocodeRunnerPort,
  SeccionPort,
  TutorRagPort,
} from "@algo/ports";

export interface Services {
  backend: "http" | "mock";
  auth: AuthPort;
  secciones: SeccionPort;
  content: ContentPort;
  tutor: TutorRagPort;
  runner: PseudocodeRunnerPort;
  assignments: AssignmentPort;
  entregas: EntregaPort;
}

function mockServices(): Services {
  return {
    backend: "mock",
    auth: new MockAuthAdapter(),
    secciones: new MockSeccionAdapter(),
    content: new MockContentAdapter(),
    tutor: new MockTutorAdapter(),
    runner: new MockRunnerAdapter(),
    assignments: new MockAssignmentAdapter(),
    entregas: new MockEntregaAdapter(),
  };
}

export function createServices(): Services {
  const backend = (import.meta.env.VITE_BACKEND_URL as string | undefined)?.trim();

  if (!backend) return mockServices();

  const config = { baseUrl: backend.replace(/\/+$/, "") };

  // Autenticación, secciones, contenido, runner, actividades y entregas ya
  // hablan con la API real. El tutor sigue en mock.
  return {
    ...mockServices(),
    backend: "http",
    assignments: new HttpAssignmentAdapter(config),
    auth: new HttpAuthAdapter(config),
    secciones: new HttpSeccionAdapter(config),
    content: new HttpContentAdapter(config),
    runner: new HttpRunnerAdapter(config),
    entregas: new HttpEntregaAdapter(config),
  };
}
