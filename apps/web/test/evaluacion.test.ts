import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { ActividadEvaluable, EstadoActividad } from "../src/lib/evaluacion.ts";
import { estadoActividad, puedeEntregar } from "../src/lib/evaluacion.ts";

const HORA = 60 * 60 * 1000;
const AHORA = new Date(2026, 11, 1, 12, 0, 0).getTime();

/** Actividad con la ventana abierta alrededor de `AHORA`, salvo los cambios. */
function actividad(cambios: Partial<ActividadEvaluable> = {}): ActividadEvaluable {
  return {
    estado: "publicada",
    ventanaInicio: new Date(AHORA - 24 * HORA).toISOString(),
    ventanaFin: new Date(AHORA + 24 * HORA).toISOString(),
    ...cambios,
  };
}

describe("estadoActividad", () => {
  test("ventana en curso y sin entrega: abierta", () => {
    const estado = estadoActividad(actividad(), { ahora: AHORA });
    assert.equal(estado, "abierta");
    assert.equal(puedeEntregar(estado), true);
  });

  test("el instante exacto del cierre todavía se puede entregar", () => {
    const estado = estadoActividad(
      actividad({
        ventanaInicio: new Date(AHORA - HORA).toISOString(),
        ventanaFin: new Date(AHORA).toISOString(),
      }),
      { ahora: AHORA },
    );
    assert.equal(estado, "abierta");
  });

  test("antes de que abra la ventana: proxima", () => {
    const estado = estadoActividad(
      actividad({
        ventanaInicio: new Date(AHORA + HORA).toISOString(),
        ventanaFin: new Date(AHORA + 2 * HORA).toISOString(),
      }),
      { ahora: AHORA },
    );
    assert.equal(estado, "proxima");
    assert.equal(puedeEntregar(estado), false);
  });

  test("en borrador no se entrega aunque la ventana esté corriendo: proxima", () => {
    const estado = estadoActividad(actividad({ estado: "borrador" }), { ahora: AHORA });
    assert.equal(estado, "proxima");
    assert.equal(puedeEntregar(estado), false);
  });

  test("un milisegundo después del cierre: vencida", () => {
    const estado = estadoActividad(
      actividad({
        ventanaFin: new Date(AHORA - 1).toISOString(),
      }),
      { ahora: AHORA },
    );
    assert.equal(estado, "vencida");
    assert.equal(puedeEntregar(estado), false);
  });

  test("cerrada por el docente antes del vencimiento: cerrada", () => {
    const estado = estadoActividad(actividad({ estado: "cerrada" }), { ahora: AHORA });
    assert.equal(estado, "cerrada");
    assert.equal(puedeEntregar(estado), false);
  });

  test("entregada con la ventana abierta se puede volver a entregar: abierta", () => {
    const estado = estadoActividad(actividad(), { entregada: true, ahora: AHORA });
    assert.equal(estado, "abierta");
    assert.equal(puedeEntregar(estado), true);
  });

  test("entregada con la ventana ya cerrada: entregada, no vencida", () => {
    const estado = estadoActividad(
      actividad({
        ventanaFin: new Date(AHORA - HORA).toISOString(),
      }),
      { entregada: true, ahora: AHORA },
    );
    assert.equal(estado, "entregada");
    assert.equal(puedeEntregar(estado), false);
  });

  test("entregada y cerrada por el docente: entregada, no cerrada", () => {
    const estado = estadoActividad(actividad({ estado: "cerrada" }), {
      entregada: true,
      ahora: AHORA,
    });
    assert.equal(estado, "entregada");
    assert.equal(puedeEntregar(estado), false);
  });

  test("sin reloj inyectado usa el del navegador", () => {
    assert.equal(
      estadoActividad(actividad({ ventanaInicio: "2000-01-01T00:00:00", ventanaFin: "2000-01-02T00:00:00" })),
      "vencida",
    );
  });
});

describe("puedeEntregar", () => {
  test("sólo la actividad abierta habilita entregar", () => {
    const estados: EstadoActividad[] = ["abierta", "proxima", "cerrada", "vencida", "entregada"];
    assert.deepEqual(estados.filter(puedeEntregar), ["abierta"]);
  });

  test("cerrada por el docente y con la ventana vencida, sin entrega: vencida (perdió la chance)", () => {
    const estado = estadoActividad(
      { estado: "cerrada", ventanaInicio: "2026-11-01T00:00:00Z", ventanaFin: "2026-11-10T00:00:00Z" },
      { entregada: false, ahora: Date.parse("2026-11-20T00:00:00Z") },
    );
    assert.equal(estado, "vencida");
    assert.equal(puedeEntregar(estado), false);
  });
});
