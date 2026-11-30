import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ejecutar,
  LIMITE_PASOS,
  LIMITE_SALIDAS,
} from "../src/runner/interprete.js";

/** Ejecuta y exige éxito; devuelve las líneas de salida. */
function salida(codigo: string, entradas: string[] = []): string[] {
  const resultado = ejecutar(codigo, entradas);
  assert.deepEqual(resultado.errores, [], `errores inesperados: ${resultado.errores}`);
  assert.equal(resultado.exitCode, 0);
  return resultado.salidas;
}

/** Ejecuta y exige error; devuelve el primer mensaje. */
function error(codigo: string, entradas: string[] = []): string {
  const resultado = ejecutar(codigo, entradas);
  assert.equal(resultado.exitCode, 1, `salidas: ${resultado.salidas}`);
  assert.equal(resultado.errores.length, 1);
  return resultado.errores[0]!;
}

describe("intérprete PSeInt — estructura secuencial", () => {
  it("ejecuta el primer ejemplo del curso", () => {
    const salidas = salida(`Algoritmo MiPrimerAlgoritmo
  Escribir "Principios de algoritmos - 100000I07N"
  Escribir "Evaluacion: PC1 20%, PC2 25%, PA 25%, Examen Final 30%"
  Escribir "Nota minima aprobatoria: 12"
FinAlgoritmo`);
    assert.deepEqual(salidas, [
      "Principios de algoritmos - 100000I07N",
      "Evaluacion: PC1 20%, PC2 25%, PA 25%, Examen Final 30%",
      "Nota minima aprobatoria: 12",
    ]);
  });

  it("declara los cuatro tipos de datos y los imprime", () => {
    const salidas = salida(`Algoritmo TiposDeDatos
  Definir edad Como Entero
  Definir estatura Como Real
  Definir nombre Como Cadena
  Definir aprobado Como Logico
  edad <- 19
  estatura <- 1.72
  nombre <- "Valeria"
  aprobado <- Verdadero
  Escribir nombre, " tiene ", edad, " anios y mide ", estatura
  Escribir "Aprobado: ", aprobado
FinAlgoritmo`);
    assert.deepEqual(salidas, [
      "Valeria tiene 19 anios y mide 1.72",
      "Aprobado: Verdadero",
    ]);
  });

  it("lee entradas y calcula con variables", () => {
    const salidas = salida(`Algoritmo AreaRectangulo
  Definir base, altura, area Como Real
  Leer base
  Leer altura
  area <- base * altura
  Escribir "Area = ", area
FinAlgoritmo`, ["4", "2.5"]);
    assert.deepEqual(salidas, ["Area = 10"]);
  });

  it("respeta la precedencia y los paréntesis", () => {
    const salidas = salida(`Algoritmo Aritmetica
  Definir a, b, c Como Entero
  a <- 2
  b <- 3
  c <- 4
  Escribir a + b * c
  Escribir (a + b) * c
  Escribir 2 ^ 3 ^ 2
  Escribir 17 % 5
  Escribir -a + 10
  Escribir 7 / 2
FinAlgoritmo`);
    assert.deepEqual(salidas, ["14", "20", "512", "2", "8", "3.5"]);
  });

  it("evalúa conectivos lógicos", () => {
    const salidas = salida(`Algoritmo ConectivosLogicos
  Definir p, q Como Logico
  p <- Verdadero
  q <- Falso
  Escribir "p Y q = ", p Y q
  Escribir "p O q = ", p O q
  Escribir "NO p = ", NO p
FinAlgoritmo`);
    assert.deepEqual(salidas, ["p Y q = Falso", "p O q = Verdadero", "NO p = Falso"]);
  });

  it("ignora comentarios", () => {
    const salidas = salida(`Algoritmo Comentado
  // esto no se ejecuta
  Escribir "uno" // tampoco esto
FinAlgoritmo`);
    assert.deepEqual(salidas, ["uno"]);
  });

  it("usa las funciones del sílabo", () => {
    const salidas = salida(`Algoritmo Funciones
  Escribir Abs(-7)
  Escribir Trunc(3.9)
  Escribir Redon(3.5)
  Escribir Longitud("algoritmo")
  Escribir Mayusculas("utp")
  Escribir Minusculas("UTP")
FinAlgoritmo`);
    assert.deepEqual(salidas, ["7", "3", "4", "9", "UTP", "utp"]);
  });
});

