import {
  MockAssignmentAdapter,
  MockAuthAdapter,
  MockContentAdapter,
  MockRunnerAdapter,
  MockSeccionAdapter,
  MockTutorAdapter,
} from "@algo/adapters-mock";
import {
  HttpAuthAdapter,
  HttpContentAdapter,
  HttpRunnerAdapter,
  HttpSeccionAdapter,
} from "@algo/adapters-http";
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

  // Autenticación, secciones, contenido y runner ya hablan con la API real.
  // El tutor y las actividades siguen en mocks hasta tener sus endpoints.
  return {
    ...mockServices(),
    auth: new HttpAuthAdapter(config),
    secciones: new HttpSeccionAdapter(config),
    content: new HttpContentAdapter(config),
    runner: new HttpRunnerAdapter(config),
  };
}
