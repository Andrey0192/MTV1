import { ReversePolishNotationActionDict } from "./rpn.ohm-bundle";

export const rpnCalc = {
  Expr(e) { return e.calculate(); },

  Add_plus(l, r, _op) { return l.calculate() + r.calculate(); },
  Mul_times(l, r, _op) { return l.calculate() * r.calculate(); },

  number(_ds) { return parseInt(this.sourceString, 10); }
} satisfies ReversePolishNotationActionDict<number>;