describe("intérprete PSeInt — condicionales", () => {
  it("condicional simple: ejecuta solo si la condición se cumple", () => {
    const codigo = `Algoritmo AprobadoDesaprobado
  Definir nota Como Real
  Leer nota
  Si nota >= 12 Entonces
    Escribir "Aprobado"
  FinSi
  Escribir "Fin"
FinAlgoritmo`;
    assert.deepEqual(salida(codigo, ["15"]), ["Aprobado", "Fin"]);
    assert.deepEqual(salida(codigo, ["9"]), ["Fin"]);
  });

  it("condicional doble con SiNo", () => {
    const codigo = `Algoritmo DescuentoPorMonto
  Definir monto, pago Como Real
  Leer monto
  Si monto > 100 Entonces
    pago <- monto - monto * 0.10
    Escribir "Descuento aplicado"
  SiNo
    pago <- monto
    Escribir "Sin descuento"
  FinSi
  Escribir "Pago final: ", pago
FinAlgoritmo`;
    assert.deepEqual(salida(codigo, ["200"]), [
      "Descuento aplicado",
      "Pago final: 180",
    ]);
    assert.deepEqual(salida(codigo, ["50"]), ["Sin descuento", "Pago final: 50"]);
  });

  it("condicional anidada clasifica por rangos", () => {
    const codigo = `Algoritmo ClasificarNota
  Definir nota Como Real
  Leer nota
  Si nota >= 17 Entonces
    Escribir "Excelente"
  SiNo
    Si nota >= 14 Entonces
      Escribir "Bueno"
    SiNo
      Si nota >= 12 Entonces
        Escribir "Aprobado"
      SiNo
        Escribir "Desaprobado"
      FinSi
    FinSi
  FinSi
FinAlgoritmo`;
    assert.deepEqual(salida(codigo, ["18"]), ["Excelente"]);
    assert.deepEqual(salida(codigo, ["15"]), ["Bueno"]);
    assert.deepEqual(salida(codigo, ["12"]), ["Aprobado"]);
    assert.deepEqual(salida(codigo, ["11"]), ["Desaprobado"]);
  });

  it("combina operadores lógicos en la condición", () => {
    const codigo = `Algoritmo Becable
  Definir promedio, ingreso Como Real
  Leer promedio
  Leer ingreso
  Si promedio >= 16 Y ingreso < 1000 Entonces
    Escribir "Beca completa"
  FinSi
  Escribir "Fin del proceso"
FinAlgoritmo`;
    assert.deepEqual(salida(codigo, ["17", "800"]), ["Beca completa", "Fin del proceso"]);
    assert.deepEqual(salida(codigo, ["17", "1500"]), ["Fin del proceso"]);
    assert.deepEqual(salida(codigo, ["14", "800"]), ["Fin del proceso"]);
  });

  it("condicional múltiple con Segun", () => {
    const codigo = `Algoritmo MenuOperaciones
  Definir opcion, a, b Como Entero
  Leer opcion
  Leer a
  Leer b
  Segun opcion Hacer
    Caso 1:
      Escribir "Suma: ", a + b
    Caso 2:
      Escribir "Resta: ", a - b
    Caso 3, 4:
      Escribir "Producto: ", a * b
    De Otro Modo:
      Escribir "Opcion no valida"
  FinSegun
FinAlgoritmo`;
    assert.deepEqual(salida(codigo, ["1", "7", "3"]), ["Suma: 10"]);
    assert.deepEqual(salida(codigo, ["2", "7", "3"]), ["Resta: 4"]);
    assert.deepEqual(salida(codigo, ["4", "7", "3"]), ["Producto: 21"]);
    assert.deepEqual(salida(codigo, ["9", "7", "3"]), ["Opcion no valida"]);
  });
});

