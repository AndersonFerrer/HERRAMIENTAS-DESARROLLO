/** Parser de expresiones con precedencia, índices y llamadas. */

import type { Expr } from "./ast.js";
import { ErrorPrograma } from "./errores.js";
import { tokenizar, type Token } from "./lexico.js";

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

  private listaHasta(cierre: string): Expr[] {
    const items: Expr[] = [];
    if (this.esOp(cierre)) return items;
    for (;;) {
      items.push(this.o());
      if (this.esOp(",")) {
        this.pos += 1;
        continue;
      }
      break;
    }
    if (!this.esOp(cierre)) {
      throw new ErrorPrograma(this.linea, `Falta cerrar ${cierre === ")" ? "el paréntesis" : "el corchete"}.`);
    }
    return items;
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
        const args = this.listaHasta(")");
        this.pos += 1;
        return { tipo: "llamada", nombre: low, args };
      }
      if (this.esOp("[")) {
        this.pos += 1;
        const indices = this.listaHasta("]");
        this.pos += 1;
        return { tipo: "indice", nombre, indices };
      }
      return { tipo: "variable", nombre };
    }

    throw new ErrorPrograma(
      this.linea,
      `Expresión no válida cerca de "${token.valor}".`,
    );
  }
}

export function parsearExpresion(texto: string, linea: number): Expr {
  return new ParserExpresion(tokenizar(texto, linea), linea).parsear();
}
