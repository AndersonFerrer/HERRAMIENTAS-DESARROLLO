-- =====================================================================
-- Algo Plataforma — Datos de prueba
-- Archivo: db/02_seed.sql
-- Ejecutar después de 01_schema.sql:
--   psql -d algo_plataforma -v ON_ERROR_STOP=1 -f db/02_seed.sql
-- Contraseña de todos los usuarios de prueba: utp1234
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- Usuarios (2 docentes, 6 alumnos)
-- ---------------------------------------------------------------------
INSERT INTO usuarios (id, nombre, email, password_hash, rol) VALUES
    (1, 'Prof. Anderson Ferrer', 'docente@utp.edu',       crypt('utp1234', gen_salt('bf', 8)), 'docente'),
    (2, 'Prof. Lucía Ramos',     'lucia.ramos@utp.edu',   crypt('utp1234', gen_salt('bf', 8)), 'docente'),
    (3, 'Valeria Quispe',        'alumno@utp.edu',        crypt('utp1234', gen_salt('bf', 8)), 'alumno'),
    (4, 'Diego Huamán',          'diego.human@utp.edu',   crypt('utp1234', gen_salt('bf', 8)), 'alumno'),
    (5, 'Camila Rojas',          'camila.rojas@utp.edu',  crypt('utp1234', gen_salt('bf', 8)), 'alumno'),
    (6, 'Mateo Salazar',         'mateo.salazar@utp.edu', crypt('utp1234', gen_salt('bf', 8)), 'alumno'),
    (7, 'Ana Torres',            'ana.torres@utp.edu',    crypt('utp1234', gen_salt('bf', 8)), 'alumno'),
    (8, 'Luis Paredes',          'luis.paredes@utp.edu',  crypt('utp1234', gen_salt('bf', 8)), 'alumno');

-- ---------------------------------------------------------------------
-- Secciones y matrículas
-- ---------------------------------------------------------------------
INSERT INTO secciones (id, codigo, horario, docente_id) VALUES
    (1, 'A1', 'Lun/Mié 08:00', 1),
    (2, 'B2', 'Mar/Jue 19:00', 1),
    (3, 'C3', 'Sáb 09:00',     2);

INSERT INTO matriculas (usuario_id, seccion_id, estado, matriculado_en) VALUES
    (3, 1, 'activo',   '2026-08-20 09:00:00-05'),
    (4, 1, 'activo',   '2026-08-20 09:05:00-05'),
    (6, 1, 'activo',   '2026-08-20 09:10:00-05'),
    (4, 2, 'retirado', '2026-08-21 10:00:00-05'),
    (5, 2, 'activo',   '2026-08-21 10:05:00-05'),
    (6, 2, 'activo',   '2026-08-21 10:10:00-05'),
    (7, 2, 'activo',   '2026-08-21 10:15:00-05'),
    (8, 3, 'activo',   '2026-08-22 11:00:00-05');

-- ---------------------------------------------------------------------
-- 18 semanas del curso (sílabo 100000I07N, 2026 - Ciclo 2 Agosto)
-- Unidad 1: estructura secuencial (1-6) · Unidad 2: condicionales (7-12)
-- Unidad 3: repetitivas (13-18)
-- ---------------------------------------------------------------------
INSERT INTO semanas (numero, titulo, descripcion) VALUES
    (1, 'Semana 1 — Presentación, evaluación y definición de algoritmo', 'Unidad 1: estructura secuencial. Sistema de evaluación del curso y concepto de algoritmo.'),
    (2, 'Semana 2 — Lógica y proposiciones', 'Unidad 1. Proposiciones, conectivos lógicos: conjunción, disyunción y negación.'),
    (3, 'Semana 3 — Pseudocódigo y tipos de datos', 'Unidad 1. Definición, propósito y reglas del pseudocódigo; tipos de datos básicos.'),
    (4, 'Semana 4 — Variables', 'Unidad 1. Declaración y asignación de variables aplicadas a problemas comunes.'),
    (5, 'Semana 5 — Diagramas de flujo', 'Unidad 1. Propósito, símbolos y convenciones de los diagramas de flujo.'),
    (6, 'Semana 6 — Práctica Calificada 1', 'Unidad 1. Cierre de la unidad y evaluación individual PC1 (20% del promedio final).'),
    (7, 'Semana 7 — Estructura condicional simple', 'Unidad 2. Estructura condicional simple, operadores relacionales y lógicos.'),
    (8, 'Semana 8 — Estructura condicional doble', 'Unidad 2. Estructura condicional doble y su representación en diagrama de flujo.'),
    (9, 'Semana 9 — Estructuras condicionales anidadas', 'Unidad 2. Anidamiento de condicionales para clasificar casos.'),
    (10, 'Semana 10 — Estructura condicional múltiple', 'Unidad 2. Estructura condicional múltiple (Segun/Caso).'),
    (11, 'Semana 11 — Aplicación de estructuras condicionales', 'Unidad 2. Casos integradores y participación en clase 3.'),
    (12, 'Semana 12 — Práctica Calificada 2', 'Unidad 2. Cierre de la unidad y evaluación individual PC2 (25% del promedio final).'),
    (13, 'Semana 13 — Estructura repetitiva con contador (PARA)', 'Unidad 3. Bucle controlado por contador.'),
    (14, 'Semana 14 — Estructura repetitiva con condición inicial (MIENTRAS)', 'Unidad 3. Bucle controlado por una condición que se evalúa antes de cada vuelta.'),
    (15, 'Semana 15 — Estructura repetitiva con condición final (REPETIR - HASTA QUE)', 'Unidad 3. Bucle que ejecuta al menos una vez y valida al final.'),
    (16, 'Semana 16 — Aplicación de estructuras repetitivas', 'Unidad 3. Casos integradores y Participación en clase (PA, 25% del promedio final).'),
    (17, 'Semana 17 — Taller de repaso para la evaluación final', 'Unidad 3. Repaso general de las tres unidades.'),
    (18, 'Semana 18 — Examen Final', 'Evaluación final individual EXFN (30% del promedio final).');

-- ---------------------------------------------------------------------
-- Dos clases por semana (36 clases)
-- ---------------------------------------------------------------------
INSERT INTO clases (semana_numero, titulo, orden) VALUES
    (1, 'Clase 1 — Presentación del curso y sistema de evaluación', 1),
    (1, 'Clase 2 — Definición, características e importancia de los algoritmos', 2),
    (2, 'Clase 1 — Proposiciones y conectivos lógicos', 1),
    (2, 'Clase 2 — Participación en clase 1: aplicación de lógica proposicional', 2),
    (3, 'Clase 1 — Pseudocódigo: propósito, reglas y convenciones', 1),
    (3, 'Clase 2 — Tipos de datos básicos: entero, real, cadena y lógico', 2),
    (4, 'Clase 1 — Declaración y asignación de variables', 1),
    (4, 'Clase 2 — Pseudocódigo aplicado a problemas comunes', 2),
    (5, 'Clase 1 — Diagramas de flujo: símbolos y convenciones', 1),
    (5, 'Clase 2 — Participación en clase 2: diagramas de flujo', 2),
    (6, 'Clase 1 — Repaso integrador de la unidad 1', 1),
    (6, 'Clase 2 — Práctica Calificada 1', 2),
    (7, 'Clase 1 — Estructura condicional simple y operadores relacionales', 1),
    (7, 'Clase 2 — Operadores lógicos y ejercicios guiados', 2),
    (8, 'Clase 1 — Estructura condicional doble (Si/SiNo)', 1),
    (8, 'Clase 2 — Ejercicios de condicional doble', 2),
    (9, 'Clase 1 — Estructuras condicionales anidadas', 1),
    (9, 'Clase 2 — Ejercicios de clasificación con condicionales anidadas', 2),
    (10, 'Clase 1 — Estructura condicional múltiple (Segun/Caso)', 1),
    (10, 'Clase 2 — Ejercicios con condicional múltiple', 2),
    (11, 'Clase 1 — Casos integradores de estructuras condicionales', 1),
    (11, 'Clase 2 — Participación en clase 3: estructuras condicionales', 2),
    (12, 'Clase 1 — Repaso integrador de la unidad 2', 1),
    (12, 'Clase 2 — Práctica Calificada 2', 2),
    (13, 'Clase 1 — Estructura repetitiva con contador (Para)', 1),
    (13, 'Clase 2 — Ejercicios con estructura repetitiva Para', 2),
    (14, 'Clase 1 — Estructura repetitiva con condición inicial (Mientras)', 1),
    (14, 'Clase 2 — Ejercicios con estructura repetitiva Mientras', 2),
    (15, 'Clase 1 — Estructura repetitiva con condición final (Repetir - Hasta Que)', 1),
    (15, 'Clase 2 — Ejercicios con estructura repetitiva Repetir', 2),
    (16, 'Clase 1 — Casos integradores de estructuras repetitivas', 1),
    (16, 'Clase 2 — Participación en clase 4: aplicación de estructuras repetitivas', 2),
    (17, 'Clase 1 — Repaso general de las tres unidades', 1),
    (17, 'Clase 2 — Simulacro de examen final', 2),
    (18, 'Clase 1 — Consolidación y repaso final', 1),
    (18, 'Clase 2 — Examen Final', 2);

