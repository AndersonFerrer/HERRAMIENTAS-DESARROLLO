/**
 * Intérprete del subconjunto PSeInt del curso (100000I07N).
 *
 * No pretende ser PSeInt completo: cubre exactamente lo que el sílabo enseña
 * (secuenciales, condicionales y repetitivas) con mensajes de error en español
 * y número de línea, para que un alumno pueda corregir su pseudocódigo.
 */

export interface ResultadoEjecucion {
  salidas: string[];
  errores: string[];
  exitCode: number;
}

export const LIMITE_PASOS = 100_000;
export const LIMITE_SALIDAS = 500;
export const LIMITE_ENTRADAS = 20;

type Valor = number | string | boolean;

/** Error de programa con la línea donde ocurrió. */
class ErrorPrograma extends Error {
  constructor(
    readonly linea: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

// ---------------------------------------------------------------------------
// Expresiones
// ---------------------------------------------------------------------------

type Expr =
  | { tipo: "literal"; valor: Valor }
  | { tipo: "variable"; nombre: string }
  | { tipo: "unario"; op: "-" | "NO"; expr: Expr }
  | { tipo: "binario"; op: string; izq: Expr; der: Expr }
  | { tipo: "llamada"; nombre: string; args: Expr[] };

type Token =
  | { tipo: "numero"; valor: number }
  | { tipo: "cadena"; valor: string }
  | { tipo: "ident"; valor: string }
  | { tipo: "op"; valor: string };

const OPERADORES = [
  "<=",
  ">=",
  "<>",
  "=",
  "<",
  ">",
  "+",
  "-",
  "*",
  "/",
  "%",
  "^",
  "(",
  ")",
  ",",
];

function tokenizar(texto: string, linea: number): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < texto.length) {
    const c = texto[i]!;
    if (c === " " || c === "\t") {
      i += 1;
      continue;
    }
    if (c === '"') {
      const fin = texto.indexOf('"', i + 1);
      if (fin === -1) {
        throw new ErrorPrograma(linea, "Falta cerrar la cadena de texto.");
      }
      tokens.push({ tipo: "cadena", valor: texto.slice(i + 1, fin) });
      i = fin + 1;
      continue;
    }
    if (/[0-9]/.test(c)) {
      const match = /^[0-9]+(\.[0-9]+)?/.exec(texto.slice(i));
      const crudo = match?.[0] ?? "0";
      tokens.push({ tipo: "numero", valor: Number(crudo) });
      i += crudo.length;
      continue;
    }
    if (/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ_]/.test(c)) {
      const match = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ_][A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ_]*/.exec(
        texto.slice(i),
      );
      const crudo = match?.[0] ?? c;
      tokens.push({ tipo: "ident", valor: crudo });
      i += crudo.length;
      continue;
    }
    const op = OPERADORES.find((candidato) => texto.startsWith(candidato, i));
    if (!op) {
      if (c === "[" || c === "]") {
        throw new ErrorPrograma(
          linea,
          "Este runner no ejecuta arreglos ni índices ([ ]). Usa variables sueltas: el material de arreglos se entrega sin ejecutar.",
        );
      }
      throw new ErrorPrograma(
        linea,
        `Carácter no reconocido en la expresión: ${c}`,
      );
    }
    tokens.push({ tipo: "op", valor: op });
    i += op.length;
  }

  return tokens;
}

class ParserExpresion {
  private pos = 0;

  constructor(
    private readonly tokens: Token[],
    private readonly linea: number,
  ) {}

  parsear(): Expr {
    if (this.tokens.length === 0) {
      throw new ErrorPrograma(this.linea, "Falta una expresión.");
    }
    const expr = this.o();
    if (this.pos < this.tokens.length) {
      throw new ErrorPrograma(this.linea, "Expresión incompleta o mal escrita.");
    }
    return expr;
  }

  private ver(): Token | undefined {
    return this.tokens[this.pos];
  }

  private esIdent(valor: string): boolean {
    const token = this.ver();
    return (
      token?.tipo === "ident" &&
      token.valor.toLowerCase() === valor.toLowerCase()
    );
  }

