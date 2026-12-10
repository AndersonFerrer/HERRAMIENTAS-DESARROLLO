import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ejecutar,
  LIMITE_PROFUNDIDAD,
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

describe("modo estricto — declaración y tipos", () => {
  it("aplica el tipo Entero truncando decimales y acepta enteros en Real", () => {
    assert.deepEqual(
      salida(`Algoritmo Tipos
  Definir n Como Entero
  Definir r Como Real
  n <- 3.7
  r <- 4
  Escribir n, " ", r
FinAlgoritmo`),
      ["3 4"],
    );
  });

  it("rechaza texto en una variable numérica y números en Cadena", () => {
    assert.match(
      error(`Algoritmo Numero
  Definir n Como Real
  n <- "hola"
FinAlgoritmo`),
      /"n" espera un número/,
    );
    assert.match(
      error(`Algoritmo Texto
  Definir s Como Cadena
  s <- 7
FinAlgoritmo`),
      /"s" espera texto/,
    );
  });

  it("rechaza un valor que no es lógico y exige un carácter en Caracter", () => {
    assert.match(
      error(`Algoritmo Logico
  Definir ok Como Logico
  ok <- "si"
FinAlgoritmo`),
      /"ok" espera Verdadero o Falso/,
    );
    assert.match(
      error(`Algoritmo Caracter
  Definir c Como Caracter
  c <- "ab"
FinAlgoritmo`),
      /exactamente un carácter/,
    );
  });

  it("no distingue mayúsculas en los nombres", () => {
    assert.deepEqual(
      salida(`Algoritmo Nombres
  Definir Total Como Real
  total <- 5
  Escribir TOTAL
FinAlgoritmo`),
      ["5"],
    );
  });

  it("señala la variable sin declarar y sugiere el Definir, aun en una rama no tomada", () => {
    const mensaje = error(`Algoritmo Falta
  Si Falso Entonces
    Escribir fantasma
  FinSi
  Escribir "fin"
FinAlgoritmo`);
    assert.match(mensaje, /"fantasma" no está declarada/);
    assert.match(mensaje, /Definir fantasma/);
    assert.match(mensaje, /Línea 3/);
  });

  it("no permite redeclarar una variable", () => {
    assert.match(
      error(`Algoritmo Repetida
  Definir x Como Entero
  Definir x Como Real
FinAlgoritmo`),
      /ya está declarada/,
    );
  });

  it("valida antes de ejecutar: no imprime nada si hay una variable sin declarar", () => {
    const resultado = ejecutar(
      `Algoritmo Antes
  Escribir "no debe salir"
  Escribir fantasma
FinAlgoritmo`,
      [],
    );
    assert.deepEqual(resultado.salidas, []);
    assert.equal(resultado.exitCode, 1);
    assert.match(resultado.errores[0]!, /no está declarada/);
  });

  it("Leer convierte según el tipo declarado", () => {
    assert.deepEqual(
      salida(`Algoritmo Lee
  Definir n Como Entero
  Definir ok Como Logico
  Leer n
  Leer ok
  Escribir n, " ", ok
FinAlgoritmo`, ["7.9", "verdadero"]),
      ["7 Verdadero"],
    );
    assert.match(
      error(`Algoritmo LeeMal
  Definir ok Como Logico
  Leer ok
FinAlgoritmo`, ["tal vez"]),
      /se esperaba Verdadero o Falso/,
    );
  });

  it("exige declarar la variable del Para", () => {
    assert.match(
      error(`Algoritmo SinContador
  Para i <- 1 Hasta 3 Hacer
    Escribir i
  FinPara
FinAlgoritmo`),
      /"i" no está declarada/,
    );
  });
});

