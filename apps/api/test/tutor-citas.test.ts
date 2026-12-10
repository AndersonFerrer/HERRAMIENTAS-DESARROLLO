import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  citasDeExpediente,
  citasDeRespuesta,
  detectarIntencion,
  type CitaRespuesta,
} from "../src/tutor/citas.js";
import type { Expediente } from "../src/tutor/expediente.js";
import type { CitaTutor } from "../src/tutor/retrieval.js";

const CLASE: CitaTutor = {
  tipo: "clase",
  week: 4,
  classId: "7",
  seccion: "Variables",
  etiqueta: "S4-C1",
  href: "/estudio/clase/7",
};

const EXPEDIENTE: Expediente = {
  pendientes: [
    {
      actividadId: "1002",
      titulo: "Práctica 2: condicionales",
      tipo: "practica",
      ventanaFin: "2026-12-20T00:00:00.000Z",
      vencida: false,
    },
    {
      actividadId: "1009",
      titulo: "Examen parcial: secuencias",
      tipo: "examen",
      ventanaFin: "2026-12-15T00:00:00.000Z",
      vencida: false,
    },
    {
      actividadId: "1006",
      titulo: "Tarea futura: arreglos",
      tipo: "tarea",
      ventanaFin: "2026-12-18T00:00:00.000Z",
      vencida: false,
    },
    {
      actividadId: "1007",
      titulo: "Cuarta pendiente que no debe citarse",
      tipo: "tarea",
      ventanaFin: "2026-12-19T00:00:00.000Z",
      vencida: false,
    },
  ],
  notas: [
    {
      actividadId: "1003",
      titulo: "Práctica 3: bucles",
      tipo: "practica",
      entregadoEn: "2026-12-01T00:00:00.000Z",
      notaFinal: 16,
      revisada: true,
    },
    {
      actividadId: "1010",
      titulo: "Examen final: condicionales",
      tipo: "examen",
      entregadoEn: "2026-11-20T00:00:00.000Z",
      notaFinal: 18,
      revisada: true,
    },
    {
      actividadId: "1008",
      titulo: "Tarea entregada: subalgoritmos",
      tipo: "tarea",
      entregadoEn: "2026-12-02T00:00:00.000Z",
      notaFinal: null,
      revisada: true,
    },
    {
      actividadId: "1002",
      titulo: "Cuarta nota que no debe citarse",
      tipo: "practica",
      entregadoEn: "2026-12-03T00:00:00.000Z",
      notaFinal: null,
      revisada: false,
    },
  ],
  practicas: [
    {
      actividadId: "1002",
      titulo: "Práctica libre: promedios",
      ventanaFin: "2026-12-20T00:00:00.000Z",
      estado: "sin_entrega",
    },
  ],
  resumen: { pendientes: 4, porCalificar: 2, calificadas: 2, practicas: 1 },
};

const tipos = (citas: CitaRespuesta[]) => citas.map((cita) => cita.tipo);

describe("intención de una pregunta del tutor", () => {
  it("reconoce las notas del alumno en primera persona", () => {
    assert.equal(detectarIntencion("¿cuáles son mis calificaciones?"), "notas");
    assert.equal(detectarIntencion("¿qué nota saqué en la práctica 3?"), "notas");
    assert.equal(detectarIntencion("dame mi retroalimentación"), "notas");
  });

  it("«promedio final del curso» es una duda del material, no del expediente", () => {
    assert.equal(detectarIntencion("promedio final del curso"), null);
  });

  it("reconoce pendientes y entregas", () => {
    assert.equal(detectarIntencion("¿qué me falta entregar?"), "pendientes");
    assert.equal(detectarIntencion("¿cuándo vence la práctica 2?"), "pendientes");
  });

  it("reconoce actividades, prácticas y exámenes", () => {
    assert.equal(detectarIntencion("muéstrame mis prácticas"), "actividades");
    assert.equal(detectarIntencion("¿qué exámenes tengo?"), "actividades");
  });

  it("una pregunta de contenido no toca el expediente", () => {
    assert.equal(detectarIntencion("¿cómo se declara una variable?"), null);
    assert.equal(detectarIntencion("¿qué es una condicional doble?"), null);
  });
});

describe("citas del expediente", () => {
  it("las notas enlazan a la lista de entregas", () => {
    const citas = citasDeExpediente(EXPEDIENTE, "notas");
    assert.deepEqual(tipos(citas), ["entrega", "entrega", "entrega"]);
    assert.equal(citas[0]?.etiqueta, "Nota 16");
    assert.equal(citas[1]?.etiqueta, "Nota 18");
    assert.equal(citas[2]?.etiqueta, "Por calificar");
    for (const cita of citas) assert.equal(cita.href, "/entregas");
  });

  it("los pendientes enlazan a la actividad concreta y respetan el tope de 3", () => {
    const citas = citasDeExpediente(EXPEDIENTE, "pendientes");
    assert.equal(citas.length, 3, "máximo 3 citas por respuesta");
    assert.deepEqual(
      citas.map((cita) => cita.href),
      ["/practica/1002", "/evaluacion/1009", "/evaluacion/1006"],
    );
    assert.deepEqual(
      citas.map((cita) => cita.etiqueta),
      ["Práctica", "Examen", "Tarea"],
    );
  });
});