  private esOp(valor: string): boolean {
    const token = this.ver();
    return token?.tipo === "op" && token.valor === valor;
  }

  private o(): Expr {
    let izq = this.y();
    while (this.esIdent("o")) {
      this.pos += 1;
      izq = { tipo: "binario", op: "O", izq, der: this.y() };
    }
    return izq;
  }

  private y(): Expr {
    let izq = this.no();
    while (this.esIdent("y")) {
      this.pos += 1;
      izq = { tipo: "binario", op: "Y", izq, der: this.no() };
    }
    return izq;
  }

  private no(): Expr {
    if (this.esIdent("no")) {
      this.pos += 1;
      return { tipo: "unario", op: "NO", expr: this.comparacion() };
    }
    return this.comparacion();
  }

  private comparacion(): Expr {
    const izq = this.suma();
    const token = this.ver();
    if (
      token?.tipo === "op" &&
      ["=", "<>", "<", ">", "<=", ">="].includes(token.valor)
    ) {
      this.pos += 1;
      return { tipo: "binario", op: token.valor, izq, der: this.suma() };
    }
    return izq;
  }

  private suma(): Expr {
    let izq = this.producto();
    for (;;) {
      const token = this.ver();
      if (token?.tipo === "op" && (token.valor === "+" || token.valor === "-")) {
        this.pos += 1;
        izq = { tipo: "binario", op: token.valor, izq, der: this.producto() };
        continue;
      }
      return izq;
    }
  }

  private producto(): Expr {
    let izq = this.unario();
    for (;;) {
      const token = this.ver();
      const esOperador =
        (token?.tipo === "op" && ["*", "/", "%"].includes(token.valor)) ||
        (token?.tipo === "ident" && token.valor.toLowerCase() === "mod");
      if (!esOperador || !token) return izq;
      this.pos += 1;
      izq = {
        tipo: "binario",
        op: token.tipo === "ident" ? "%" : token.valor,
        izq,
        der: this.unario(),
      };
    }
  }

  private unario(): Expr {
    if (this.esOp("-")) {
      this.pos += 1;
      return { tipo: "unario", op: "-", expr: this.unario() };
    }
    return this.potencia();
  }

  private potencia(): Expr {
    const base = this.primario();
    if (this.esOp("^")) {
      this.pos += 1;
      return { tipo: "binario", op: "^", izq: base, der: this.unario() };
    }
    return base;
  }

  private primario(): Expr {
    const token = this.ver();
    if (!token) {
      throw new ErrorPrograma(this.linea, "Falta un valor en la expresión.");
    }

    if (token.tipo === "numero") {
      this.pos += 1;
      return { tipo: "literal", valor: token.valor };
    }

    if (token.tipo === "cadena") {
      this.pos += 1;
      return { tipo: "literal", valor: token.valor };
    }

    if (token.tipo === "op" && token.valor === "(") {
      this.pos += 1;
      const expr = this.o();
      if (!this.esOp(")")) {
        throw new ErrorPrograma(this.linea, "Falta cerrar el paréntesis.");
      }
      this.pos += 1;
      return expr;
    }

    if (token.tipo === "ident") {
      const nombre = token.valor;
      const low = nombre.toLowerCase();
      if (low === "verdadero") {
        this.pos += 1;
        return { tipo: "literal", valor: true };
      }
      if (low === "falso") {
        this.pos += 1;
        return { tipo: "literal", valor: false };
      }
      this.pos += 1;
      if (this.esOp("(")) {
        this.pos += 1;
        const args: Expr[] = [];
        if (!this.esOp(")")) {
          for (;;) {
            args.push(this.o());
            if (this.esOp(",")) {
              this.pos += 1;
              continue;
            }
            break;
          }
        }
        if (!this.esOp(")")) {
          throw new ErrorPrograma(this.linea, "Falta cerrar el paréntesis.");
        }
        this.pos += 1;
        return { tipo: "llamada", nombre: low, args };
      }
      return { tipo: "variable", nombre };
    }

    throw new ErrorPrograma(
      this.linea,
      `Expresión no válida cerca de "${token.valor}".`,
    );
  }
}