describe("parte avanzada — subprocesos, funciones y recursividad", () => {
  it("ejecuta una función recursiva con Retornar", () => {
    assert.deepEqual(
      salida(`Funcion r <- factorial(n)
  Si n <= 1 Entonces
    Retornar 1
  FinSi
  r <- n * factorial(n - 1)
FinFuncion

Algoritmo Factorial
  Escribir factorial(5)
FinAlgoritmo`),
      ["120"],
    );
  });

  it("devuelve el resultado por la variable homónima", () => {
    assert.deepEqual(
      salida(`Funcion suma <- sumar(a, b)
  suma <- a + b
FinFuncion

Algoritmo Sumar
  Escribir sumar(2, 3)
FinAlgoritmo`),
      ["5"],
    );
  });

  it("un SubProceso sin resultado se usa como instrucción", () => {
    assert.deepEqual(
      salida(`SubProceso saludar(nombre)
  Escribir "Hola ", nombre
FinSubProceso

Algoritmo Saludo
  saludar("Ana")
FinAlgoritmo`),
      ["Hola Ana"],
    );
  });

  it("permite salir antes con Retornar en un SubProceso", () => {
    assert.deepEqual(
      salida(`SubProceso revisar(n)
  Si n < 0 Entonces
    Escribir "negativo"
    Retornar
  FinSi
  Escribir "positivo"
FinSubProceso

Algoritmo Revisar
  revisar(-1)
  revisar(2)
FinAlgoritmo`),
      ["negativo", "positivo"],
    );
  });

  it("Por Valor copia y Por Referencia modifica la variable original", () => {
    assert.deepEqual(
      salida(`SubProceso porValor(x)
  x <- 99
FinSubProceso

SubProceso porReferencia(x Por Referencia)
  x <- 42
FinSubProceso

Algoritmo Paso
  Definir a, b Como Entero
  a <- 1
  b <- 1
  porValor(a)
  porReferencia(b)
  Escribir a, " ", b
FinAlgoritmo`),
      ["1 42"],
    );
  });

  it("Por Referencia necesita una variable, no una expresión", () => {
    assert.match(
      error(`SubProceso f(x Por Referencia)
  x <- 1
FinSubProceso

Algoritmo Mal
  Definir a Como Entero
  f(a + 1)
FinAlgoritmo`),
      /Por Referencia.*variable/,
    );
  });

  it("una función sin valor asignado lo reporta", () => {
    assert.match(
      error(`Funcion r <- f(x)
  Escribir x
FinFuncion

Algoritmo SinValor
  Escribir f(1)
FinAlgoritmo`),
      /terminó sin devolver un valor/,
    );
  });

  it("controla la aridad de subprocesos y funciones", () => {
    assert.match(
      error(`Funcion r <- f(a, b)
  r <- a
FinFuncion

Algoritmo Ariedad
  Escribir f(1)
FinAlgoritmo`),
      /espera 2 argumentos y recibió 1/,
    );
  });

  it("corta la recursividad sin caso base", () => {
    const mensaje = error(`Funcion r <- f(n)
  r <- f(n + 1)
FinFuncion

Algoritmo Infinita
  Escribir f(1)
FinAlgoritmo`);
    assert.match(mensaje, new RegExp(`superó ${LIMITE_PROFUNDIDAD}`));
  });
});

describe("parte avanzada — arreglos", () => {
  it("crea arreglos 1-based y los recorre", () => {
    assert.deepEqual(
      salida(`Algoritmo Arreglo
  Definir a Como Entero
  Definir i Como Entero
  Dimension a[3]
  Para i <- 1 Hasta 3 Hacer
    a[i] <- i * 10
  FinPara
  Escribir a[1], " ", a[2], " ", a[3]
FinAlgoritmo`),
      ["10 20 30"],
    );
  });

  it("crea arreglos de dos dimensiones", () => {
    assert.deepEqual(
      salida(`Algoritmo Matriz
  Definir m Como Real
  Dimension m[2, 2]
  m[1, 1] <- 1
  m[2, 2] <- 4
  Escribir m[1, 1] + m[2, 2]
FinAlgoritmo`),
      ["5"],
    );
  });

  it("verifica el índice y las dimensiones", () => {
    assert.match(
      error(`Algoritmo Fuera
  Definir a Como Entero
  Dimension a[2]
  Escribir a[0]
FinAlgoritmo`),
      /Índice 0 fuera de rango/,
    );
    assert.match(
      error(`Algoritmo Dimensiones
  Definir a Como Entero
  Dimension a[2]
  Escribir a[1, 1]
FinAlgoritmo`),
      /tiene 1 dimensión\(es\) y se indexó con 2/,
    );
  });

  it("no imprime un arreglo completo", () => {
    assert.match(
      error(`Algoritmo Completo
  Definir a Como Entero
  Dimension a[2]
  Escribir a
FinAlgoritmo`),
      /no se usa completo/,
    );
  });

  it("Por Valor copia el arreglo y Por Referencia lo modifica", () => {
    assert.deepEqual(
      salida(`SubProceso copia(a)
  a[1] <- 99
FinSubProceso

SubProceso modifica(a Por Referencia)
  a[1] <- 42
FinSubProceso

Algoritmo PasoArreglo
  Definir original Como Entero
  Dimension original[1]
  original[1] <- 1
  copia(original)
  Escribir original[1]
  modifica(original)
  Escribir original[1]
FinAlgoritmo`),
      ["1", "42"],
    );
  });
});

