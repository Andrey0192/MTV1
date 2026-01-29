import { MatchResult } from 'ohm-js';
import {
  arithGrammar,
  ArithmeticActionDict,
  ArithmeticSemantics,
  SyntaxError,
} from '../../lab03';
import { Expr, BinaryOp } from './ast';

type TailInfo = { op: BinaryOp; expr: Expr };

export const getExprAst: ArithmeticActionDict<Expr> = {
  Expr(e: any) {
    return e.parse();
  },

  SumExpr(first: any, rest: any) {
    let expr = first.parse() as Expr;

    const tails = rest.children.map((c: any) => c.parse()) as TailInfo[];

    for (const t of tails) {
      expr = {
        type: 'binary',
        op: t.op,
        left: expr,
        right: t.expr,
      };
    }
    return expr;
  },

  SumTail_plus(_plus: any, p: any) {
    return {
      op: '+',
      expr: p.parse() as Expr,
    } as TailInfo;
  },

  SumTail_minus(_minus: any, p: any) {
    return {
      op: '-',
      expr: p.parse() as Expr,
    } as TailInfo;
  },

  ProdExpr(first: any, rest: any) {
    let expr = first.parse() as Expr;

    const tails = rest.children.map((c: any) => c.parse()) as TailInfo[];

    for (const t of tails) {
      expr = {
        type: 'binary',
        op: t.op,
        left: expr,
        right: t.expr,
      };
    }
    return expr;
  },

  ProdTail_times(_times: any, u: any) {
    return {
      op: '*',
      expr: u.parse() as Expr,
    } as TailInfo;
  },

  ProdTail_div(_div: any, u: any) {
    return {
      op: '/',
      expr: u.parse() as Expr,
    } as TailInfo;
  },

  UnaryExpr_neg(_minus: any, u: any) {
    return {
      type: 'neg',
      argument: u.parse() as Expr,
    };
  },

  UnaryExpr(e: any) {
    return e.parse();
  },

  PrimaryExpr_num(n: any) {
    return {
      type: 'number',
      value: Number(n.sourceString),
    };
  },

  PrimaryExpr_var(v: any) {
    return {
      type: 'variable',
      name: v.sourceString,
    };
  },

  PrimaryExpr_paren(_lp: any, e: any, _rp: any) {
    return e.parse();
  },
} as unknown as ArithmeticActionDict<Expr>;

export const semantics = arithGrammar.createSemantics();
semantics.addOperation('parse()', getExprAst);

export interface ArithSemanticsExt extends ArithmeticSemantics {
  (match: MatchResult): ArithActionsExt;
}

export interface ArithActionsExt {
  parse(): Expr;
}

export function parseExpr(source: string): Expr {
  const match = arithGrammar.match(source, 'Expr');
  if (match.failed()) {
    throw new SyntaxError(match.message);
  }
  const s = semantics as unknown as ArithSemanticsExt;
  return s(match).parse();
}