describe("intérprete PSeInt — repetitivas", () => {
  it("Para recorre el rango con paso 1", () => {
    const salidas = salida(`Algoritmo TablaDelTres
  Definir i Como Entero
  Para i <- 1 Hasta 5 Hacer
    Escribir "3 x ", i, " = ", 3 * i
  FinPara
FinAlgoritmo`);
    assert.deepEqual(salidas, [
      "3 x 1 = 3",
      "3 x 2 = 6",
      "3 x 3 = 9",
      "3 x 4 = 12",
      "3 x 5 = 15",
    ]);
  });

  it("Para con Con Paso negativo cuenta hacia atrás", () => {
    const salidas = salida(`Algoritmo CuentaAtras
  Definir i Como Entero
  Para i <- 3 Hasta 1 Con Paso -1 Hacer
    Escribir i
  FinPara
FinAlgoritmo`);
    assert.deepEqual(salidas, ["3", "2", "1"]);
  });

  it("Mientras suma hasta que la entrada sea cero", () => {
    const salidas = salida(`Algoritmo SumarHastaCero
  Definir valor, suma Como Real
  suma <- 0
  Leer valor
  Mientras valor <> 0 Hacer
    suma <- suma + valor
    Leer valor
  FinMientras
  Escribir "Suma total: ", suma
FinAlgoritmo`, ["5", "7", "0"]);
    assert.deepEqual(salidas, ["Suma total: 12"]);
  });

  it("Mientras cuya condición es falsa al inicio no ejecuta el cuerpo", () => {
    const salidas = salida(`Algoritmo Nunca
  Definir n Como Entero
  n <- 10
  Mientras n < 5 Hacer
    Escribir "no deberia salir"
  FinMientras
  Escribir "fin"
FinAlgoritmo`);
    assert.deepEqual(salidas, ["fin"]);
  });

  it("Repetir ejecuta al menos una vez y valida al final", () => {
    const codigo = `Algoritmo ValidarNota
  Definir nota Como Real
  Repetir
    Leer nota
  Hasta Que nota >= 0 Y nota <= 20
  Escribir "Nota registrada: ", nota
FinAlgoritmo`;
    assert.deepEqual(salida(codigo, ["-5", "25", "14"]), ["Nota registrada: 14"]);
    assert.deepEqual(salida(codigo, ["16"]), ["Nota registrada: 16"]);
  });

  it("combina bucle, condicional y acumuladores", () => {
    const salidas = salida(`Algoritmo ResumenNotas
  Definir nota, validas, aprobadas, suma Como Real
  validas <- 0
  aprobadas <- 0
  suma <- 0
  Leer nota
  Mientras nota <> -1 Hacer
    Si nota >= 0 Y nota <= 20 Entonces
      validas <- validas + 1
      suma <- suma + nota
      Si nota >= 12 Entonces
        aprobadas <- aprobadas + 1
      FinSi
    FinSi
    Leer nota
  FinMientras
  Escribir "Validas: ", validas
  Escribir "Aprobadas: ", aprobadas
  Si validas > 0 Entonces
    Escribir "Promedio: ", suma / validas
  SiNo
    Escribir "Sin notas validas"
  FinSi
FinAlgoritmo`, ["16", "8", "25", "14", "-1"]);
    assert.deepEqual(salidas, [
      "Validas: 3",
      "Aprobadas: 2",
      "Promedio: 12.6666666667",
    ]);
  });
});