function parsearExpresion(texto: string, linea: number): Expr {
  return new ParserExpresion(tokenizar(texto, linea), linea).parsear();
}

/** Divide por comas de nivel superior, respetando paréntesis y cadenas. */
function dividirArgumentos(texto: string): string[] {
  const partes: string[] = [];
  let actual = "";
  let profundidad = 0;
  let enCadena = false;

  for (const c of texto) {
    if (c === '"') enCadena = !enCadena;
    if (!enCadena) {
      if (c === "(") profundidad += 1;
      if (c === ")") profundidad -= 1;
      if (c === "," && profundidad === 0) {
        partes.push(actual);
        actual = "";
        continue;
      }
    }
    actual += c;
  }
  partes.push(actual);
  return partes.map((parte) => parte.trim()).filter((parte) => parte !== "");
}

// ---------------------------------------------------------------------------
// Sentencias
// ---------------------------------------------------------------------------

type Nodo =
  | { tipo: "escribir"; args: Expr[]; linea: number }
  | { tipo: "declarar"; nombre: string; linea: number }
  | { tipo: "leer"; variables: string[]; linea: number }
  | { tipo: "asignar"; nombre: string; valor: Expr; linea: number }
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

interface Linea {
  numero: number;
  texto: string;
}

function quitarComentario(linea: string): string {
  let enCadena = false;
  for (let i = 0; i < linea.length; i += 1) {
    const c = linea[i];
    if (c === '"') enCadena = !enCadena;
    if (!enCadena && c === "/" && linea[i + 1] === "/") {
      return linea.slice(0, i);
    }
  }
  return linea;
}

function esAsignacion(texto: string): boolean {
  return /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ_][A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ_]*\s*<-/.test(texto);
}

function parsearPrograma(codigo: string): Nodo[] {
  const lineas: Linea[] = codigo.split(/\r?\n/).map((cruda, indice) => ({
    numero: indice + 1,
    texto: quitarComentario(cruda).trim(),
  }));
  const utiles = lineas.filter((linea) => linea.texto !== "");

  if (utiles.length === 0) {
    throw new ErrorPrograma(1, "El programa está vacío.");
  }

  const inicio = utiles.findIndex((linea) =>
    /^algoritmo\b/i.test(linea.texto),
  );
  if (inicio === -1) {
    // El material del curso pide subalgoritmos en la semana 10 y este runner no
    // los ejecuta: sin este mensaje el alumno leía "debe iniciar con Algoritmo".
    if (/^(funcion|subproceso)\b/i.test(utiles[0]!.texto)) {
      throw new ErrorPrograma(
        utiles[0]!.numero,
        "Este runner todavía no ejecuta subalgoritmos (Funcion/SubProceso). Escribe el ejercicio como un Algoritmo con un solo cuerpo.",
      );
    }
    throw new ErrorPrograma(
      utiles[0]!.numero,
      "El programa debe iniciar con Algoritmo <nombre>.",
    );
  }

  const cuerpo = utiles.slice(inicio + 1);
  const { nodos, i, terminador, ajeno } = parsearBloque(
    cuerpo,
    0,
    exacto("finalgoritmo"),
  );

  if (ajeno !== null && ajeno !== "finalgoritmo") {
    throw new ErrorPrograma(
      cuerpo[i]!.numero,
      `"${cuerpo[i]!.texto}" cierra un bloque que no está abierto.`,
    );
  }

  if (terminador !== "finalgoritmo" || i !== cuerpo.length - 1) {
    throw new ErrorPrograma(
      utiles[inicio]!.numero,
      "Falta cerrar el programa con FinAlgoritmo.",
    );
  }

  return nodos;
}

type Matcher = (low: string) => string | null;

const exacto = (...nombres: string[]): Matcher => {
  return (low) => (nombres.includes(low) ? low : null);
};

const cierreDeCaso: Matcher = (low) => {
  if (low === "finsegun") return "finsegun";
  if (/^caso\s+.+:$/.test(low)) return "caso";
  if (/^de otro modo\s*:$/.test(low)) return "de otro modo";
  return null;
};

const cierreDeRepetir: Matcher = (low) => {
  if (low === "hasta que" || low.startsWith("hasta que ")) return "hasta que";
  return null;
};

