import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { SeccionResumen } from "@algo/ports";
import { Button, Field } from "@algo/ui";
import { useServices } from "./service-context";
import { resolveSectionId } from "./section-selection";

interface TeacherSectionState {
  sections: SeccionResumen[];
  sectionId: string;
  section: SeccionResumen | null;
  loading: boolean;
  error: string | null;
  selectSection: (id: string) => void;
  reloadSections: () => Promise<void>;
}

const Context = createContext<TeacherSectionState | null>(null);

export function TeacherSectionProvider({ children }: { children: ReactNode }) {
  const { secciones } = useServices();
  const [sections, setSections] = useState<SeccionResumen[]>([]);
  const [sectionId, setSectionId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);

  const reloadSections = useCallback(async () => {
    const current = ++request.current;
    setLoading(true);
    setError(null);
    try {
      const owned = await secciones.listarMias();
      if (current !== request.current) return;
      setSections(owned);
      setSectionId((previous) => resolveSectionId(previous, owned));
    } catch (cause) {
      if (current !== request.current) return;
      setSections([]);
      setSectionId("");
      setError(cause instanceof Error ? cause.message : "No se pudieron cargar tus secciones.");
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [secciones]);

  useEffect(() => {
    void reloadSections();
    return () => { request.current += 1; };
  }, [reloadSections]);

  return (
    <Context.Provider value={{
      sections,
      sectionId,
      section: sections.find((item) => item.id === sectionId) ?? null,
      loading,
      error,
      selectSection: (id) => setSectionId(resolveSectionId(id, sections)),
      reloadSections,
    }}>
      {children}
    </Context.Provider>
  );
}

export function useTeacherSection(): TeacherSectionState {
  const state = useContext(Context);
  if (!state) throw new Error("Teacher section context is unavailable.");
  return state;
}

export function TeacherSectionSelector() {
  const { sections, sectionId, loading, error, selectSection, reloadSections } = useTeacherSection();
  return (
    <div className="shell__section">
      <Field label="Sección activa">
        <select className="algo-select" value={sectionId} disabled={loading || sections.length === 0}
          onChange={(event) => selectSection(event.target.value)}>
          {loading ? <option value="">Cargando secciones…</option> : sections.length === 0
            ? <option value="">Sin secciones asignadas</option>
            : sections.map((section) => <option key={section.id} value={section.id}>{section.codigo}</option>)}
        </select>
      </Field>
      {error && <><p role="alert">{error}</p><Button variant="ghost" onClick={() => void reloadSections()}>Reintentar</Button></>}
    </div>
  );
}

export function TeacherSectionContent({ children }: { children: ReactNode }) {
  const { sectionId, section, loading, error } = useTeacherSection();
  if (loading) return <p role="status">Cargando tus secciones…</p>;
  if (error) return <p role="alert">Selecciona Reintentar para volver a cargar las secciones.</p>;
  if (!section) return <p>No tienes secciones asignadas. Solicita la asignación de un grupo para continuar.</p>;
  // Changing context remounts route state, forms and pending request cleanups together.
  return <div key={sectionId}>{children}</div>;
}
