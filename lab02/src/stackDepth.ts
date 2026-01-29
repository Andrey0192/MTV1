import { ReversePolishNotationActionDict } from "./rpn.ohm-bundle";

export type StackDepth = { max: number; out: number };

export const rpnStackDepth = {
  Expr(e): StackDepth {
    return e.stackDepth as StackDepth;
  },

  Add_plus(l, r, _op) {
    const L = l.stackDepth as StackDepth;
    const R = r.stackDepth as StackDepth;
    return { max: Math.max(L.max, L.out + R.max), out: L.out + R.out - 1 };
  },

  Mul_times(l, r, _op) {
    const L = l.stackDepth as StackDepth;
    const R = r.stackDepth as StackDepth;
    return { max: Math.max(L.max, L.out + R.max), out: L.out + R.out - 1 };
  },

  number(_ds) {
    return { max: 1, out: 1 } as StackDepth;
  }
} satisfies ReversePolishNotationActionDict<StackDepth>;