/**
 * Cierres que pertenecen a otro bloque. Si aparecen dentro de un bloque que no
 * los reclama, ese bloque quedó abierto: se devuelve el nombre para que el
 * llamador lo reporte como falta de cierre y no como instrucción desconocida.
 */
function cierreAjeno(low: string): string | null {
  if (
    low === "finalgoritmo" ||
    low === "sino" ||
    low === "finsi" ||
    low === "finmientras" ||
    low === "finpara" ||
    low === "finsegun"
  ) {
    return low;
  }
  if (low === "hasta que" || low.startsWith("hasta que ")) return "hasta que";
  if (/^caso\s+.+:$/.test(low)) return "caso";
  if (/^de otro modo\s*:$/.test(low)) return "de otro modo";
  return null;
}

function parsearBloque(
  lineas: Linea[],
  desde: number,
  esTerminador: Matcher,
): {
  nodos: Nodo[];
  i: number;
  terminador: string | null;
  ajeno: string | null;
} {
  const nodos: Nodo[] = [];
  let i = desde;

  while (i < lineas.length) {
    const { numero, texto } = lineas[i]!;
    const low = texto.toLowerCase();

    const cierre = esTerminador(low);
    if (cierre) return { nodos, i, terminador: cierre, ajeno: null };
    const ajeno = cierreAjeno(low);
    if (ajeno) return { nodos, i, terminador: null, ajeno };

    if (/^algoritmo\b/i.test(texto)) {
      throw new ErrorPrograma(numero, "Algoritmo anidado no permitido.");
    }

    if (/^definir\b/i.test(texto)) {
      const match = /^definir\s+(.+?)\s+como\s+([a-záéíóúñ]+)$/i.exec(texto);
      if (!match) {
        throw new ErrorPrograma(
          numero,
          "Declaración inválida. Usa: Definir nombre Como Tipo.",
        );
      }
      const tipo = match[2]!.toLowerCase();
      if (
        !["entero", "real", "cadena", "logico", "lógico", "booleano", "caracter", "carácter"].includes(
          tipo,
        )
      ) {
        throw new ErrorPrograma(numero, `Tipo de dato no soportado: ${match[2]}.`);
      }
      const nombres = dividirArgumentos(match[1]!);
      for (const nombre of nombres) {
        if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ_][\wÁÉÍÓÚÜÑáéíóúüñ]*$/.test(nombre)) {
          throw new ErrorPrograma(
            numero,
            `Nombre de variable inválido: ${nombre}.`,
          );
        }
        nodos.push({ tipo: "declarar", nombre, linea: numero });
      }
      i += 1;
      continue;
    }

    if (/^escribir\b/i.test(texto)) {
      const resto = texto.replace(/^escribir\b/i, "").trim();
      if (resto === "") {
        throw new ErrorPrograma(numero, "Escribir necesita al menos un valor.");
      }
      nodos.push({
        tipo: "escribir",
        args: dividirArgumentos(resto).map((parte) =>
          parsearExpresion(parte, numero),
        ),
        linea: numero,
      });
      i += 1;
      continue;
    }

    if (/^leer\b/i.test(texto)) {
      const resto = texto.replace(/^leer\b/i, "").trim();
      const variables = dividirArgumentos(resto);
      if (variables.length === 0) {
        throw new ErrorPrograma(numero, "Leer necesita una variable. Ej: Leer nota.");
      }
      for (const variable of variables) {
        if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ_][\wÁÉÍÓÚÜÑáéíóúüñ]*$/.test(variable)) {
          throw new ErrorPrograma(
            numero,
            `Leer solo acepta nombres de variables: ${variable}.`,
          );
        }
      }
      nodos.push({ tipo: "leer", variables, linea: numero });
      i += 1;
      continue;
    }

    if (/^si\b/i.test(texto)) {
      const match = /^si\s+(.+?)\s+entonces$/i.exec(texto);
      if (!match) {
        throw new ErrorPrograma(numero, "Usa: Si <condición> Entonces.");
      }
      const cond = parsearExpresion(match[1]!, numero);
      const rama = parsearBloque(lineas, i + 1, exacto("sino", "finsi"));
      let sino: Nodo[] = [];
      let siguiente = rama.i;
      let terminador = rama.terminador;

      if (terminador === "sino") {
        const otra = parsearBloque(lineas, rama.i + 1, exacto("finsi"));
        sino = otra.nodos;
        siguiente = otra.i;
        terminador = otra.terminador;
      }

      if (terminador !== "finsi") {
        throw new ErrorPrograma(numero, "Falta cerrar el Si con FinSi.");
      }

      nodos.push({ tipo: "si", cond, entonces: rama.nodos, sino, linea: numero });
      i = siguiente + 1;
      continue;
    }

    if (/^mientras\b/i.test(texto)) {
      const match = /^mientras\s+(.+?)\s+hacer$/i.exec(texto);
      if (!match) {
        throw new ErrorPrograma(numero, "Usa: Mientras <condición> Hacer.");
      }
      const cond = parsearExpresion(match[1]!, numero);
      const cuerpo = parsearBloque(lineas, i + 1, exacto("finmientras"));
      if (cuerpo.terminador !== "finmientras") {
        throw new ErrorPrograma(numero, "Falta cerrar el Mientras con FinMientras.");
      }
      nodos.push({ tipo: "mientras", cond, cuerpo: cuerpo.nodos, linea: numero });
      i = cuerpo.i + 1;
      continue;
    }

    if (/^para\b/i.test(texto)) {
      const match =
        /^para\s+([A-Za-zÁÉÍÓÚÜÑáéíóúüñ_][\wÁÉÍÓÚÜÑáéíóúüñ]*)\s*<-\s*(.+?)\s+hasta\s+(.+?)(?:\s+con\s+paso\s+(.+?))?\s+hacer$/i.exec(
          texto,
        );
      if (!match) {
        throw new ErrorPrograma(
          numero,
          "Usa: Para i <- inicio Hasta fin Hacer.",
        );
      }
      const cuerpo = parsearBloque(lineas, i + 1, exacto("finpara"));
      if (cuerpo.terminador !== "finpara") {
        throw new ErrorPrograma(numero, "Falta cerrar el Para con FinPara.");
      }
      nodos.push({
        tipo: "para",
        variable: match[1]!,
        desde: parsearExpresion(match[2]!, numero),
        hasta: parsearExpresion(match[3]!, numero),
        paso: match[4]
          ? parsearExpresion(match[4], numero)
          : { tipo: "literal", valor: 1 },
        cuerpo: cuerpo.nodos,
        linea: numero,
      });
      i = cuerpo.i + 1;
      continue;
    }

    if (/^repetir$/i.test(texto)) {
      const cuerpo = parsearBloque(lineas, i + 1, cierreDeRepetir);
      if (cuerpo.terminador !== "hasta que") {
        throw new ErrorPrograma(
          numero,
          "Falta cerrar el Repetir con Hasta Que <condición>.",
        );
      }
      const lineaCierre = lineas[cuerpo.i]!;
      const cond = parsearExpresion(
        lineaCierre.texto.replace(/^hasta\s+que\s+/i, ""),
        lineaCierre.numero,
      );
      nodos.push({ tipo: "repetir", cuerpo: cuerpo.nodos, cond, linea: numero });
      i = cuerpo.i + 1;
      continue;
    }

    if (/^segun\b/i.test(texto)) {
      const match = /^segun\s+(.+?)\s+hacer$/i.exec(texto);
      if (!match) {
        throw new ErrorPrograma(numero, "Usa: Segun <expresión> Hacer.");
      }
      const expr = parsearExpresion(match[1]!, numero);
      const casos: Array<{ valores: Expr[]; cuerpo: Nodo[] }> = [];
      let otroModo: Nodo[] = [];
      let j = i + 1;
      let cerrado = false;

      while (j < lineas.length) {
        const actual = lineas[j]!;
        const actualLow = actual.texto.toLowerCase();

        if (actualLow === "finsegun") {
          cerrado = true;
          break;
        }

        const caso = /^caso\s+(.+?)\s*:$/i.exec(actual.texto);
        if (caso) {
          const bloque = parsearBloque(lineas, j + 1, cierreDeCaso);
          if (bloque.ajeno === "finalgoritmo") {
            throw new ErrorPrograma(numero, "Falta cerrar el Segun con FinSegun.");
          }
          casos.push({
            valores: dividirArgumentos(caso[1]!).map((parte) =>
              parsearExpresion(parte, actual.numero),
            ),
            cuerpo: bloque.nodos,
          });
          j = bloque.i;
          continue;
        }

        if (/^de otro modo\s*:$/i.test(actual.texto)) {
          const bloque = parsearBloque(lineas, j + 1, exacto("finsegun"));
          if (bloque.ajeno === "finalgoritmo") {
            throw new ErrorPrograma(numero, "Falta cerrar el Segun con FinSegun.");
          }
          otroModo = bloque.nodos;
          j = bloque.i;
          continue;
        }

        throw new ErrorPrograma(
          actual.numero,
          "Dentro de Segun solo van Caso <valor>:, De Otro Modo: o FinSegun.",
        );
      }

      if (!cerrado) {
        throw new ErrorPrograma(numero, "Falta cerrar el Segun con FinSegun.");
      }

      nodos.push({ tipo: "segun", expr, casos, otroModo, linea: numero });
      i = j + 1;
      continue;
    }

    if (esAsignacion(texto)) {
      const match =
        /^([A-Za-zÁÉÍÓÚÜÑáéíóúüñ_][\wÁÉÍÓÚÜÑáéíóúüñ]*)\s*<-\s*(.+)$/.exec(texto);
      if (!match) {
        throw new ErrorPrograma(numero, "Asignación inválida. Usa: variable <- valor.");
      }
      nodos.push({
        tipo: "asignar",
        nombre: match[1]!,
        valor: parsearExpresion(match[2]!, numero),
        linea: numero,
      });
      i += 1;
      continue;
    }

    if (/^dimension\b/i.test(texto)) {
      throw new ErrorPrograma(
        numero,
        "Este runner no ejecuta arreglos ni índices ([ ]). Usa variables sueltas: el material de arreglos se entrega sin ejecutar.",
      );
    }

    if (/^sino\b/i.test(texto)) {
      throw new ErrorPrograma(
        numero,
        "SiNo va en su propia línea; escribe el cuerpo en la siguiente línea.",
      );
    }

    throw new ErrorPrograma(
      numero,
      `Instrucción no soportada: ${texto}. Usa Definir, Escribir, Leer, Si, Mientras, Para, Repetir o Segun.`,
    );
  }

  return { nodos, i, terminador: null, ajeno: null };
}