-- ---------------------------------------------------------------------
-- Material por clase y sección: 72 bloques de contenido x 3 secciones = 216 bloques
-- ---------------------------------------------------------------------
INSERT INTO materiales_clase (clase_id, seccion_id, titulo, resumen, cuerpo, orden, actualizado_por)
SELECT c.id, sec.id, m.titulo, m.resumen, m.cuerpo, m.orden, 1
FROM clases c
CROSS JOIN secciones sec
JOIN (VALUES
    (1, 1, 'Qué estudiar', 'Sistema de evaluación del curso y cómo se calcula el promedio final.',
     $txt$Este curso se evalúa con cuatro componentes:

PC1 (20%): práctica calificada de la unidad 1, en la semana 6.
PC2 (25%): práctica calificada de la unidad 2, en la semana 12.
PA (25%): participación en clase, promedio de las actividades de las sesiones 2, 5, 11 y 16.
EXFN (30%): examen final individual, en la semana 18.

Promedio final = 0.20 * PC1 + 0.25 * PC2 + 0.25 * PA + 0.30 * EXFN.

La nota mínima aprobatoria es 12. Si no rindes una práctica calificada, esa nota se reemplaza por la del examen final. El curso es teórico, presencial, con 2 horas semanales y 18 semanas.

En esta plataforma cada semana tiene dos clases: la primera presenta el tema y la segunda lo practica.$txt$, 1),
    (1, 1, 'Ejemplo ejecutable', 'El primer programa del curso: la fórmula del promedio final.',
     $txt$Algoritmo MiPrimerAlgoritmo
  Escribir "Principios de algoritmos - 100000I07N"
  Escribir "Evaluacion: PC1 20%, PC2 25%, PA 25%, Examen Final 30%"
  Escribir "Nota minima aprobatoria: 12"
FinAlgoritmo$txt$, 2),
    (1, 2, 'Qué estudiar', 'Qué es un algoritmo, qué características tiene y por qué importa en ingeniería.',
     $txt$Un algoritmo es una secuencia finita y ordenada de pasos que resuelve un problema. Todo algoritmo tiene tres partes:

Entradas: los datos que recibe.
Proceso: las operaciones que transforma esos datos.
Salidas: el resultado que entrega.

Características que debe cumplir: es finito (termina), definido (cada paso no es ambiguo), tiene entradas y salidas, y es eficaz (cada paso se puede ejecutar).

En ingeniería un algoritmo es el plano antes de la obra: si el plano está mal, el edificio está mal sin importar el material. Por eso primero se piensa el proceso y después se escribe el código.$txt$, 1),
    (1, 2, 'Ejemplo ejecutable', 'Un algoritmo mínimo con entrada, proceso y salida.',
     $txt$Algoritmo PromedioDeDosNotas
  Definir nota1, nota2, promedio Como Real
  nota1 <- 14
  nota2 <- 18
  promedio <- (nota1 + nota2) / 2
  Escribir "Promedio: ", promedio
FinAlgoritmo$txt$, 2),
    (2, 1, 'Qué estudiar', 'Proposiciones y los tres conectivos lógicos del sílabo.',
     $txt$Una proposición es un enunciado que se puede calificar como verdadero o falso, nunca ambas cosas. "La nota es 15" es una proposición; "estudia más" no lo es.

Clases de proposiciones: simples (una sola afirmación) y compuestas (dos o más unidas por conectivos).

Conectivos lógicos:
Conjunción: p Y q. Verdadera solo si ambas son verdaderas.
Disyunción: p O q. Verdadera si al menos una es verdadera.
Negación: NO p. Invierte el valor de verdad.

Estos conectivos vuelven después en las condiciones de los programas: una condición con Y exige que se cumplan las dos partes.$txt$, 1),
    (2, 1, 'Ejemplo ejecutable', 'Conectivos lógicos evaluados por el intérprete.',
     $txt$Algoritmo ConectivosLogicos
  Definir p, q Como Logico
  p <- Verdadero
  q <- Falso
  Escribir "p Y q = ", p Y q
  Escribir "p O q = ", p O q
  Escribir "NO p = ", NO p
FinAlgoritmo$txt$, 2),
    (2, 2, 'Reto', 'Participación en clase 1: aplicar lógica proposicional en un algoritmo.',
     $txt$Actividad de participación de la sesión 2.

Escribe un algoritmo que reciba la edad de una persona y muestre dos resultados: si es mayor de edad y si es adolescente (entre 13 y 17 años inclusive).

Usa operadores relacionales y lógicos. Prueba con varias entradas antes de darlo por terminado y verifica que la salida sea coherente con la proposición que escribiste.

Recuerda que esta actividad forma parte del promedio de participación en clase.$txt$, 2),
    (3, 1, 'Qué estudiar', 'Qué es el pseudocódigo, para qué sirve y qué reglas sigue.',
     $txt$El pseudocódigo es una forma de escribir un algoritmo con reglas cercanas al lenguaje natural y a la programación, sin depender de un lenguaje real. Su propósito es comunicar el proceso con precisión antes de programar.

Reglas y convenciones del curso:
Un algoritmo inicia con Algoritmo nombre y termina con FinAlgoritmo.
Cada instrucción va en su propia línea.
La indentación muestra qué instrucciones pertenecen a un bloque.
Los comentarios empiezan con //.
Las cadenas de texto van entre comillas dobles.
Los nombres de variables no llevan espacios ni tildes.

Este curso usa el perfil PSeInt: Algoritmo/FinAlgoritmo, Definir, Escribir, Leer, Si, Mientras, Para, Repetir y Segun.$txt$, 1),
    (3, 1, 'Ejemplo ejecutable', 'Las reglas del pseudocódigo aplicadas en un programa mínimo.',
     $txt$Algoritmo ReglasDelPseudocodigo
  // Un algoritmo inicia con Algoritmo y cierra con FinAlgoritmo
  Escribir "Cada instruccion va en su propia linea"
  Escribir "Los comentarios empiezan con dos barras"
FinAlgoritmo$txt$, 2),
    (3, 2, 'Qué estudiar', 'Tipos de datos básicos y para qué sirve cada uno.',
     $txt$Todo dato tiene un tipo, y el tipo decide qué operaciones tienen sentido.

Entero: números sin decimales. Edad, cantidad de alumnos, número de semana.
Real: números con decimales. Nota, precio, estatura.
Cadena: texto entre comillas. Nombre, correo, mensaje.
Logico: solo Verdadero o Falso. Aprobado, tieneBeca, esMayor.

Declarar una variable es anunciar su nombre y su tipo antes de usarla: Definir edad Como Entero.

Mezclar tipos produce errores de lógica: sumar un texto con un número no da un promedio, da un mensaje sin sentido.$txt$, 1),
    (3, 2, 'Ejemplo ejecutable', 'Los cuatro tipos de datos en un solo programa.',
     $txt$Algoritmo TiposDeDatos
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
FinAlgoritmo$txt$, 2),
    (4, 1, 'Qué estudiar', 'Cómo se declara, se asigna y se usa una variable.',
     $txt$Una variable es un espacio con nombre que guarda un valor que puede cambiar durante la ejecución.

Declaración: Definir total Como Real.
Asignación: total <- 0. El símbolo <- significa "guarda el resultado de la derecha en la variable de la izquierda".
Uso: Escribir total.

El orden importa: una variable debe tener valor antes de usarse. Si se lee una variable sin valor, el resultado no es confiable.

Una asignación no es una ecuación: en total <- total + 1 la variable aparece en los dos lados porque primero se calcula el lado derecho y después se guarda el resultado.$txt$, 1),
    (4, 2, 'Ejemplo ejecutable', 'Leer datos y calcular con variables.',
     $txt$Algoritmo AreaRectangulo
  Definir base, altura, area Como Real
  Escribir "Base:"
  Leer base
  Escribir "Altura:"
  Leer altura
  area <- base * altura
  Escribir "Area = ", area
FinAlgoritmo$txt$, 2),
    (5, 1, 'Qué estudiar', 'Símbolos y convenciones de los diagramas de flujo.',
     $txt$Un diagrama de flujo representa un algoritmo con figuras conectadas por flechas. Cada figura tiene un significado fijo:

Ovalo: inicio y fin del algoritmo.
Rectangulo: proceso, por ejemplo una asignación o un cálculo.
Rombo: decisión, con dos salidas (verdadero y falso).
Paralelogramo: entrada o salida de datos, equivalente a Leer o Escribir.

Las flechas indican el orden de ejecución. Todo diagrama empieza en el ovalo de inicio y termina en el de fin, y no debe quedar ninguna figura sin camino hacia el fin.

Un diagrama correcto se puede traducir línea por línea a pseudocódigo, y ese es el criterio para saber si está bien hecho.$txt$, 1),
    (5, 1, 'Ejemplo ejecutable', 'Del diagrama de flujo al pseudocódigo, figura por figura.',
     $txt$Algoritmo DiagramaASeudocodigo
  Definir monto, descuento, pago Como Real
  monto <- 200
  descuento <- monto * 0.10
  pago <- monto - descuento
  Escribir "Pago final: ", pago
FinAlgoritmo$txt$, 2),
    (5, 2, 'Reto', 'Participación en clase 2: diagrama de flujo para un problema común.',
     $txt$Actividad de participación de la sesión 5.

Dibuja el diagrama de flujo de un algoritmo que lea el monto de una compra y muestre el pago final, aplicando 10 por ciento de descuento cuando el monto supera 100.

Después escribe el pseudocódigo equivalente y ejecútalo en el editor con al menos dos entradas distintas: una que aplique descuento y otra que no.

El diagrama y el código deben coincidir: lo que aparece en el rombo debe ser exactamente la condición del Si.$txt$, 2),
    (6, 1, 'Qué estudiar', 'Repaso integrador de la unidad 1 antes de la evaluación.',
     $txt$La Práctica Calificada 1 evaluará la unidad de estructura secuencial completa:

Algoritmo: entradas, proceso, salidas y características.
Lógica proposicional y conectivos.
Pseudocódigo: reglas, tipos de datos, variables y asignación.
Diagramas de flujo: símbolos y su traducción a pseudocódigo.

Antes de rendir, verifica que puedes hacer sin ayuda: declarar variables de los cuatro tipos, usar Leer y Escribir, calcular un promedio y explicar por qué una asignación no es una ecuación.

Repasa tus errores de las prácticas anteriores: casi siempre vienen de usar una variable sin asignarle valor o de mezclar tipos.$txt$, 1),
    (6, 2, 'Reto', 'Práctica Calificada 1: evaluación individual de la unidad 1.',
     $txt$Práctica Calificada 1, semana 6. Peso: 20 por ciento del promedio final. Es individual.

Indicaciones generales de la evaluación:
Se trabaja en el editor de la plataforma y se entrega lo que se pide en el enunciado.
Cada entrega guarda fecha y hora automáticamente.
Durante la evaluación el tutor está deshabilitado: el examen se resuelve sin asistencia.
La entrega se califica con la rúbrica publicada por el docente.

Temas incluidos: algoritmo y sus partes, proposiciones y conectivos, pseudocódigo, tipos de datos, variables y diagramas de flujo.$txt$, 2),
    (7, 1, 'Qué estudiar', 'La estructura condicional simple y los operadores relacionales.',
     $txt$Una condicional toma una decisión: ejecuta un bloque solo si una condición es verdadera.

Si nota >= 12 Entonces
  Escribir "Aprobado"
FinSi

Operadores relacionales: = igual, <> distinto, < menor, > mayor, <= menor o igual, >= mayor o igual. Comparan dos valores y devuelven Verdadero o Falso.

La condición va entre la palabra Si y Entonces, y el bloque termina en FinSi. Si la condición es falsa, el bloque se salta completo y el programa continúa.

Error frecuente: comparar con = como si fuera una asignación. Asignar cambia el valor; comparar solo pregunta.$txt$, 1),
    (7, 1, 'Ejemplo ejecutable', 'Condicional simple que lee la nota y decide.',
     $txt$Algoritmo AprobadoDesaprobado
  Definir nota Como Real
  Leer nota
  Si nota >= 12 Entonces
    Escribir "Aprobado"
  FinSi
FinAlgoritmo$txt$, 2),
    (7, 2, 'Qué estudiar', 'Operadores lógicos dentro de una condición.',
     $txt$Los conectivos de la unidad 1 vuelven aquí como operadores lógicos:

Y: la condición compuesta es verdadera solo si ambas partes lo son.
O: es verdadera si al menos una parte lo es.
NO: invierte la condición.

Ejemplo: Si promedio >= 16 Y ingreso < 1000 Entonces.

Conviene escribir cada parte de la condición por separado y probarla con datos reales antes de unirlas. Una condición larga sin paréntesis es la causa más común de decisiones equivocadas.

Los paréntesis permiten agrupar: Si (nota >= 12 Y asistencia > 70) O recuperacion Entonces.$txt$, 1),
    (7, 2, 'Ejemplo ejecutable', 'Condicional simple con operadores relacionales y lógicos.',
     $txt$Algoritmo Becable
  Definir promedio, ingreso Como Real
  Leer promedio
  Leer ingreso
  Si promedio >= 16 Y ingreso < 1000 Entonces
    Escribir "Beca completa"
  FinSi
  Escribir "Fin del proceso"
FinAlgoritmo$txt$, 2),
    (8, 1, 'Qué estudiar', 'La condicional doble: dos caminos posibles.',
     $txt$La condicional doble elige entre dos bloques: uno cuando la condición es verdadera y otro cuando es falsa.

Si nota >= 12 Entonces
  Escribir "Aprobado"
SiNo
  Escribir "Desaprobado"
FinSi

El bloque SiNo no lleva condición: se ejecuta exactamente cuando la primera no se cumplió. Solo uno de los dos bloques se ejecuta, nunca los dos.

La doble se usa cuando hay una respuesta para cada caso. Si el caso falso no necesita hacer nada, basta la simple.

En un diagrama de flujo corresponde al rombo con dos flechas: una hacia el bloque verdadero y otra hacia el falso, que se vuelven a unir después del FinSi.$txt$, 1),
    (8, 2, 'Ejemplo ejecutable', 'Condicional doble con entrada del usuario.',
     $txt$Algoritmo DescuentoPorMonto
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
FinAlgoritmo$txt$, 2),
    (9, 1, 'Qué estudiar', 'Condicionales anidadas: decidir dentro de una decisión.',
     $txt$Una condicional anidada es una condicional dentro de otra. Sirve para clasificar en más de dos casos.

Si nota >= 17 Entonces
  Escribir "Excelente"
SiNo
  Si nota >= 12 Entonces
    Escribir "Aprobado"
  SiNo
    Escribir "Desaprobado"
  FinSi
FinSi

Cada FinSi cierra su propio Si. Si se olvida uno, el programa no cierra correctamente.

El orden de las condiciones es parte del razonamiento: se pregunta primero por el caso más exigente y se va bajando. Si se invierte el orden, los casos se solapan y la clasificación es incorrecta.

Alternativa: cuando los rangos son muchos, la condicional múltiple evita el anidamiento profundo.$txt$, 1),
    (9, 2, 'Ejemplo ejecutable', 'Clasificación por rangos con anidamiento.',
     $txt$Algoritmo ClasificarNota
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
FinAlgoritmo$txt$, 2),
    (10, 1, 'Qué estudiar', 'La condicional múltiple: varios casos para un mismo valor.',
     $txt$La condicional múltiple compara una expresión con varios valores posibles y ejecuta el bloque del caso que coincide.

Segun dia Hacer
  Caso 1:
    Escribir "Lunes"
  Caso 2:
    Escribir "Martes"
  De Otro Modo:
    Escribir "Otro dia"
FinSegun

De Otro Modo es el caso que se ejecuta cuando ninguno coincide; equivale al SiNo de la doble.

Solo un caso se ejecuta. Si dos casos tienen el mismo valor, el programa queda ambiguo: es un error de diseño.

Conviene usarla cuando la decisión depende de un valor discreto (un menú, un código, un día). Si hay rangos, la anidada o una cadena de comparaciones se entiende mejor.$txt$, 1),
    (10, 2, 'Ejemplo ejecutable', 'Menú con condicional múltiple.',
     $txt$Algoritmo MenuOperaciones
  Definir opcion, a, b Como Entero
  Leer opcion
  Leer a
  Leer b
  Segun opcion Hacer
    Caso 1:
      Escribir "Suma: ", a + b
    Caso 2:
      Escribir "Resta: ", a - b
    Caso 3:
      Escribir "Producto: ", a * b
    De Otro Modo:
      Escribir "Opcion no valida"
  FinSegun
FinAlgoritmo$txt$, 2),
    (11, 1, 'Qué estudiar', 'Integrar condicionales con entradas y validaciones.',
     $txt$Un caso integrador combina lo aprendido: leer datos, validarlos y clasificar.

Estrategia recomendada:
1. Escribe las entradas que necesitas y léelas.
2. Valida los datos antes de decidir (por ejemplo, una nota fuera de 0 a 20).
3. Ordena las condiciones del caso más exigente al más simple.
4. Prueba con los extremos: el mínimo, el máximo y un valor intermedio.

Validar primero evita decisiones sin sentido: si la nota ingresada es 25, cualquier clasificación es basura aunque el código se ejecute sin error.$txt$, 1),
    (11, 2, 'Reto', 'Participación en clase 3: estructuras condicionales.',
     $txt$Actividad de participación de la sesión 11.

Escribe un algoritmo que reciba la nota de un alumno y su porcentaje de asistencia, y muestre su situación final:
Aprobado: nota mayor o igual a 12 y asistencia mayor o igual a 70.
Aprobado con observación: nota mayor o igual a 12 pero asistencia menor a 70.
Desaprobado: nota menor a 12.
Nota inválida: la nota no está entre 0 y 20.

Valida la nota antes de clasificar y prueba con al menos cuatro entradas distintas. Esta actividad forma parte del promedio de participación en clase.$txt$, 2),
    (12, 1, 'Qué estudiar', 'Repaso integrador de la unidad 2 antes de la evaluación.',
     $txt$La Práctica Calificada 2 evaluará las estructuras condicionales:

Condicional simple, doble, anidada y múltiple.
Operadores relacionales y lógicos.
Orden correcto de las condiciones.
Traducción entre diagrama de flujo y pseudocódigo.

Antes de rendir, verifica que puedes resolver sin ayuda una clasificación con al menos tres rangos y que sabes explicar cuándo conviene Segun en lugar de anidar Si.$txt$, 1),
    (12, 2, 'Reto', 'Práctica Calificada 2: evaluación individual de la unidad 2.',
     $txt$Práctica Calificada 2, semana 12. Peso: 25 por ciento del promedio final. Es individual.

Indicaciones generales de la evaluación:
Se resuelve en el editor y se entrega en la plataforma.
La entrega guarda fecha y hora automáticamente.
Durante la evaluación el tutor está deshabilitado.
La entrega se califica con la rúbrica publicada por el docente.

Temas incluidos: condicional simple, doble, anidada y múltiple, operadores relacionales y lógicos, y validación de entradas.$txt$, 2),
    (13, 1, 'Qué estudiar', 'La estructura repetitiva con contador (Para).',
     $txt$La estructura Para repite un bloque un número conocido de veces, usando una variable contadora.

Para i <- 1 Hasta 5 Hacer
  Escribir i
FinPara

El contador i toma los valores 1, 2, 3, 4 y 5. Al terminar, el programa continúa después del FinPara.

Con Paso cambia el incremento: Para i <- 10 Hasta 1 Con Paso -1 Hacer cuenta hacia atrás.

Se usa cuando se sabe cuántas vueltas hay: recorrer del 1 al 18, calcular la tabla de multiplicar, sumar los primeros n números.

Error frecuente: modificar el contador dentro del bloque. El contador lo controla la estructura, no el cuerpo.$txt$, 1),
    (13, 2, 'Ejemplo ejecutable', 'Tabla de multiplicar con Para.',
     $txt$Algoritmo TablaDelTres
  Definir i Como Entero
  Para i <- 1 Hasta 5 Hacer
    Escribir "3 x ", i, " = ", 3 * i
  FinPara
FinAlgoritmo$txt$, 2),
    (14, 1, 'Qué estudiar', 'La estructura repetitiva con condición inicial (Mientras).',
     $txt$La estructura Mientras repite un bloque mientras una condición sea verdadera. La condición se evalúa antes de cada vuelta.

Mientras contador < 5 Hacer
  contador <- contador + 1
  Escribir contador
FinMientras

Si la condición es falsa al inicio, el bloque no se ejecuta ninguna vez.

Se usa cuando no se sabe cuántas vueltas habrá: sumar hasta que el usuario ingrese 0, procesar entradas hasta que se acaben.

Dos reglas para no colgarse:
1. Algo dentro del bloque debe cambiar el valor de la condición.
2. Ese cambio debe acercar la condición a falso.

Un Mientras cuya condición nunca cambia produce un ciclo infinito.$txt$, 1),
    (14, 2, 'Ejemplo ejecutable', 'Sumar valores hasta que la entrada sea cero.',
     $txt$Algoritmo SumarHastaCero
  Definir valor, suma Como Real
  suma <- 0
  Leer valor
  Mientras valor <> 0 Hacer
    suma <- suma + valor
    Leer valor
  FinMientras
  Escribir "Suma total: ", suma
FinAlgoritmo$txt$, 2),
    (15, 1, 'Qué estudiar', 'La estructura repetitiva con condición final (Repetir - Hasta Que).',
     $txt$La estructura Repetir ejecuta el bloque y recién al final evalúa la condición. Por eso siempre se ejecuta al menos una vez.

Repetir
  Leer nota
Hasta Que nota >= 0 Y nota <= 20

Se usa cuando hay que pedir un dato al menos una vez y repetir solo si es inválido. Es la estructura natural para validar entradas.

Diferencia clave con Mientras: Mientras puede ejecutarse cero veces; Repetir, nunca menos de una.

La condición del Hasta Que expresa cuándo detenerse, es decir, la condición válida. Es lo contrario de Mientras, que expresa cuándo continuar: por eso la misma condición se escribe negada.$txt$, 1),
    (15, 2, 'Ejemplo ejecutable', 'Validar una nota entre 0 y 20 con Repetir.',
     $txt$Algoritmo ValidarNota
  Definir nota Como Real
  Repetir
    Escribir "Ingresa la nota entre 0 y 20:"
    Leer nota
  Hasta Que nota >= 0 Y nota <= 20
  Escribir "Nota registrada: ", nota
FinAlgoritmo$txt$, 2),
    (16, 1, 'Qué estudiar', 'Integrar estructuras repetitivas.',
     $txt$Un caso integrador combina repetición con condiciones y acumuladores.

Patrones útiles:
Contador: empieza en 0 y aumenta de uno en uno. Cuenta cuántos casos hubo.
Acumulador: empieza en 0 y suma valores. Calcula un total.
Bandera: empieza en Falso y cambia a Verdadero cuando ocurre algo. Recuerda si algo pasó.
Máximo y mínimo: guardan el mejor valor visto hasta ahora.

Elegir bien la estructura es parte de la solución: Para si sabes cuántas vueltas, Mientras si no lo sabes, Repetir si hay que ejecutar al menos una vez.$txt$, 1),
    (16, 2, 'Reto', 'Participación en clase 4 y promedio de Participación en clase (PA).',
     $txt$Actividad de participación de la sesión 16. Junto con las actividades de las sesiones 2, 5 y 11 forma el componente PA, que pesa 25 por ciento del promedio final.

Escribe un algoritmo que lea notas hasta que se ingrese -1 y muestre: cuántas notas válidas se registraron, el promedio de las notas aprobadas y cuántas quedaron desaprobadas.

Condiciones: ignora valores fuera del rango 0 a 20, no cuentes el -1 como nota y controla el caso en que no se registre ninguna nota válida.

Prueba con tres secuencias distintas antes de entregar.$txt$, 2),
    (17, 1, 'Qué estudiar', 'Repaso general de las tres unidades.',
     $txt$El taller de repaso cubre todo el curso:

Unidad 1: algoritmo, lógica proposicional, pseudocódigo, tipos de datos, variables y diagramas de flujo.
Unidad 2: condicional simple, doble, anidada y múltiple.
Unidad 3: repetitivas Para, Mientras y Repetir.

Antes del examen final, asegúrate de poder resolver sin ayuda: leer entradas, validarlas, clasificar con condicionales y acumular con bucles. Casi todos los ejercicios del examen combinan esas tres cosas.

Repasa también la sintaxis: un bloque sin cerrar es el error más costoso en un examen con tiempo limitado.$txt$, 1),
    (17, 2, 'Reto', 'Simulacro de examen final.',
     $txt$Simulacro del examen final.

Escribe un algoritmo que registre las notas de un grupo de alumnos hasta que se ingrese -1 y muestre:
El promedio del grupo, considerando solo notas válidas entre 0 y 20.
La cantidad de aprobados y desaprobados, con nota mínima 12.
La nota más alta, sin usar funciones externas.

Requisitos: valida cada nota antes de acumularla, controla el caso sin datos y cierra todos los bloques.

Ejecútalo con al menos dos secuencias de entrada antes de comparar con la solución del docente.$txt$, 2),
    (18, 1, 'Qué estudiar', 'Consolidación antes del examen final.',
     $txt$El Examen Final es individual, pesa 30 por ciento del promedio final y abarca todos los temas del curso.

Qué se evalúa:
Traducir un enunciado a un algoritmo con entradas, proceso y salidas.
Elegir la estructura correcta: secuencial, condicional o repetitiva.
Escribir pseudocódigo sin errores de sintaxis y con bloques cerrados.
Validar entradas y tratar casos límite.

Estrategia para el examen: primero escribe la lógica en papel, después pasa al editor, ejecuta con un caso simple y recién entonces prueba los extremos. Si no rindes el examen final, existe una única evaluación de rezagado que lo reemplaza.$txt$, 1),
    (18, 2, 'Reto', 'Examen Final: evaluación individual del curso.',
     $txt$Examen Final, semana 18. Peso: 30 por ciento del promedio final. Es individual y abarca las tres unidades.

Indicaciones:
Se resuelve en el editor de la plataforma y se entrega dentro de la ventana del examen.
La entrega guarda fecha y hora automáticamente.
Durante el examen el tutor está deshabilitado.
La entrega se califica con la rúbrica publicada por el docente.

Antes de entregar, ejecuta tu solución con los datos de prueba del enunciado y verifica que el resultado coincida con lo esperado.$txt$, 2),
    (2, 2, 'Qué estudiar', 'Cómo llevar una proposición a una condición de programa.',
     $txt$Actividad de participación de la sesión 2. Antes de escribir el algoritmo, repasa lo necesario.

Toda condición de un programa es una proposición que se evalúa como Verdadero o Falso. Por eso los conectivos de esta semana reaparecen en cada Si y cada Mientras del curso.

Cómo prepararte:
1. Escribe en papel la proposición que quieres evaluar, por ejemplo "la persona es adolescente".
2. Traduce cada parte a una comparación con operadores relacionales: edad >= 13, edad <= 17.
3. Une las partes con el conectivo que corresponda: Y si deben cumplirse ambas, O si basta una.
4. Prueba la condición con tres valores: uno que cumpla, uno que no y uno en el borde.

Una proposición mal escrita produce un programa que compila pero decide mal.$txt$, 1),
    (5, 2, 'Qué estudiar', 'Checklist para pasar del diagrama de flujo al pseudocódigo.',
     $txt$Actividad de participación de la sesión 5. Antes de dibujar, ten claro el criterio de corrección.

Cada figura del diagrama tiene una traducción directa:
Ovalo de inicio y fin: Algoritmo y FinAlgoritmo.
Paralelogramo: Leer o Escribir.
Rectangulo: una asignación o un cálculo.
Rombo: una condicional, y cada salida es una rama del Si.

Checklist antes de entregar:
El diagrama empieza en el ovalo de inicio y termina en el de fin.
Toda figura tiene camino hacia el fin.
Cada rombo tiene exactamente dos salidas rotuladas.
Cada símbolo del diagrama aparece en el pseudocódigo y viceversa.

Si el diagrama y el código no coinciden, el error está en el diagrama: el código es el que se ejecuta.$txt$, 1),
    (11, 2, 'Qué estudiar', 'Checklist antes de entregar una clasificación.',
     $txt$Actividad de participación de la sesión 11. Revisa esta lista antes de entregar.

1. Lee todas las entradas antes de decidir.
2. Valida los rangos: una nota fuera de 0 a 20 invalida cualquier clasificación.
3. Ordena las condiciones del caso más exigente al más simple, o los casos se solapan.
4. Cierra cada Si con su FinSi en el mismo nivel de indentación.
5. Prueba los bordes: el mínimo, el máximo y un valor intermedio de cada rango.
6. Ejecuta el programa y compara la salida con lo que esperabas antes de ejecutarlo.

Un programa que corre sin errores no es lo mismo que un programa correcto.$txt$, 1),
    (16, 2, 'Qué estudiar', 'Cómo se evalúa la Participación en clase (PA).',
     $txt$El componente PA pesa 25 por ciento del promedio final y es el promedio de las actividades de las sesiones 2, 5, 11 y 16.

Qué se observa en cada actividad:
Que el algoritmo resuelva lo que el enunciado pide, no otra cosa.
Que valide las entradas antes de decidir.
Que use la estructura adecuada: condicional para decidir, repetitiva para iterar.
Que se pueda leer: nombres claros, bloques indentados y cerrados.

Cómo preparar esta última actividad:
Revisa las tres entregas anteriores y corrige el error que más se repitió.
Escribe el algoritmo en papel antes de pasarlo al editor.
Prueba con datos extremos: sin datos, un solo dato y muchos datos.

Si no participas en una sesión, esa nota se pierde: no hay recuperación de PA.$txt$, 1),
    (6, 2, 'Qué estudiar', 'Cómo se califica la Práctica Calificada 1.',
     $txt$PC1 se rinde en la segunda clase de la semana 6, es individual y pesa 20 por ciento del promedio final.

Qué se califica:
Corrección del algoritmo: produce lo que el enunciado pide.
Uso correcto de tipos de datos y declaración de variables.
Claridad: nombres, indentación y bloques cerrados.
Ejecución: el programa corre con los datos de prueba del enunciado.

Reglas de la evaluación:
El tutor está deshabilitado durante la práctica: se resuelve sin asistencia.
Cada entrega guarda fecha y hora en la plataforma.
No se aceptan entregas fuera de la ventana de la evaluación.
Si no rindes la práctica, su nota se reemplaza por la del examen final.$txt$, 1),
    (12, 2, 'Qué estudiar', 'Cómo se califica la Práctica Calificada 2.',
     $txt$PC2 se rinde en la segunda clase de la semana 12, es individual y pesa 25 por ciento del promedio final.

Qué se califica:
Elección correcta de la estructura: simple, doble, anidada o múltiple.
Orden de las condiciones y cobertura de todos los casos.
Validación de las entradas antes de clasificar.
Ejecución del programa con los datos de prueba del enunciado.

Reglas de la evaluación:
El tutor está deshabilitado durante la práctica.
Cada entrega guarda fecha y hora en la plataforma.
No se aceptan entregas fuera de la ventana de la evaluación.
Si no rindes la práctica, su nota se reemplaza por la del examen final.$txt$, 1),
    (18, 2, 'Qué estudiar', 'Cómo se califica el Examen Final.',
     $txt$EXFN se rinde en la segunda clase de la semana 18, es individual y pesa 30 por ciento del promedio final.

Qué se califica:
Traducción del enunciado a un algoritmo con entradas, proceso y salidas.
Elección de la estructura correcta y cierre de todos los bloques.
Validación de entradas y tratamiento de casos límite.
Resultado correcto con los datos de prueba del enunciado.

Reglas de la evaluación:
El tutor está deshabilitado durante el examen.
Cada entrega guarda fecha y hora en la plataforma.
Existe una única evaluación de rezagado que reemplaza al examen no rendido.

Antes de entregar, ejecuta tu solución con los datos del enunciado y compárala con lo esperado.$txt$, 1),
    (17, 2, 'Qué estudiar', 'Cómo aprovechar el simulacro.',
     $txt$El simulacro no tiene nota: sirve para medir en qué fallas antes del examen final.

Cómo usarlo:
Resuélvelo con tiempo, sin consultar apuntes: dos horas para un examen de tres preguntas es una buena referencia.
Escribe primero la lógica en papel y después pásala al editor.
Ejecuta con un caso simple y luego con los extremos.
Anota cada error y clasifícalo: sintaxis, lógica o validación.

Al terminar, compara tu solución con la del docente y corrige los tres errores más frecuentes antes de la semana 18.$txt$, 1),
    (4, 1, 'Ejemplo ejecutable', 'Intercambiar dos variables y acumular con una temporal.',
     $txt$Algoritmo IntercambioYAcumulador
  Definir a, b, temporal Como Entero
  a <- 5
  b <- 9
  Escribir "Antes: a=", a, " b=", b
  temporal <- a
  a <- b
  b <- temporal
  Escribir "Despues: a=", a, " b=", b
  temporal <- 0
  temporal <- temporal + 10
  temporal <- temporal + 5
  Escribir "Acumulado: ", temporal
FinAlgoritmo$txt$, 2),
    (6, 1, 'Ejemplo ejecutable', 'Repaso de la unidad 1 en un solo programa secuencial.',
     $txt$Algoritmo RepasoUnidad1
  Definir alumno Como Cadena
  Definir practica, examen, promedio Como Real
  alumno <- "Valeria"
  practica <- 16
  examen <- 12
  promedio <- practica * 0.4 + examen * 0.6
  Escribir "Alumno: ", alumno
  Escribir "Promedio ponderado: ", promedio
  Escribir "Fin del repaso"
FinAlgoritmo$txt$, 2),
    (8, 1, 'Ejemplo ejecutable', 'Condicional doble para decidir par o impar.',
     $txt$Algoritmo ParImpar
  Definir numero Como Entero
  Leer numero
  Si numero % 2 = 0 Entonces
    Escribir "Par"
  SiNo
    Escribir "Impar"
  FinSi
FinAlgoritmo$txt$, 2),
    (9, 1, 'Ejemplo ejecutable', 'Clasificación en cuatro etapas con anidamiento.',
     $txt$Algoritmo EtapaDeVida
  Definir edad Como Entero
  Leer edad
  Si edad < 13 Entonces
    Escribir "Nino"
  SiNo
    Si edad < 18 Entonces
      Escribir "Adolescente"
    SiNo
      Si edad < 65 Entonces
        Escribir "Adulto"
      SiNo
        Escribir "Adulto mayor"
      FinSi
    FinSi
  FinSi
FinAlgoritmo$txt$, 2),
    (10, 1, 'Ejemplo ejecutable', 'Días de la semana con condicional múltiple.',
     $txt$Algoritmo DiaDeLaSemana
  Definir dia Como Entero
  Leer dia
  Segun dia Hacer
    Caso 1:
      Escribir "Lunes"
    Caso 2:
      Escribir "Martes"
    Caso 3:
      Escribir "Miercoles"
    Caso 6, 7:
      Escribir "Fin de semana"
    De Otro Modo:
      Escribir "Dia no valido"
  FinSegun
FinAlgoritmo$txt$, 2),
    (11, 1, 'Ejemplo ejecutable', 'Validar y clasificar en un solo algoritmo.',
     $txt$Algoritmo SituacionAlumno
  Definir nota, asistencia Como Real
  Leer nota
  Leer asistencia
  Si nota < 0 O nota > 20 Entonces
    Escribir "Nota invalida"
  SiNo
    Si nota >= 12 Y asistencia >= 70 Entonces
      Escribir "Aprobado"
    SiNo
      Si nota >= 12 Entonces
        Escribir "Aprobado con observacion"
      SiNo
        Escribir "Desaprobado"
      FinSi
    FinSi
  FinSi
FinAlgoritmo$txt$, 2),
    (12, 1, 'Ejemplo ejecutable', 'Tres rangos de edad con condicionales anidadas.',
     $txt$Algoritmo TarifaDeTransporte
  Definir edad Como Entero
  Leer edad
  Si edad < 5 Entonces
    Escribir "Gratis"
  SiNo
    Si edad < 18 Entonces
      Escribir "Tarifa escolar"
    SiNo
      Escribir "Tarifa general"
    FinSi
  FinSi
FinAlgoritmo$txt$, 2),
    (13, 1, 'Ejemplo ejecutable', 'Sumar los primeros números con Para.',
     $txt$Algoritmo SumaPrimeros
  Definir n, i, suma Como Entero
  Leer n
  suma <- 0
  Para i <- 1 Hasta n Hacer
    suma <- suma + i
  FinPara
  Escribir "Suma: ", suma
FinAlgoritmo$txt$, 2),
    (14, 1, 'Ejemplo ejecutable', 'Promedio de valores leídos hasta ingresar cero.',
     $txt$Algoritmo PromedioHastaCero
  Definir valor, suma, cantidad Como Real
  suma <- 0
  cantidad <- 0
  Leer valor
  Mientras valor <> 0 Hacer
    suma <- suma + valor
    cantidad <- cantidad + 1
    Leer valor
  FinMientras
  Si cantidad > 0 Entonces
    Escribir "Promedio: ", suma / cantidad
  SiNo
    Escribir "Sin datos"
  FinSi
FinAlgoritmo$txt$, 2),
    (15, 1, 'Ejemplo ejecutable', 'Pedir una opción válida con Repetir.',
     $txt$Algoritmo OpcionValida
  Definir opcion Como Entero
  Repetir
    Escribir "1. Continuar  2. Salir"
    Leer opcion
  Hasta Que opcion = 1 O opcion = 2
  Escribir "Opcion elegida: ", opcion
FinAlgoritmo$txt$, 2),
    (16, 1, 'Ejemplo ejecutable', 'Máximo y acumulador sobre notas válidas.',
     $txt$Algoritmo NotaMaxima
  Definir nota, maxima, cantidad Como Real
  maxima <- -1
  cantidad <- 0
  Leer nota
  Mientras nota <> -1 Hacer
    Si nota >= 0 Y nota <= 20 Entonces
      cantidad <- cantidad + 1
      Si nota > maxima Entonces
        maxima <- nota
      FinSi
    FinSi
    Leer nota
  FinMientras
  Si cantidad > 0 Entonces
    Escribir "Nota mas alta: ", maxima
  SiNo
    Escribir "Sin notas validas"
  FinSi
FinAlgoritmo$txt$, 2),
    (17, 1, 'Ejemplo ejecutable', 'Repaso general: repetitiva, condicional y contador.',
     $txt$Algoritmo ContarAprobados
  Definir i, nota, aprobados Como Entero
  aprobados <- 0
  Para i <- 1 Hasta 3 Hacer
    Leer nota
    Si nota >= 12 Entonces
      aprobados <- aprobados + 1
    FinSi
  FinPara
  Escribir "Aprobados: ", aprobados, " de 3"
FinAlgoritmo$txt$, 2),
    (18, 1, 'Ejemplo ejecutable', 'Promedio final con los pesos del sílabo.',
     $txt$Algoritmo PromedioFinal
  Definir pc1, pc2, pa, exfn, promedio Como Real
  Leer pc1
  Leer pc2
  Leer pa
  Leer exfn
  promedio <- pc1 * 0.20 + pc2 * 0.25 + pa * 0.25 + exfn * 0.30
  Escribir "Promedio final: ", promedio
  Si promedio >= 12 Entonces
    Escribir "Aprobado"
  SiNo
    Escribir "Desaprobado"
  FinSi
FinAlgoritmo$txt$, 2),
    (4, 2, 'Qué estudiar', 'Promedio ponderado con tres notas.',
     $txt$El promedio ponderado suma cada nota multiplicada por su peso. Los pesos deben sumar 1: 0.20 + 0.30 + 0.50 = 1. Usa variables reales para conservar decimales y separa la lectura, el cálculo y la salida.

Actividad de práctica de la sesión 4.

Escribe un algoritmo que lea tres notas y muestre su promedio ponderado: la primera vale 20 por ciento, la segunda 30 por ciento y la tercera 50 por ciento.

Requisitos:
Declara las cuatro variables con su tipo antes de usarlas.
Muestra el promedio con dos decimales como máximo.
Ejecútalo con dos ternas distintas y verifica el resultado a mano.

Recuerda que una asignación no es una ecuación: calcula primero el lado derecho y después guarda el resultado.$txt$, 1),
    (8, 2, 'Qué estudiar', 'Mayoría de edad con una sola condicional doble.',
     $txt$La condicional doble Si/SiNo elige exactamente uno de dos caminos. La condición edad >= 18 incluye el límite de 18 en el primer camino; el segundo cubre todos los valores restantes. Ambos caminos vuelven a unirse después de FinSi.

Actividad de práctica de la sesión 8.

Escribe un algoritmo que lea la edad de una persona y muestre "Mayor de edad" si tiene 18 años o más, o "Menor de edad" en caso contrario.

Requisitos:
Usa una sola condicional doble, sin condicionales anidadas.
Prueba con los bordes: 17, 18 y 19.
Dibuja el rombo de decisión del diagrama de flujo equivalente.$txt$, 1),
    (9, 2, 'Qué estudiar', 'Clasificar el monto de una compra en tres rangos.',
     $txt$Las condicionales anidadas clasifican valores en más de dos rangos. Cada comparación debe dejar claro si incluye sus límites. Evaluar primero monto < 50 y después monto <= 200 evita huecos y solapamientos entre las tres categorías.

Actividad de práctica de la sesión 9.

Escribe un algoritmo que lea el monto de una compra y muestre su categoría:
Menos de 50: "Compra menor".
Entre 50 y 200 inclusive: "Compra media".
Más de 200: "Compra mayor".

Requisitos:
Resuelve con condicionales anidadas, no con Segun.
Ordena las condiciones del rango más exigente al más simple.
Prueba con 49, 50, 200 y 201 para comprobar los bordes.$txt$, 1),
    (10, 2, 'Qué estudiar', 'Menú de tres opciones resuelto con Segun.',
     $txt$Segun compara una expresión discreta con varios casos. Solo se ejecuta el caso correspondiente a la opción elegida. De Otro Modo cubre los valores no previstos y evita que una entrada inválida termine sin respuesta.

Actividad de práctica de la sesión 10.

Escribe un algoritmo que muestre un menú de tres opciones (1: saludar, 2: mostrar el nombre del curso, 3: despedirse) y ejecute la opción elegida.

Requisitos:
Usa Segun con un Caso por opción y un De Otro Modo para las opciones inválidas.
No repitas el Escribir del menú dentro de cada caso.
Prueba con una opción válida y con una fuera de rango.$txt$, 1),
    (13, 2, 'Qué estudiar', 'Tabla de multiplicar de un número leído.',
     $txt$Para se usa cuando conocemos cuántas repeticiones ejecutar. El contador recorre los valores desde el inicio hasta el límite, ambos incluidos. Para i <- 1 Hasta 10 ejecuta diez iteraciones; la propia estructura actualiza i.

Actividad de práctica de la sesión 13.

Escribe un algoritmo que lea un número entero y muestre su tabla de multiplicar del 1 al 10.

Requisitos:
Usa un solo Para; no repitas la instrucción diez veces.
No modifiques la variable contadora dentro del bloque.
Ejecútalo con dos números distintos y compara con la tabla escrita a mano.$txt$, 1),
    (14, 2, 'Qué estudiar', 'Contar positivos y negativos hasta ingresar cero.',
     $txt$Mientras evalúa su condición antes de cada iteración: puede ejecutar cero veces. Un valor centinela, como 0, indica cuándo detenerse y no se procesa como dato. Lee antes del bucle y vuelve a leer dentro para que la condición pueda cambiar.

Actividad de práctica de la sesión 14.

Escribe un algoritmo que lea números hasta que se ingrese 0 y muestre cuántos fueron positivos y cuántos negativos.

Requisitos:
Usa Mientras con la condición que expresa cuándo continuar.
Controla el caso en que el primer valor sea 0.
Verifica que el bloque cambia algo que afecta la condición: si no, el ciclo no termina.$txt$, 1),
    (15, 2, 'Qué estudiar', 'Validar un código de tres cifras con Repetir.',
     $txt$Repetir evalúa la condición al final, por lo que ejecuta el bloque al menos una vez. Hasta Que expresa la condición para terminar, no para continuar. Para validar un código de tres cifras, combina codigo >= 100 Y codigo <= 999.

Actividad de práctica de la sesión 15.

Escribe un algoritmo que pida un código de producto hasta que el valor ingresado esté entre 100 y 999 inclusive, y después lo muestre.

Requisitos:
Usa Repetir porque el dato debe pedirse al menos una vez.
La condición del Hasta Que expresa cuándo el valor es válido.
Prueba con 99, 1000 y 250 para comprobar los bordes.$txt$, 1)
) AS m(semana, orden_clase, titulo, resumen, cuerpo, orden)
  ON m.semana = c.semana_numero AND m.orden_clase = c.orden
