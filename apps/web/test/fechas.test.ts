import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  SIN_FECHA,
  estaVencida,
  fecha,
  fechaHora,
  hora,
  vencimiento,
} from "../src/lib/fechas.ts";

/**
 * Instantes fijos construidos en hora local: el formato depende de la zona del
 * navegador, así que se compara contra lo que ese mismo reloj muestra y no
 * contra un ISO con `Z`.
 */
const LUNES_30_NOV_2026_17_02 = new Date(2026, 10, 30, 17, 2, 0);
const CINCO_DIC_2026_23_59 = new Date(2026, 11, 5, 23, 59, 0);
const CIERRE = CINCO_DIC_2026_23_59.getTime();

describe("fecha", () => {
  test("muestra el día con el mes abreviado y sin punto", () => {
    assert.equal(fecha(LUNES_30_NOV_2026_17_02), "30 nov 2026");
  });

  test("acepta un ISO sin zona como hora local", () => {
    assert.equal(fecha("2026-11-30T17:02:00"), "30 nov 2026");
  });

  test("un 0 es el instante de 1970, no un valor ausente", () => {
    assert.notEqual(fecha(0), SIN_FECHA);
    assert.equal(fecha(0), fecha(new Date(0)));
  });

  test("muestra la raya cuando el valor falta o no es una fecha", () => {
    assert.equal(fecha(null), SIN_FECHA);
    assert.equal(fecha(undefined), SIN_FECHA);
    assert.equal(fecha(""), SIN_FECHA);
    assert.equal(fecha("no es una fecha"), SIN_FECHA);
    assert.equal(fecha(Number.NaN), SIN_FECHA);
    assert.equal(fecha(new Date(Number.NaN)), SIN_FECHA);
  });
});

describe("hora", () => {
  test("usa el reloj de 24 h", () => {
    assert.equal(hora(LUNES_30_NOV_2026_17_02), "17:02");
  });

  test("la medianoche es 00:05, no 24:05 ni 12:05 a. m.", () => {
    assert.equal(hora(new Date(2026, 10, 30, 0, 5)), "00:05");
  });

  test("muestra la raya cuando el valor falta o no es una fecha", () => {
    assert.equal(hora(null), SIN_FECHA);
    assert.equal(hora(undefined), SIN_FECHA);
    assert.equal(hora("no es una fecha"), SIN_FECHA);
  });
});

describe("fechaHora", () => {
  test("junta el día y la hora en un solo instante", () => {
    assert.equal(fechaHora(LUNES_30_NOV_2026_17_02), "30 nov 2026, 17:02");
  });

  test("es la misma fecha y la misma hora que sus partes", () => {
    assert.equal(
      fechaHora(LUNES_30_NOV_2026_17_02),
      `${fecha(LUNES_30_NOV_2026_17_02)}, ${hora(LUNES_30_NOV_2026_17_02)}`,
    );
  });

  test("muestra la raya cuando el valor falta o no es una fecha", () => {
    assert.equal(fechaHora(null), SIN_FECHA);
    assert.equal(fechaHora(undefined), SIN_FECHA);
    assert.equal(fechaHora("no es una fecha"), SIN_FECHA);
  });
});

describe("vencimiento", () => {
  test("antepone «vence el» a la fecha del cierre", () => {
    assert.equal(vencimiento(LUNES_30_NOV_2026_17_02), "vence el 30 nov 2026");
  });

  test("el día de un dígito se muestra con dos", () => {
    assert.equal(vencimiento(CINCO_DIC_2026_23_59), "vence el 05 dic 2026");
  });

  test("muestra la raya cuando el valor falta o no es una fecha", () => {
    assert.equal(vencimiento(null), SIN_FECHA);
    assert.equal(vencimiento(undefined), SIN_FECHA);
    assert.equal(vencimiento("no es una fecha"), SIN_FECHA);
  });
});

describe("estaVencida", () => {
  test("un milisegundo antes del cierre todavía no está vencida", () => {
    assert.equal(estaVencida(CINCO_DIC_2026_23_59, CIERRE - 1), false);
  });

  test("el instante exacto del cierre todavía admite entregar", () => {
    assert.equal(estaVencida(CINCO_DIC_2026_23_59, CIERRE), false);
  });

  test("un milisegundo después del cierre ya está vencida", () => {
    assert.equal(estaVencida(CINCO_DIC_2026_23_59, CIERRE + 1), true);
  });

  test("acepta el cierre como ISO", () => {
    assert.equal(estaVencida(CINCO_DIC_2026_23_59.toISOString(), CIERRE + 1), true);
    assert.equal(estaVencida(CINCO_DIC_2026_23_59.toISOString(), CIERRE), false);
  });

  test("un valor ausente o inválido no está vencido, aunque el reloj sea tardísimo", () => {
    const muyTarde = Number.MAX_SAFE_INTEGER;
    assert.equal(estaVencida(null, muyTarde), false);
    assert.equal(estaVencida(undefined, muyTarde), false);
    assert.equal(estaVencida("", muyTarde), false);
    assert.equal(estaVencida("no es una fecha", muyTarde), false);
    assert.equal(estaVencida(Number.NaN, muyTarde), false);
  });

  test("sin reloj inyectado compara contra el del navegador", () => {
    assert.equal(estaVencida(new Date(2000, 0, 1)), true);
    assert.equal(estaVencida(new Date(2999, 0, 1)), false);
  });
});
