import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Pool } from "pg";
import { LIMITE_MATERIALES, recuperarMateriales } from "../src/tutor/retrieval.js";
import { resetTestDatabase } from "./helpers/db.js";

const DB = "algo_plataforma_tutor_retrieval_test";
const SECCION = "1";

let pool: Pool;

before(async () => {
  pool = await resetTestDatabase(DB);
});
after(async () => {
  if (pool) await pool.end();
});

describe("recuperación del tutor", () => {
  it("encuentra la semana 4 aunque una palabra de la pregunta no exista en el material", async () => {
    const { materiales, sinCoincidencia } = await recuperarMateriales(pool, {
      seccionId: SECCION,
      pregunta: "¿cómo se declaran y usan las variables?",
    });

    assert.equal(sinCoincidencia, false, "la búsqueda no debe caer al fallback");
    assert.ok(materiales.length > 0);
    assert.ok(
      materiales.some((material) => material.semana === 4),
      `esperaba material de la semana 4; llegó: ${materiales
        .map((material) => `s${material.semana} ${material.titulo}`)
        .join(", ")}`,
    );
    assert.match(materiales[0]!.texto, /Definir|Declaraci/i);
  });

  it("mantiene el tope y sirve cuando la pregunta coincide palabra por palabra", async () => {
    const { materiales, sinCoincidencia } = await recuperarMateriales(pool, {
      seccionId: SECCION,
      pregunta: "promedio ponderado de notas",
    });

    assert.equal(sinCoincidencia, false);
    assert.ok(materiales.length > 0 && materiales.length <= LIMITE_MATERIALES);
    assert.ok(materiales.some((material) => /promedio/i.test(material.texto)));
  });

  it("señala la falta de coincidencia y devuelve material de lectura cuando nada matchea", async () => {
    const { materiales, sinCoincidencia } = await recuperarMateriales(pool, {
      seccionId: SECCION,
      pregunta: "xilofonozimbalo",
    });

    assert.equal(sinCoincidencia, true);
    assert.ok(materiales.length > 0, "el fallback no deja al tutor sin contexto");
    assert.ok(materiales.length <= LIMITE_MATERIALES);
  });

  it("no devuelve material de otra sección", async () => {
    const { materiales } = await recuperarMateriales(pool, {
      seccionId: SECCION,
      pregunta: "variables",
    });
    const { rows } = await pool.query<{ id: string }>(
      "select m.id from materiales_clase m where m.seccion_id = $1",
      [SECCION],
    );
    const permitidos = new Set(rows.map((fila) => fila.id));
    assert.ok(materiales.length > 0);
    assert.ok(
      materiales.every((material) => permitidos.has(material.materialId)),
      "todas las fuentes deben ser de la sección pedida",
    );
  });
});