ORDER BY 1, 2, 6;

-- ---------------------------------------------------------------------
-- Actividades (prácticas, tareas y exámenes)
-- ---------------------------------------------------------------------
INSERT INTO actividades
    (id, tipo, estado, titulo, seccion_id, instrucciones,
     ventana_inicio, ventana_fin, duracion_min, creado_por, creado_en, actualizado_en)
VALUES
    (1, 'practica', 'publicada', 'Práctica libre: promedios', 1,
     'Lee 3 notas y escribe el promedio. Usa Escribir y Leer.',
     '2026-10-01 00:00:00-05', '2026-12-31 23:59:59-05', NULL, 1,
     '2026-09-28 10:00:00-05', '2026-09-28 10:00:00-05'),

    (2, 'tarea', 'publicada', 'Tarea 1: condicionales', 1,
     'Determina si un número es par o impar y repórtalo con Escribir.',
     '2026-10-06 00:00:00-05', '2026-10-20 23:59:59-05', 60, 1,
     '2026-10-01 09:00:00-05', '2026-10-01 09:00:00-05'),

    (3, 'examen', 'publicada', 'Examen parcial: secuencias + condicionales', 1,
     'Sin tutor. El editor registra la entrega y las incidencias de visibilidad.',
     '2026-10-13 14:00:00-05', '2026-10-13 16:00:00-05', 90, 1,
     '2026-10-05 08:30:00-05', '2026-10-05 08:30:00-05'),

    (4, 'tarea', 'publicada', 'Tarea 1: condicionales (sección B2)', 2,
     'Determina si un número es par o impar y repórtalo con Escribir.',
     '2026-10-07 00:00:00-05', '2026-10-21 23:59:59-05', 60, 1,
     '2026-10-01 09:10:00-05', '2026-10-01 09:10:00-05'),

    (5, 'examen', 'cerrada', 'Examen parcial B2', 2,
     'Sin tutor. El editor registra la entrega y las incidencias de visibilidad.',
     '2026-10-14 19:00:00-05', '2026-10-14 21:00:00-05', 90, 1,
     '2026-10-05 08:40:00-05', '2026-10-14 21:00:00-05'),

    (6, 'tarea', 'publicada', 'Tarea 3: subalgoritmos', 1,
     'Escribe una función que reciba dos números y devuelva el mayor. Sin rúbrica: nota directa 0-20.',
     '2026-10-15 00:00:00-05', '2026-10-29 23:59:59-05', NULL, 1,
     '2026-10-10 11:00:00-05', '2026-10-10 11:00:00-05'),

    (7, 'tarea', 'borrador', 'Tarea 4: bucles', 1,
     'Suma los primeros N números con un bucle Para.',
     '2026-11-03 00:00:00-05', '2026-11-17 23:59:59-05', 45, 1,
     '2026-10-20 16:00:00-05', '2026-10-20 16:00:00-05');

