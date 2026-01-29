import { MatchResult } from "ohm-js";
import grammar, {
  ArithmeticActionDict,
  ArithmeticSemantics,
} from "./arith.ohm-bundle";

type Env = { [name: string]: number };

export interface ArithActions {
  calculate(params: Env): number;
}

export interface ArithSemantics extends ArithmeticSemantics {
  (match: MatchResult): ArithActions;
}

export const arithSemantics: ArithSemantics =
  grammar.createSemantics() as ArithSemantics;

const arithCalc: ArithmeticActionDict<number> = {
  Expr(this: any, expr) {
    const env: Env = this.args.params;
    return expr.calculate(env);
  },

  SumExpr(this: any, first, rest) {
    const env: Env = this.args.params;
    let acc = first.calculate(env);
    for (const tail of rest.children) {
      acc += tail.calculate(env);
    }
    return acc;
  },

  SumTail_plus(this: any, _op, rhs) {
    const env: Env = this.args.params;
    return rhs.calculate(env);
  },

  SumTail_minus(this: any, _op, rhs) {
    const env: Env = this.args.params;
    return -rhs.calculate(env);
  },

  ProdExpr(this: any, first, rest) {
    const env: Env = this.args.params;
    let acc = first.calculate(env);
    for (const tail of rest.children) {
      acc *= tail.calculate(env);
    }
    return acc;
  },

  ProdTail_times(this: any, _op, rhs) {
    const env: Env = this.args.params;
    return rhs.calculate(env);
  },

  ProdTail_div(this: any, _op, rhs) {
    const env: Env = this.args.params;
    const v = rhs.calculate(env);
    if (v === 0) {
      throw new Error("Division by zero");
    }
    return 1 / v;
  },

  UnaryExpr_neg(this: any, _minus, inner) {
    const env: Env = this.args.params;
    return -inner.calculate(env);
  },

  UnaryExpr(this: any, expr) {
    const env: Env = this.args.params;
    return expr.calculate(env);
  },

  PrimaryExpr_num(this: any, num) {
    const env: Env = this.args.params;
    return num.calculate(env);
  },

  PrimaryExpr_var(this: any, v) {
    const env: Env = this.args.params;
    return v.calculate(env);
  },

  PrimaryExpr_paren(this: any, _open, expr, _close) {
    const env: Env = this.args.params;
    return expr.calculate(env);
  },

  number(this: any, _digits) {
    return Number(this.sourceString);
  },

  variable(this: any, _ident) {
    const env: Env = this.args.params;
    const name = this.sourceString;
    return env[name] ?? NaN;
    
  },
};

arithSemantics.addOperation<number>("calculate(params)", arithCalc);