describe("citas de la respuesta", () => {
  it("una pregunta sobre notas no cita clases", () => {
    const citas = citasDeRespuesta({
      pregunta: "¿cuáles son mis notas?",
      respuesta: "Tus notas: 16 en la práctica 3.",
      citasClase: [CLASE],
      sinCoincidencia: false,
      expediente: EXPEDIENTE,
    });
    assert.deepEqual(tipos(citas), ["entrega", "entrega", "entrega"]);
  });

  it("dentro de una clase sí se cita la clase aunque se pregunte por notas", () => {
    const citas = citasDeRespuesta({
      pregunta: "¿cuáles son mis notas?",
      respuesta: "Tus notas están en entregas.",
      citasClase: [CLASE],
      sinCoincidencia: false,
      expediente: EXPEDIENTE,
      classId: "7",
    });
    assert.equal(citas[0]?.tipo, "clase");
    assert.ok(citas.some((cita) => cita.tipo === "entrega"));
  });

  it("sin coincidencia de material no se citan clases de relleno", () => {
    const citas = citasDeRespuesta({
      pregunta: "xilofonozimbalo",
      respuesta: "No encontré material sobre eso.",
      citasClase: [CLASE],
      sinCoincidencia: true,
      expediente: EXPEDIENTE,
    });
    assert.deepEqual(citas, []);
  });

  it("una pregunta de contenido cita el material recuperado", () => {
    const citas = citasDeRespuesta({
      pregunta: "¿qué es una condicional doble?",
      respuesta: "La clase de la semana 4 lo explica.",
      citasClase: [CLASE],
      sinCoincidencia: false,
      expediente: EXPEDIENTE,
    });
    assert.deepEqual(citas, [CLASE]);
  });

  it("si el texto cita [S4-C1], la clase se enlaza aunque la pregunta sea de la práctica", () => {
    const citas = citasDeRespuesta({
      pregunta: "¿pueden ayudar a resolver esta práctica?",
      respuesta: "La clase de la semana 4 [S4-C1] te ayuda: repasa variables.",
      citasClase: [CLASE],
      sinCoincidencia: false,
      expediente: EXPEDIENTE,
    });
    assert.deepEqual(
      citas.map((cita) => cita.href),
      ["/estudio/clase/7", "/practica/1002"],
      "primero la clase que el texto nombró, luego la práctica",
    );
  });

  it("una clase citada en el texto se enlaza incluso sin coincidencia", () => {
    const citas = citasDeRespuesta({
      pregunta: "xilofonozimbalo",
      respuesta: "No hay material de ese tema, pero [S4-C1] repasa las bases.",
      citasClase: [CLASE],
      sinCoincidencia: true,
      expediente: EXPEDIENTE,
    });
    assert.deepEqual(citas.map((cita) => cita.tipo), ["clase"]);
  });

  it("una etiqueta citada sin corchetes también enlaza la clase", () => {
    const citas = citasDeRespuesta({
      pregunta: "¿pueden ayudar a resolver esta práctica?",
      respuesta: "Repasa S4-C1 antes de intentarlo.",
      citasClase: [CLASE],
      sinCoincidencia: false,
      expediente: EXPEDIENTE,
    });
    assert.equal(citas[0]?.tipo, "clase");
  });

  it("una etiqueta no coincide como prefijo de otra (S4-C1 vs S4-C10)", () => {
    const citas = citasDeRespuesta({
      pregunta: "¿pueden ayudar a resolver esta práctica?",
      respuesta: "La clase S4-C10 no es esta.",
      citasClase: [CLASE],
      sinCoincidencia: false,
      expediente: EXPEDIENTE,
    });
    assert.ok(!citas.some((cita) => cita.tipo === "clase"));
  });

  it("una etiqueta repetida produce una sola cita de clase", () => {
    const citas = citasDeRespuesta({
      pregunta: "¿pueden ayudar a resolver esta práctica?",
      respuesta: "[S4-C1] y otra vez [S4-C1]",
      citasClase: [CLASE],
      sinCoincidencia: false,
      expediente: EXPEDIENTE,
    });
    assert.deepEqual(
      citas.map((cita) => cita.href),
      ["/estudio/clase/7", "/practica/1002"],
    );
  });

  it("una etiqueta precedida por una letra no enlaza la clase", () => {
    const citas = citasDeRespuesta({
      pregunta: "¿pueden ayudar a resolver esta práctica?",
      respuesta: "XS4-C1 no es la etiqueta.",
      citasClase: [CLASE],
      sinCoincidencia: false,
      expediente: EXPEDIENTE,
    });
    assert.ok(!citas.some((cita) => cita.tipo === "clase"));
  });

  it("la etiqueta citada gana al filtro de intención de notas", () => {
    const citas = citasDeRespuesta({
      pregunta: "¿cuáles son mis notas?",
      respuesta: "Revisa [S4-C1] y tus notas.",
      citasClase: [CLASE],
      sinCoincidencia: true,
      expediente: EXPEDIENTE,
    });
    assert.equal(citas[0]?.tipo, "clase");
    assert.equal(citas.filter((cita) => cita.tipo === "entrega").length, 3);
  });

  it("una etiqueta citada que no está en el material recuperado no se inventa", () => {
    const citas = citasDeRespuesta({
      pregunta: "¿qué es una condicional doble?",
      respuesta: "Mira [S9-C9] para más detalle.",
      citasClase: [CLASE],
      sinCoincidencia: false,
      expediente: EXPEDIENTE,
    });
    assert.deepEqual(citas, [CLASE], "solo se enlaza lo recuperado");
  });
});
