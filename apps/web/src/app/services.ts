import {
  MockAssignmentAdapter,
  MockAuthAdapter,
  MockContentAdapter,
  MockRunnerAdapter,
  MockSeccionAdapter,
  MockTutorAdapter,
} from "@algo/adapters-mock";
import { HttpAuthAdapter, HttpSeccionAdapter } from "@algo/adapters-http";
import type {
  AssignmentPort,
  AuthPort,
  ContentPort,
  PseudocodeRunnerPort,
  SeccionPort,
  TutorRagPort,
} from "@algo/ports";

export interface Services {
  auth: AuthPort;
  secciones: SeccionPort;
  content: ContentPort;
  tutor: TutorRagPort;
  runner: PseudocodeRunnerPort;
  assignments: AssignmentPort;
}

function mockServices(): Services {
  return {
    auth: new MockAuthAdapter(),
    secciones: new MockSeccionAdapter(),
    content: new MockContentAdapter(),
    tutor: new MockTutorAdapter(),
    runner: new MockRunnerAdapter(),
    assignments: new MockAssignmentAdapter(),
  };
}

export function createServices(): Services {
  const backend = (import.meta.env.VITE_BACKEND_URL as string | undefined)?.trim();

  if (!backend) return mockServices();

  const config = { baseUrl: backend.replace(/\/+$/, "") };

  // Autenticación y secciones ya hablan con la API real. El resto sigue en
  // mocks hasta que existan sus endpoints (contenido, tutor, runner, actividades).
  return {
    ...mockServices(),
    auth: new HttpAuthAdapter(config),
    secciones: new HttpSeccionAdapter(config),
  };
}