-- ---------------------------------------------------------------------
-- Rúbricas (20 puntos por actividad)
-- ---------------------------------------------------------------------
INSERT INTO rubrica_criterios (id, actividad_id, nombre, descripcion, max_puntos, orden) VALUES
    (1,  1, 'Entradas con Leer',                 'Usa Leer para las tres notas.',                 7, 1),
    (2,  1, 'Cálculo correcto',                  'El promedio corresponde a la suma dividida.',    7, 2),
    (3,  1, 'Salida con Escribir',               'Muestra el resultado con Escribir.',            6, 3),
    (4,  2, 'Condición par/impar',               'La condición matemática es correcta.',           8, 1),
    (5,  2, 'Casos borde (cero, negativos)',     'Contempla cero y números negativos.',            6, 2),
    (6,  2, 'Legibilidad PSeInt',                'Sangría, nombres y estructura claros.',          6, 3),
    (7,  3, 'Entradas y salidas',                'Lee y escribe lo solicitado.',                   5, 1),
    (8,  3, 'Lógica secuencial',                 'La secuencia de pasos resuelve el problema.',    7, 2),
    (9,  3, 'Condicionales',                     'Aplica Si/SiNo correctamente.',                  8, 3),
    (10, 4, 'Entradas con Leer',                 'Usa Leer para el número evaluado.',              7, 1),
    (11, 4, 'Condición par/impar',               'La condición matemática es correcta.',           8, 2),
    (12, 4, 'Legibilidad PSeInt',                'Sangría, nombres y estructura claros.',          5, 3),
    (13, 5, 'Entradas y salidas',                'Lee y escribe lo solicitado.',                   5, 1),
    (14, 5, 'Lógica secuencial',                 'La secuencia de pasos resuelve el problema.',    7, 2),
    (15, 5, 'Condicionales',                     'Aplica Si/SiNo correctamente.',                  8, 3);

