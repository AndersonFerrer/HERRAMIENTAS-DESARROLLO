/** Tipos del intérprete PSeInt: valores, expresiones, nodos y cabeceras. */

export type Valor = number | string | boolean;

export interface Arreglo {
  tipo: "arreglo";
  dimensiones: number[];
  datos: Valor[];
}

export type ValorRuntime = Valor | Arreglo;

export type NombreTipo = "entero" | "real" | "cadena" | "logico" | "caracter";

export type TipoSlot = NombreTipo | "parametro";

export type Expr =
  | { tipo: "literal"; valor: Valor }
  | { tipo: "variable"; nombre: string }
  | { tipo: "indice"; nombre: string; indices: Expr[] }
  | { tipo: "unario"; op: "-" | "NO"; expr: Expr }
  | { tipo: "binario"; op: string; izq: Expr; der: Expr }
  | { tipo: "llamada"; nombre: string; args: Expr[] };

export interface Destino {
  nombre: string;
  indices: Expr[];
}

export type Nodo =
  | { tipo: "escribir"; args: Expr[]; sinSaltar: boolean; linea: number }
  | { tipo: "declarar"; nombre: string; tipoDato: NombreTipo; linea: number }
  | { tipo: "dimensionar"; nombre: string; dimensiones: Expr[]; linea: number }
  | { tipo: "leer"; destinos: Destino[]; linea: number }
  | { tipo: "asignar"; destino: Destino; valor: Expr; linea: number }
  | { tipo: "llamar"; nombre: string; args: Expr[]; linea: number }
  | { tipo: "retornar"; valor: Expr | null; linea: number }
  | { tipo: "si"; cond: Expr; entonces: Nodo[]; sino: Nodo[]; linea: number }
  | { tipo: "mientras"; cond: Expr; cuerpo: Nodo[]; linea: number }
  | {
      tipo: "para";
      variable: string;
      desde: Expr;
      hasta: Expr;
      paso: Expr;
      cuerpo: Nodo[];
      linea: number;
    }
  | { tipo: "repetir"; cuerpo: Nodo[]; cond: Expr; linea: number }
  | {
      tipo: "segun";
      expr: Expr;
      casos: Array<{ valores: Expr[]; cuerpo: Nodo[] }>;
      otroModo: Nodo[];
      linea: number;
    };

export interface Parametro {
  nombre: string;
  porReferencia: boolean;
  linea: number;
}

export interface Subproceso {
  nombre: string;
  /** Variable que devuelve una `Funcion`; `null` en un `SubProceso`. */
  resultado: string | null;
  parametros: Parametro[];
  cuerpo: Nodo[];
  linea: number;
}

export interface Programa {
  nombre: string;
  cuerpo: Nodo[];
  subprocesos: Map<string, Subproceso>;
}

export interface Linea {
  numero: number;
  texto: string;
}

/** Nombres de variables tal como los compara PSeInt: sin distinguir mayúsculas. */
export function clave(nombre: string): string {
  return nombre.toLowerCase();
}
