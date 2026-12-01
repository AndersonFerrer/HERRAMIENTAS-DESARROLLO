import assert from "node:assert/strict";
import { after, beforeEach, describe, it } from "node:test";
import { HttpAuthAdapter, HttpContentAdapter, HttpEntregaAdapter, HttpRunnerAdapter, HttpSeccionAdapter, HttpAssignmentAdapter, HttpTutorAdapter } from "../../../packages/adapters-http/src/index.ts";

const originalFetch = globalThis.fetch;
const calls: Array<{ url: string; options: RequestInit }> = [];
let responseStatus = 200;
let payload: unknown = [];
const config = { baseUrl: "http://adapter.test", getToken: () => "test-token" };
beforeEach(() => {
  calls.length = 0;
  responseStatus = 200;
  payload = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    return responseStatus === 204 ? new Response(null, { status: 204 }) : Response.json(payload, { status: responseStatus });
  };
});
after(() => { globalThis.fetch = originalFetch; });

describe("HTTP section and activity adapters", () => {
  it("uses authenticated section endpoints and sends only the requested patch", async () => {
    const adapter = new HttpSeccionAdapter(config);
    await adapter.listarMias();
    await adapter.listarAlumnos("2");
    await adapter.actualizar("2", { horario: "Lunes 10:00" });
    assert.deepEqual(calls.map(c => [c.url, c.options.method]), [
      ["http://adapter.test/secciones/mias", "GET"],
      ["http://adapter.test/secciones/2/alumnos", "GET"],
      ["http://adapter.test/secciones/2", "PUT"],
    ]);
    assert.equal(calls[2].options.body, JSON.stringify({ horario: "Lunes 10:00" }));
    assert.equal(calls[0].options.credentials, "include");
    assert.equal((calls[0].options.headers as Record<string, string>).Authorization, "Bearer test-token");
  });

  it("filters activities by section without trusting supplied user IDs", async () => {
    const adapter = new HttpAssignmentAdapter(config);
    await adapter.listForDocente("not-authority", "2");
    await adapter.listForAlumno("not-authority");
    assert.equal(calls[0].url, "http://adapter.test/actividades?seccionId=2");
    assert.equal(calls[1].url, "http://adapter.test/actividades");
  });

  it("supports activity mutations, explicit duplication and empty deletion response", async () => {
    const adapter = new HttpAssignmentAdapter(config);
    const input = { tipo: "tarea", estado: "borrador", titulo: "Test", seccionId: "1", instrucciones: "Consigna de prueba", ventanaInicio: "2026-11-20T10:00:00Z", ventanaFin: "2026-11-21T10:00:00Z", rubrica: [] } as const;
    await adapter.create({ ...input, rubrica: [] });
    await adapter.actualizar("3", { estado: "publicada" });
    await adapter.duplicar("3", "2");
    responseStatus = 204;
    assert.equal(await adapter.eliminar("3"), undefined);
    assert.deepEqual(calls.map(c => c.options.method), ["POST", "PUT", "POST", "DELETE"]);
    assert.equal(calls[2].url, "http://adapter.test/actividades/3/duplicar");
    assert.equal(calls[2].options.body, JSON.stringify({ seccionDestinoId: "2" }));
    assert.equal(calls[3].url, "http://adapter.test/actividades/3");
  });

  it("preserves null-on-404 reads and propagates server conflict messages", async () => {
    const adapter = new HttpAssignmentAdapter(config);
    responseStatus = 404;
    assert.equal(await adapter.get("unknown"), null);
    responseStatus = 409;
    payload = { error: { codigo: "conflicto", mensaje: "La actividad tiene entregas." } };
    await assert.rejects(adapter.eliminar("1"), /La actividad tiene entregas/);
  });

  it("adds optional class section context without changing existing class reads", async () => {
    const adapter = new HttpContentAdapter(config);
    await adapter.getClass("5");
    await adapter.getClass("5", "2");
    assert.equal(calls[0].url, "http://adapter.test/clases/5");
    assert.equal(calls[1].url, "http://adapter.test/clases/5?seccionId=2");
  });

  it("creates and deletes class material with the active section and propagates server rejections", async () => {
    const adapter = new HttpContentAdapter(config);
    const input = { titulo: "Contadores", resumen: "Repaso breve", cuerpo: "Contenido del bloque" };
    await adapter.crearMaterial("5", "2", input);
    responseStatus = 204;
    assert.equal(await adapter.eliminarMaterial("5", "9"), undefined);
    assert.deepEqual(calls.map(c => [c.url, c.options.method]), [
      ["http://adapter.test/clases/5/materiales?seccionId=2", "POST"],
      ["http://adapter.test/clases/5/materiales/9", "DELETE"],
    ]);
    assert.equal(calls[0].options.body, JSON.stringify(input));
    responseStatus = 409;
    payload = { error: { codigo: "conflicto", mensaje: "Esa sección no es tuya." } };
    await assert.rejects(
      adapter.crearMaterial("5", "2", { titulo: "Contadores", cuerpo: "Contenido del bloque" }),
      /Esa sección no es tuya/,
    );
  });

  it("submits code with visibility incidents and reads deliveries under session scope", async () => {
    const adapter = new HttpEntregaAdapter(config);
    await adapter.registrarEntrega({
      assignmentId: "3",
      codigo: "Algoritmo A\nFinAlgoritmo",
      incidencias: [{ tipo: "tab-hide", en: "2026-11-20T10:00:00Z" }],
    });
    await adapter.listarEntregas();
    await adapter.listarEntregasPorSeccion("2");
    assert.deepEqual(calls.map((c) => [c.url, c.options.method]), [
      ["http://adapter.test/entregas", "POST"],
      ["http://adapter.test/entregas/mias", "GET"],
      ["http://adapter.test/entregas?seccionId=2", "GET"],
    ]);
    assert.deepEqual(JSON.parse(calls[0].options.body as string), {
      assignmentId: "3",
      codigo: "Algoritmo A\nFinAlgoritmo",
      incidencias: [{ tipo: "tab-hide", en: "2026-11-20T10:00:00Z" }],
    });
    assert.equal((calls[1].options.headers as Record<string, string>).Authorization, "Bearer test-token");
  });

  it("grades with a direct note or a full rubric and keeps null-on-404 detail reads", async () => {
    const adapter = new HttpEntregaAdapter(config);
    await adapter.calificarEntrega("12", { notaManual: 15.5, feedback: "Bien resuelto" });
    await adapter.calificarEntrega("13", { detalleRubrica: [{ criterioId: "4", puntaje: 6 }] });
    assert.deepEqual(calls.map((c) => [c.url, c.options.method]), [
      ["http://adapter.test/entregas/12/calificacion", "PUT"],
      ["http://adapter.test/entregas/13/calificacion", "PUT"],
    ]);
    assert.deepEqual(JSON.parse(calls[0].options.body as string), { notaManual: 15.5, feedback: "Bien resuelto" });
    assert.deepEqual(JSON.parse(calls[1].options.body as string), {
      detalleRubrica: [{ criterioId: "4", puntaje: 6 }],
    });

    responseStatus = 404;
    assert.equal(await adapter.obtenerEntrega("unknown"), null);
    responseStatus = 409;
    payload = { error: { codigo: "conflicto", mensaje: "La entrega ya fue calificada." } };
    await assert.rejects(
      adapter.registrarEntrega({ assignmentId: "3", codigo: "Algoritmo A\nFinAlgoritmo" }),
      /ya fue calificada/,
    );
  });

  it("asks the real tutor with the section and class it was given", async () => {
    const adapter = new HttpTutorAdapter(config);
    await adapter.ask("¿cómo valido la entrada?", { seccionId: "2", classId: "5" }, "practica");
    await adapter.ask("¿qué es un contador?", { seccionId: "" }, "estudio");
    assert.deepEqual(calls.map((c) => [c.url, c.options.method]), [
      ["http://adapter.test/tutor/ask", "POST"],
      ["http://adapter.test/tutor/ask", "POST"],
    ]);
    assert.deepEqual(JSON.parse(calls[0].options.body as string), {
      pregunta: "¿cómo valido la entrada?",
      seccionId: "2",
      classId: "5",
      modo: "practica",
    });
    assert.deepEqual(JSON.parse(calls[1].options.body as string), {
      pregunta: "¿qué es un contador?",
      modo: "estudio",
    });
  });

  it("preserves existing auth, public section, content and runner requests", async () => {
    await new HttpAuthAdapter(config).login("alumno@utp.edu", "utp1234");
    await new HttpSeccionAdapter(config).listarSecciones();
    await new HttpContentAdapter(config).listWeeks("1");
    await new HttpContentAdapter(config).updateClassSection("1", "4", { resumen: "Repaso" });
    await new HttpRunnerAdapter(config).run("Algoritmo A\nFinAlgoritmo", []);
    assert.deepEqual(calls.map(c => [c.url, c.options.method]), [
      ["http://adapter.test/auth/login", "POST"], ["http://adapter.test/secciones", "GET"],
      ["http://adapter.test/semanas?seccionId=1", "GET"], ["http://adapter.test/clases/1/materiales/4", "PUT"],
      ["http://adapter.test/runner/run", "POST"],
    ]);
    assert.deepEqual(JSON.parse(calls[4].options.body as string), { codigo: "Algoritmo A\nFinAlgoritmo", entradas: [] });
  });
});