-- ---------------------------------------------------------------------
-- Entregas
-- ---------------------------------------------------------------------
INSERT INTO entregas (id, actividad_id, alumno_id, codigo, entregado_en) VALUES
    (1, 2, 3, 'Algoritmo ParImpar' || chr(10) || '  Leer n' || chr(10) ||
              '  Si n MOD 2 = 0 Entonces' || chr(10) ||
              '    Escribir "Par"' || chr(10) ||
              '  SiNo' || chr(10) ||
              '    Escribir "Impar"' || chr(10) || '  FinSi' || chr(10) || 'FinAlgoritmo',
     '2026-10-18 10:15:00-05'),

    (2, 2, 4, 'Algoritmo ParImpar' || chr(10) || '  Leer n' || chr(10) ||
              '  Si n MOD 2 = 0 Entonces' || chr(10) ||
              '    Escribir "Par"' || chr(10) ||
              '  SiNo' || chr(10) ||
              '    Escribir "Impar"' || chr(10) || '  FinSi' || chr(10) || 'FinAlgoritmo',
     '2026-10-20 23:58:00-05'),

    (3, 2, 6, 'Algoritmo ParImpar' || chr(10) || '  Leer n' || chr(10) ||
              '  Si n MOD 2 = 0 Entonces' || chr(10) ||
              '    Escribir "Par"' || chr(10) ||
              '  SiNo Escribir "Impar"' || chr(10) || '  FinSi' || chr(10) || 'FinAlgoritmo',
     '2026-10-21 09:00:00-05'),

    (4, 3, 3, 'Algoritmo Examen' || chr(10) || '  Leer a, b' || chr(10) ||
              '  Si a > b Entonces' || chr(10) ||
              '    Escribir a' || chr(10) ||
              '  SiNo' || chr(10) ||
              '    Escribir b' || chr(10) || '  FinSi' || chr(10) || 'FinAlgoritmo',
     '2026-10-13 16:02:00-05'),

    (5, 3, 6, 'Algoritmo Examen' || chr(10) || '  Leer a, b' || chr(10) ||
              '  Si a > b Entonces' || chr(10) ||
              '    Escribir a' || chr(10) ||
              '  SiNo' || chr(10) ||
              '    Escribir b' || chr(10) || '  FinSi' || chr(10) || 'FinAlgoritmo',
     '2026-10-13 15:40:00-05'),

    (6, 6, 3, 'Funcion mayor(a, b)' || chr(10) ||
              '  Si a > b Entonces' || chr(10) ||
              '    Retornar a' || chr(10) ||
              '  SiNo' || chr(10) ||
              '    Retornar b' || chr(10) || '  FinSi' || chr(10) || 'FinFuncion',
     '2026-10-20 12:00:00-05'),

    (7, 4, 5, 'Algoritmo ParImpar' || chr(10) || '  Leer n' || chr(10) ||
              '  Si n MOD 2 = 0 Entonces' || chr(10) ||
              '    Escribir "Par"' || chr(10) ||
              '  SiNo' || chr(10) ||
              '    Escribir "Impar"' || chr(10) || '  FinSi' || chr(10) || 'FinAlgoritmo',
     '2026-10-19 20:00:00-05'),

    (8, 4, 7, 'Algoritmo ParImpar' || chr(10) || '  Leer n' || chr(10) ||
              '  Si n MOD 2 = 0 Entonces' || chr(10) ||
              '    Escribir "Par"' || chr(10) ||
              '  SiNo' || chr(10) ||
              '    Escribir "Impar"' || chr(10) || '  FinSi' || chr(10) || 'FinAlgoritmo',
     '2026-10-21 18:00:00-05'),

    (9, 4, 6, 'Algoritmo ParImpar' || chr(10) || '  Leer n' || chr(10) ||
              '  Si n MOD 2 = 0 Entonces' || chr(10) ||
              '    Escribir "Par"' || chr(10) ||
              '  SiNo' || chr(10) ||
              '    Escribir "Impar"' || chr(10) || '  FinSi' || chr(10) || 'FinAlgoritmo',
     '2026-10-21 22:30:00-05'),

    (10, 5, 5, 'Algoritmo ExamenB2' || chr(10) || '  Leer a, b' || chr(10) ||
               '  Si a > b Entonces' || chr(10) ||
               '    Escribir a' || chr(10) ||
               '  SiNo' || chr(10) ||
               '    Escribir b' || chr(10) || '  FinSi' || chr(10) || 'FinAlgoritmo',
     '2026-10-14 20:30:00-05');