describe("parte avanzada — funciones y sintaxis", () => {
  it("SubCadena, convertir y aleatorios", () => {
    const salidas = salida(`Algoritmo Funciones
  Definir a, b Como Entero
  Definir real Como Real
  a <- Aleatorio(1, 3)
  b <- Azar(5)
  real <- ConvertirANumero("12.5")
  Escribir SubCadena("hola mundo", 1, 4), " ", real, " ", ConvertirATexto(7)
  Si a < 1 O a > 3 O b < 0 O b > 4 Entonces
    Escribir "fuera de rango"
  FinSi
FinAlgoritmo`);
    assert.equal(salidas[0], "hola 12.5 7");
    assert.ok(!salidas.includes("fuera de rango"));
  });

  it("Escribir Sin Saltar mantiene el cursor en la misma línea", () => {
    assert.deepEqual(
      salida(`Algoritmo SinSaltar
  Escribir "a" Sin Saltar
  Escribir "b" Sin Saltar
  Escribir "c"
  Escribir "d"; Escribir "e"
FinAlgoritmo`),
      ["abc", "d", "e"],
    );
  });

  it("comparar cadenas y usar Segun con texto", () => {
    assert.deepEqual(
      salida(`Algoritmo Texto
  Definir opcion Como Cadena
  opcion <- "b"
  Si opcion = "b" Entonces
    Escribir "igual"
  FinSi
  Segun opcion Hacer
    Caso "a":
      Escribir "a"
    Caso "b":
      Escribir "b"
    De Otro Modo:
      Escribir "otro"
  FinSegun
FinAlgoritmo`),
      ["igual", "b"],
    );
  });

  it("acepta Borrar, Limpiar, sus variantes Pantalla y Esperar como no-op", () => {
    assert.deepEqual(
      salida(`Algoritmo Pantalla
  Borrar
  Limpiar
  Borrar Pantalla
  Esperar 1
  Limpiar Pantalla
  Escribir "ok"
FinAlgoritmo`),
      ["ok"],
    );

    const asignacion = ejecutar(
      `Algoritmo Pantalla
  Borrar <- 1
  Escribir "ok"
FinAlgoritmo`,
      [],
    );
    assert.equal(asignacion.exitCode, 1);
    assert.match(asignacion.errores[0]!, /"Borrar" no está declarada/);
  });

  it("una asignación a Esperar exige declaración y no produce salida", () => {
    const resultado = ejecutar(
      `Algoritmo F
  Esperar <- 1
  Escribir "ok"
FinAlgoritmo`,
      [],
    );
    assert.equal(resultado.exitCode, 1);
    assert.deepEqual(resultado.salidas, []);
    assert.match(resultado.errores[0]!, /"Esperar" no está declarada/);
  });

  it("conserva la asignación a una variable Esperar declarada", () => {
    assert.deepEqual(
      salida(`Algoritmo F
  Definir Esperar Como Entero
  Esperar <- 1
  Escribir Esperar
FinAlgoritmo`),
      ["1"],
    );
  });

  it("una asignación a Esperar con varios espacios o tabuladores no se ignora", () => {
    const resultado = ejecutar(
      `Algoritmo F
  Esperar  <- 1
  Escribir "ok"
FinAlgoritmo`,
      [],
    );
    assert.equal(resultado.exitCode, 1);
    assert.deepEqual(resultado.salidas, []);
    assert.match(resultado.errores[0]!, /"Esperar" no está declarada/);

    assert.deepEqual(
      salida(`Algoritmo F
  Definir Esperar Como Entero
  Esperar  <- 1
  Escribir Esperar
FinAlgoritmo`),
      ["1"],
    );
    assert.deepEqual(
      salida(`Algoritmo F
  Definir Esperar Como Entero
  Esperar\t\t<- 1
  Escribir Esperar
FinAlgoritmo`),
      ["1"],
    );
  });

  it("un SubProceso sin parámetros se invoca sin paréntesis", () => {
    assert.deepEqual(
      salida(`SubProceso saludar
  Escribir "hola"
FinSubProceso

Algoritmo Saludo
  saludar
FinAlgoritmo`),
      ["hola"],
    );
  });
});
