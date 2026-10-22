import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import type { Services } from "./services";

const Ctx = createContext<Services | null>(null);

export function ServicesProvider({
  services,
  children,
}: {
  services: Services;
  children: ReactNode;
}) {
  return <Ctx.Provider value={services}>{children}</Ctx.Provider>;
}

export function useServices(): Services {
  const v = useContext(Ctx);
  if (!v) throw new Error("useServices fuera de ServicesProvider");
  return v;
}
