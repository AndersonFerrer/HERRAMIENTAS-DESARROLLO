import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import type { RegistroInput, User } from "@algo/ports";
import type { Services } from "./services";

interface AuthState {
  user: User | null;
  listo: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (input: RegistroInput) => Promise<User>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({
  services,
  children,
}: {
  services: Services;
  children: ReactNode;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    services.auth
      .me()
      .then((u) => setUser(u))
      .catch(() => setUser(null))
      .finally(() => setListo(true));
  }, [services]);

  const login = useCallback(
    async (email: string, password: string) => {
      const session = await services.auth.login(email, password);
      setUser(session.user);
      return session.user;
    },
    [services],
  );

  const register = useCallback(
    async (input: RegistroInput) => {
      const session = await services.auth.register(input);
      setUser(session.user);
      return session.user;
    },
    [services],
  );

  const logout = useCallback(async () => {
    await services.auth.logout();
    setUser(null);
  }, [services]);

  const value = useMemo(
    () => ({ user, listo, login, register, logout }),
    [user, listo, login, register, logout],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth fuera de AuthProvider");
  return v;
}