// ---------------------------------------------------------------------------
// Ejecución
// ---------------------------------------------------------------------------

interface Estado {
  variables: Map<string, Valor>;
  entradas: string[];
  indiceEntrada: number;
  salidas: string[];
  pasos: number;
}

function numero(valor: Valor, linea: number, contexto: string): number {
  if (typeof valor === "number") {
    if (!Number.isFinite(valor)) {
      throw new ErrorPrograma(linea, `Resultado numérico no válido en ${contexto}.`);
    }
    return valor;
  }
  throw new ErrorPrograma(
    linea,
    `Se esperaba un número en ${contexto} y se recibió ${formatear(valor)}.`,
  );
}

function logico(valor: Valor, linea: number, contexto: string): boolean {
  if (typeof valor === "boolean") return valor;
  throw new ErrorPrograma(
    linea,
    `Se esperaba una condición Verdadero o Falso en ${contexto}.`,
  );
}

function formatear(valor: Valor): string {
  if (typeof valor === "boolean") return valor ? "Verdadero" : "Falso";
  if (typeof valor === "number") {
    if (Number.isInteger(valor)) return String(valor);
    return String(Math.round(valor * 1e10) / 1e10);
  }
  return valor;
}

function evaluar(
  expr: Expr,
  estado: Estado,
  linea: number,
): Valor {
  switch (expr.tipo) {
    case "literal":
      return expr.valor;

    case "variable": {
      const valor = estado.variables.get(expr.nombre);
      if (valor === undefined) {
        throw new ErrorPrograma(
          linea,
          `La variable "${expr.nombre}" no tiene valor. Asígnala antes de usarla.`,
        );
      }
      return valor;
    }

    case "unario": {
      const valor = evaluar(expr.expr, estado, linea);
      if (expr.op === "NO") return !logico(valor, linea, "NO");
      return -numero(valor, linea, "el signo negativo");
    }

    case "llamada":
      return llamar(expr.nombre, expr.args, estado, linea);

    case "binario": {
      if (expr.op === "Y") {
        const izq = logico(evaluar(expr.izq, estado, linea), linea, "Y");
        const der = logico(evaluar(expr.der, estado, linea), linea, "Y");
        return izq && der;
      }
      if (expr.op === "O") {
        const izq = logico(evaluar(expr.izq, estado, linea), linea, "O");
        const der = logico(evaluar(expr.der, estado, linea), linea, "O");
        return izq || der;
      }

      const izq = evaluar(expr.izq, estado, linea);
      const der = evaluar(expr.der, estado, linea);

      if (expr.op === "+" && (typeof izq === "string" || typeof der === "string")) {
        return `${formatear(izq)}${formatear(der)}`;
      }

      const a = numero(izq, linea, `el operador ${expr.op}`);
      const b = numero(der, linea, `el operador ${expr.op}`);

      switch (expr.op) {
        case "+":
          return a + b;
        case "-":
          return a - b;
        case "*":
          return a * b;
        case "/":
          if (b === 0) throw new ErrorPrograma(linea, "División por cero.");
          return a / b;
        case "%":
          if (b === 0) throw new ErrorPrograma(linea, "Módulo por cero.");
          return a % b;
        case "^":
          return a ** b;
        case "=":
          return a === b;
        case "<>":
          return a !== b;
        case "<":
          return a < b;
        case ">":
          return a > b;
        case "<=":
          return a <= b;
        case ">=":
          return a >= b;
        default:
          throw new ErrorPrograma(linea, `Operador no soportado: ${expr.op}.`);
      }
    }
  }
}