describe("intérprete PSeInt — errores y límites", () => {
  it("exige Algoritmo y FinAlgoritmo", () => {
    assert.match(error(`Escribir "hola"`), /Línea 1: El programa debe iniciar con Algoritmo/);
    assert.match(
      error(`Algoritmo SinFin
  Escribir "hola"`),
      /Falta cerrar el programa con FinAlgoritmo/,
    );
  });

  it("señala el bloque sin cerrar con su línea", () => {
    assert.match(
      error(`Algoritmo SinFin
  Si 1 = 1 Entonces
    Escribir "x"
FinAlgoritmo`),
      /Línea 2: Falta cerrar el Si con FinSi/,
    );
    assert.match(
      error(`Algoritmo SinFin
  Para i <- 1 Hasta 3 Hacer
    Escribir i
FinAlgoritmo`),
      /Línea 2: Falta cerrar el Para con FinPara/,
    );
  });

  it("reporta variable sin valor y división por cero", () => {
    assert.match(
      error(`Algoritmo SinValor
  Definir a Como Entero
  Escribir a
FinAlgoritmo`),
      /La variable "a" no tiene valor/,
    );
    assert.match(
      error(`Algoritmo DivCero
  Escribir 5 / 0
FinAlgoritmo`),
      /Línea 2: División por cero/,
    );
  });

  it("reporta instrucciones no soportadas y falta de entradas", () => {
    assert.match(
      error(`Algoritmo Raro
  Imprimir "x"
FinAlgoritmo`),
      /Línea 2: Instrucción no soportada/,
    );
    assert.match(
      error(`Algoritmo FaltaEntrada
  Definir n Como Entero
  Leer n
FinAlgoritmo`),
      /Falta una entrada para Leer n/,
    );
  });

  it("corta un bucle infinito con el límite de pasos", () => {
    const mensaje = error(`Algoritmo Infinito
  Definir x Como Entero
  x <- 0
  Mientras Verdadero Hacer
    x <- x + 1
  FinMientras
  Escribir x
FinAlgoritmo`);
    assert.match(mensaje, new RegExp(`superó ${LIMITE_PASOS} pasos`));
  });

  it("corta la salida desmedida con el límite de líneas", () => {
    const mensaje = error(`Algoritmo MuchaSalida
  Definir i Como Entero
  Para i <- 1 Hasta 600 Hacer
    Escribir i
  FinPara
FinAlgoritmo`);
    assert.match(mensaje, new RegExp(`superó ${LIMITE_SALIDAS} líneas`));
  });

  it("conserva las salidas previas al error", () => {
    const resultado = ejecutar(
      `Algoritmo Parcial
  Escribir "primera"
  Escribir 1 / 0
FinAlgoritmo`,
      [],
    );
    assert.equal(resultado.exitCode, 1);
    assert.deepEqual(resultado.salidas, ["primera"]);
  });
});

describe("frontera del subconjunto: los mensajes dicen la verdad", () => {
  it("explica que los subalgoritmos no se ejecutan en vez de pedir Algoritmo", () => {
    const mensaje = error(`Funcion mayor(a, b)
  Retornar a
FinFuncion`);
    assert.match(mensaje, /subalgoritmos/i);
    assert.doesNotMatch(mensaje, /debe iniciar con Algoritmo/i);
  });

  it("nombra los arreglos cuando aparece un corchete", () => {
    const mensaje = error(`Algoritmo ConArreglo
  Dimension n[3]
FinAlgoritmo`);
    assert.match(mensaje, /arreglos/i);
  });

  it("nombra la función pedida y lista las disponibles", () => {
    const mensaje = error(`Algoritmo ConSubCadena
  Escribir SubCadena("hola", 1, 2)
FinAlgoritmo`);
    assert.match(mensaje, /subcadena/i);
    assert.match(mensaje, /Longitud/);
  });

  it("sugiere separar SiNo del cuerpo cuando van en la misma línea", () => {
    const mensaje = error(`Algoritmo CuerpoEnUnaLinea
  Definir x Como Entero
  x <- 0
  Si x = 0 Entonces
    Escribir "si"
  SiNo Escribir "no"
  FinSi
FinAlgoritmo`);
    assert.match(mensaje, /SiNo/);
    assert.match(mensaje, /siguiente línea/i);
  });
});
