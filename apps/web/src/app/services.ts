import {
  MockAssignmentAdapter,
  MockAuthAdapter,
  MockContentAdapter,
  MockRunnerAdapter,
  MockTutorAdapter,
} from "@algo/adapters-mock";
import type {
  AssignmentPort,
  AuthPort,
  ContentPort,
  PseudocodeRunnerPort,
  TutorRagPort,
} from "@algo/ports";

export interface Services {
  auth: AuthPort;
  content: ContentPort;
  tutor: TutorRagPort;
  runner: PseudocodeRunnerPort;
  assignments: AssignmentPort;
}

function mockServices(): Services {
  return {
    auth: new MockAuthAdapter(),
    content: new MockContentAdapter(),
    tutor: new MockTutorAdapter(),
    runner: new MockRunnerAdapter(),
    assignments: new MockAssignmentAdapter(),
  };
}

export function createServices(): Services {
  const backend = (import.meta.env.VITE_BACKEND_URL as string | undefined) ?? "";
  if (backend) {
    return mockServices();
  }
  return mockServices();
}