function llamar(
  nombre: string,
  args: Expr[],
  estado: Estado,
  linea: number,
): Valor {
  const valores = () => args.map((arg) => evaluar(arg, estado, linea));

  switch (nombre) {
    case "abs":
      return Math.abs(numero(valores()[0]!, linea, "Abs"));
    case "rc":
      return Math.sqrt(numero(valores()[0]!, linea, "RC"));
    case "trunc":
      return Math.trunc(numero(valores()[0]!, linea, "Trunc"));
    case "redon":
      return Math.round(numero(valores()[0]!, linea, "Redon"));
    case "longitud":
      return formatear(valores()[0]!).length;
    case "mayusculas":
      return formatear(valores()[0]!).toUpperCase();
    case "minusculas":
      return formatear(valores()[0]!).toLowerCase();
    default:
      throw new ErrorPrograma(
        linea,
        `Este runner no implementa ${nombre}. Funciones disponibles: Abs, RC, Trunc, Redon, Longitud, Mayusculas, Minusculas.`,
      );
  }
}

function paso(estado: Estado, linea: number): void {
  estado.pasos += 1;
  if (estado.pasos > LIMITE_PASOS) {
    throw new ErrorPrograma(
      linea,
      `El programa superó ${LIMITE_PASOS} pasos. Revisa si un bucle termina de verdad.`,
    );
  }
}

