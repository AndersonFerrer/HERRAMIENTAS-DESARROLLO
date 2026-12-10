import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { detalleDeCita } from "../src/lib/citas.ts";
import type { TutorCitation } from "@algo/ports";

describe("detalle de una cita del tutor", () => {
  test("una clase muestra semana y bloque", () => {
    const cita: TutorCitation = {
      tipo: "clase",
      week: 4,
      classId: "7",
      seccion: "Variables",
      etiqueta: "S4-C1",
      href: "/estudio/clase/7",
    };
    assert.equal(detalleDeCita(cita), "Semana 4 · Variables");
  });

  test("una entrega muestra el título de la actividad", () => {
    const cita: TutorCitation = {
      tipo: "entrega",
      etiqueta: "Nota 16",
      detalle: "Práctica 2: condicionales",
      href: "/entregas",
    };
    assert.equal(detalleDeCita(cita), "Práctica 2: condicionales");
  });

  test("una actividad muestra su título aunque sea larga", () => {
    const detalle = "Examen parcial: secuencias y condicionales";
    const cita: TutorCitation = {
      tipo: "actividad",
      etiqueta: "Examen",
      detalle,
      href: "/evaluacion/1009",
    };
    assert.equal(detalleDeCita(cita), detalle);
  });
});