-- ---------------------------------------------------------------------
-- Detalle de rúbrica (se inserta antes de la calificación)
-- ---------------------------------------------------------------------
INSERT INTO entrega_rubrica (entrega_id, criterio_id, puntaje) VALUES
    (1, 4, 7), (1, 5, 6), (1, 6, 6),          -- Valeria  -> 19
    (2, 4, 6), (2, 5, 4), (2, 6, 4),          -- Diego    -> 14
    (4, 7, 5), (4, 8, 7), (4, 9, 6),          -- Valeria  -> 18 (examen)
    (5, 7, 4), (5, 8, 5), (5, 9, 8),          -- Mateo    -> 17 (examen)
    (7, 10, 7), (7, 11, 6), (7, 12, 5),       -- Camila   -> 18 (B2)
    (10, 13, 5), (10, 14, 7), (10, 15, 7);    -- Camila   -> 19 (examen B2)

-- ---------------------------------------------------------------------
-- Calificaciones (una por entrega; 1:1)
-- ---------------------------------------------------------------------
INSERT INTO calificaciones (entrega_id, nota_manual, feedback, calificada_por, calificada_en) VALUES
    (1, NULL, 'Buen manejo de condicionales; cuida el caso cero.', 1, '2026-10-19 09:00:00-05'),
    (2, NULL, 'Reforzar casos borde y la sangría del pseudocódigo.', 1, '2026-10-21 08:00:00-05'),
    (4, NULL, 'Examen con incidencias de visibilidad; revisar con el alumno.', 1, '2026-10-14 10:00:00-05'),
    (5, NULL, 'Correcto en lógica y condicionales.', 1, '2026-10-14 10:10:00-05'),
    (6, 15.50, 'Subalgoritmo bien estructurado; falta validar el caso de números iguales.', 1, '2026-10-21 11:00:00-05'),
    (7, NULL, 'Buen trabajo en la sección B2.', 1, '2026-10-20 09:00:00-05'),
    (10, NULL, 'Examen cerrado: nota registrada.', 1, '2026-10-15 09:00:00-05');