function escribirSalida(estado: Estado, texto: string, linea: number): void {
  if (estado.salidas.length >= LIMITE_SALIDAS) {
    throw new ErrorPrograma(
      linea,
      `La salida superó ${LIMITE_SALIDAS} líneas.`,
    );
  }
  estado.salidas.push(texto);
}

function ejecutarNodos(nodos: Nodo[], estado: Estado): void {
  for (const nodo of nodos) {
    paso(estado, nodo.linea);
    ejecutarNodo(nodo, estado);
  }
}

function ejecutarNodo(nodo: Nodo, estado: Estado): void {
  switch (nodo.tipo) {
    case "escribir": {
      const texto = nodo.args
        .map((arg) => formatear(evaluar(arg, estado, nodo.linea)))
        .join("");
      escribirSalida(estado, texto, nodo.linea);
      return;
    }

    case "declarar":
      // Declarar no asigna: usar la variable sin valor es un error del alumno.
      return;

    case "leer": {
      for (const variable of nodo.variables) {
        const crudo = estado.entradas[estado.indiceEntrada];
        if (crudo === undefined) {
          throw new ErrorPrograma(
            nodo.linea,
            `Falta una entrada para Leer ${variable}. Agrega valores en Entradas.`,
          );
        }
        estado.indiceEntrada += 1;
        estado.variables.set(variable, interpretarEntrada(crudo));
      }
      return;
    }

    case "asignar":
      estado.variables.set(nodo.nombre, evaluar(nodo.valor, estado, nodo.linea));
      return;

    case "si": {
      const cond = logico(evaluar(nodo.cond, estado, nodo.linea), nodo.linea, "Si");
      ejecutarNodos(cond ? nodo.entonces : nodo.sino, estado);
      return;
    }

    case "mientras": {
      while (logico(evaluar(nodo.cond, estado, nodo.linea), nodo.linea, "Mientras")) {
        paso(estado, nodo.linea);
        ejecutarNodos(nodo.cuerpo, estado);
      }
      return;
    }

    case "para": {
      const desde = numero(evaluar(nodo.desde, estado, nodo.linea), nodo.linea, "Para");
      const hasta = numero(evaluar(nodo.hasta, estado, nodo.linea), nodo.linea, "Para");
      const incremento = numero(
        evaluar(nodo.paso, estado, nodo.linea),
        nodo.linea,
        "Para Con Paso",
      );
      if (incremento === 0) {
        throw new ErrorPrograma(nodo.linea, "El paso de un Para no puede ser cero.");
      }
      for (
        let i = desde;
        incremento > 0 ? i <= hasta : i >= hasta;
        i += incremento
      ) {
        paso(estado, nodo.linea);
        estado.variables.set(nodo.variable, i);
        ejecutarNodos(nodo.cuerpo, estado);
      }
      return;
    }

    case "repetir": {
      for (;;) {
        paso(estado, nodo.linea);
        ejecutarNodos(nodo.cuerpo, estado);
        if (logico(evaluar(nodo.cond, estado, nodo.linea), nodo.linea, "Hasta Que")) {
          return;
        }
      }
    }

    case "segun": {
      const objetivo = evaluar(nodo.expr, estado, nodo.linea);
      for (const caso of nodo.casos) {
        const coincide = caso.valores.some(
          (valor) => evaluar(valor, estado, nodo.linea) === objetivo,
        );
        if (coincide) {
          ejecutarNodos(caso.cuerpo, estado);
          return;
        }
      }
      ejecutarNodos(nodo.otroModo, estado);
      return;
    }
  }
}

