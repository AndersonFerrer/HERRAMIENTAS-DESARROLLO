import type { Assignment, Section, User, Week } from "@algo/ports";

export const SECTIONS: Section[] = [
  {
    id: "sec-a1",
    codigo: "A1",
    horario: "Lun/Mié 08:00",
    docenteId: "u-doc-1",
  },
  {
    id: "sec-b2",
    codigo: "B2",
    horario: "Mar/Jue 19:00",
    docenteId: "u-doc-1",
  },
];

export const USERS: Array<User & { password: string }> = [
  {
    id: "u-alu-1",
    nombre: "Valeria Quispe",
    email: "alumno@utp.edu",
    rol: "alumno",
    seccionIds: ["sec-a1"],
    sexo: null,
    fechaNacimiento: null,
    password: "utp1234",
  },
  {
    id: "u-doc-1",
    nombre: "Prof. Anderson Ferrer",
    email: "docente@utp.edu",
    rol: "docente",
    seccionIds: ["sec-a1", "sec-b2"],
    sexo: null,
    fechaNacimiento: null,
    password: "utp1234",
  },
];

const TITULOS_18 = [
  "Algoritmia y pensamiento computacional",
  "Secuencias, variables y E/S",
  "Condicionales Si/SiNo",
  "Condicionales anidados y Según",
  "Bucles Mientras y Repetir",
  "Bucle Para y contadores",
  "Arreglos unidimensionales",
  "Arreglos bidimensionales",
  "Cadenas de caracteres",
  "Subalgoritmos: funciones",
  "Subalgoritmos: procedimientos",
  "Recursividad introductoria",
  "Ordenamiento burbuja",
  "Búsqueda lineal y binaria",
  "Registros y estructuras",
  "Archivos y persistencia",
  "Proyecto integrador I",
  "Proyecto integrador II / Repaso",
];

export const WEEKS: Week[] = TITULOS_18.map((titulo, i) => {
  const numero = i + 1;
  const detalle = numero <= 3;
  return {
    numero,
    titulo: `Semana ${numero}: ${titulo}`,
    clases: [
      {
        id: `s${numero}-c1`,
        week: numero,
        titulo: detalle
          ? ["Fundamentos", "Pseudocódigo PSeInt", "Ejercicios guiados"][0]
          : "Clase 1 — Fundamentos",
        secciones: [
          {
            id: `s${numero}-c1-a`,
            titulo: "Qué estudiar",
            resumen: `Núcleo de la semana ${numero}.`,
            cuerpo: detalle
              ? `Contenido autorizado semana ${numero}. Define entradas, proceso y salidas antes de codificar. Todo ejemplo usa perfil PSeInt flexible del curso: Algoritmo/FinAlgoritmo, Escribir, Leer, Si/FinSi, Mientras/FinMientras, Para/FinPara.`
              : `Contenido resumido semana ${numero}: ${titulo}. Ver material autorizado en clase.`,
          },
          {
            id: `s${numero}-c1-b`,
            titulo: "Ejemplo ejecutable",
            resumen: "Pseudocódigo listo para el editor.",
            cuerpo: `Algoritmo S${numero}_Ejemplo\n  Escribir "Semana ${numero}"\nFinAlgoritmo`,
          },
        ],
      },
      {
        id: `s${numero}-c2`,
        week: numero,
        titulo: "Clase 2 — Práctica dirigida",
        secciones: [
          {
            id: `s${numero}-c2-a`,
            titulo: "Reto",
            resumen: "Convierte el ejemplo en variante con Leer.",
            cuerpo: `Toma el ejemplo de la semana ${numero} y agrega una entrada con Leer y una salida con Escribir. Valida con el runner antes de pedir ayuda al tutor.`,
          },
        ],
      },
    ],
  };
});

export const ASSIGNMENTS: Assignment[] = [
  {
    id: "asg-p1",
    tipo: "practica",
    estado: "publicada",
    titulo: "Práctica libre: promedios",
    seccionId: "sec-a1",
    instrucciones: "Lee 3 notas y escribe el promedio. Usa Escribir y Leer.",
    ventanaInicio: "2026-10-01T00:00:00Z",
    ventanaFin: "2026-12-31T23:59:59Z",
    rubrica: [
      { id: "p1-c1", nombre: "Entradas con Leer", maxPuntos: 7 },
      { id: "p1-c2", nombre: "Cálculo correcto", maxPuntos: 7 },
      { id: "p1-c3", nombre: "Salida con Escribir", maxPuntos: 6 },
    ],
  },
  {
    id: "asg-t1",
    tipo: "tarea",
    estado: "publicada",
    titulo: "Tarea 1: condicionales",
    seccionId: "sec-a1",
    instrucciones: "Determina si un número es par o impar y repórtalo con Escribir.",
    ventanaInicio: "2026-10-06T00:00:00Z",
    ventanaFin: "2026-10-20T23:59:59Z",
    duracionMin: 60,
    rubrica: [
      { id: "t1-c1", nombre: "Condición par/impar", maxPuntos: 8 },
      { id: "t1-c2", nombre: "Casos borde (cero, negativos)", maxPuntos: 6 },
      { id: "t1-c3", nombre: "Legibilidad PSeInt", maxPuntos: 6 },
    ],
  },
  {
    id: "asg-e1",
    tipo: "examen",
    estado: "publicada",
    titulo: "Examen parcial: secuencias + condicionales",
    seccionId: "sec-a1",
    instrucciones: "Sin tutor. El editor registra entrega e incidencias de visibilidad.",
    ventanaInicio: "2026-10-13T14:00:00Z",
    ventanaFin: "2026-10-13T16:00:00Z",
    duracionMin: 90,
    rubrica: [
      { id: "e1-c1", nombre: "Entradas y salidas", maxPuntos: 5 },
      { id: "e1-c2", nombre: "Lógica secuencial", maxPuntos: 7 },
      { id: "e1-c3", nombre: "Condicionales", maxPuntos: 8 },
    ],
  },
];