-- ---------------------------------------------------------------------
-- Incidencias de visibilidad en exámenes
-- ---------------------------------------------------------------------
INSERT INTO incidencias_visibilidad (entrega_id, tipo, ocurrido_en) VALUES
    (4, 'blur',     '2026-10-13 15:10:00-05'),
    (4, 'tab_hide', '2026-10-13 15:35:00-05'),
    (5, 'blur',     '2026-10-13 15:02:00-05');

-- ---------------------------------------------------------------------
-- Sesiones
-- ---------------------------------------------------------------------
INSERT INTO sesiones (token, usuario_id, creada_en, expira_en, cerrada_en) VALUES
    ('11111111-1111-4111-8111-111111111111', 3, '2026-10-22 08:00:00-05', '2026-10-29 08:00:00-05', NULL),
    ('22222222-2222-4222-8222-222222222222', 1, '2026-10-22 09:00:00-05', '2026-10-29 09:00:00-05', NULL),
    ('33333333-3333-4333-8333-333333333333', 4, '2026-10-01 08:00:00-05', '2026-10-02 08:00:00-05', '2026-10-01 12:00:00-05');

-- ---------------------------------------------------------------------
-- Consultas al tutor y sus citas
-- ---------------------------------------------------------------------
INSERT INTO consultas_tutor
    (id, usuario_id, seccion_id, clase_id, modo, pregunta, respuesta, creada_en)