function interpretarEntrada(crudo: string): Valor {
  const limpio = crudo.trim();
  if (/^-?[0-9]+(\.[0-9]+)?$/.test(limpio)) return Number(limpio);
  if (/^(verdadero|falso)$/i.test(limpio)) {
    return limpio.toLowerCase() === "verdadero";
  }
  return limpio;
}

/** Ejecuta pseudocódigo PSeInt del curso y devuelve salidas y errores. */
export function ejecutar(codigo: string, entradas: string[]): ResultadoEjecucion {
  const estado: Estado = {
    variables: new Map(),
    entradas,
    indiceEntrada: 0,
    salidas: [],
    pasos: 0,
  };

  try {
    const nodos = parsearPrograma(codigo);
    ejecutarNodos(nodos, estado);
    return { salidas: estado.salidas, errores: [], exitCode: 0 };
  } catch (error) {
    if (error instanceof ErrorPrograma) {
      return {
        salidas: estado.salidas,
        errores: [`Línea ${error.linea}: ${error.message}`],
        exitCode: 1,
      };
    }
    return {
      salidas: estado.salidas,
      errores: [
        error instanceof Error
          ? `Error interno del intérprete: ${error.message}`
          : "Error interno del intérprete.",
      ],
      exitCode: 1,
    };
  }
}