VALUES
    (1, 3, 1,
     (SELECT id FROM clases WHERE semana_numero = 1 AND orden = 1),
     'estudio',
     '¿Qué es un algoritmo?',
     'Un algoritmo es una secuencia finita y ordenada de pasos que transforma entradas en salidas. En la semana 1 se trabaja entradas, proceso y salidas [S1-C1].',
     '2026-10-08 10:05:00-05'),

    (2, 3, 1,
     (SELECT id FROM clases WHERE semana_numero = 2 AND orden = 1),
     'practica',
     '¿Cómo leo tres notas con Leer?',
     'Declara tres variables y usa Leer una por una; luego calcula el promedio y muéstralo con Escribir [S2-C1].',
     '2026-10-12 16:20:00-05'),

    (3, 5, 2,
     (SELECT id FROM clases WHERE semana_numero = 3 AND orden = 1),
     'estudio',
     '¿Cuándo uso SiNo?',
     'Usa SiNo cuando hay dos caminos excluyentes: una condición y su alternativa. La semana 3 cubre condicionales simples y dobles [S3-C1].',
     '2026-10-09 19:30:00-05');

INSERT INTO citas_tutor (consulta_id, semana_numero, clase_id, seccion_id, etiqueta) VALUES
    (1, 1, (SELECT id FROM clases WHERE semana_numero = 1 AND orden = 1), 1, '[S1-C1]'),
    (1, 1, (SELECT id FROM clases WHERE semana_numero = 1 AND orden = 2), 1, '[S1-C2]'),
    (2, 2, (SELECT id FROM clases WHERE semana_numero = 2 AND orden = 1), 1, '[S2-C1]'),
    (3, 3, (SELECT id FROM clases WHERE semana_numero = 3 AND orden = 1), 2, '[S3-C1]');

-- ---------------------------------------------------------------------
-- Sincronizar secuencias de identidad tras insertar IDs explícitos
-- ---------------------------------------------------------------------
SELECT setval(pg_get_serial_sequence('usuarios', 'id'), (SELECT max(id) FROM usuarios));
SELECT setval(pg_get_serial_sequence('secciones', 'id'), (SELECT max(id) FROM secciones));
SELECT setval(pg_get_serial_sequence('clases', 'id'), (SELECT max(id) FROM clases));
SELECT setval(pg_get_serial_sequence('materiales_clase', 'id'), (SELECT max(id) FROM materiales_clase));
SELECT setval(pg_get_serial_sequence('actividades', 'id'), (SELECT max(id) FROM actividades));
SELECT setval(pg_get_serial_sequence('rubrica_criterios', 'id'), (SELECT max(id) FROM rubrica_criterios));
SELECT setval(pg_get_serial_sequence('entregas', 'id'), (SELECT max(id) FROM entregas));
SELECT setval(pg_get_serial_sequence('incidencias_visibilidad', 'id'), (SELECT max(id) FROM incidencias_visibilidad));
SELECT setval(pg_get_serial_sequence('consultas_tutor', 'id'), (SELECT max(id) FROM consultas_tutor));
SELECT setval(pg_get_serial_sequence('citas_tutor', 'id'), (SELECT max(id) FROM citas_tutor));

COMMIT;
