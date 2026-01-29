export type BinaryOp = '+' | '-' | '*' | '/';

export interface NumberLiteral {
  type: 'number';
  value: number;
}

export interface Variable {
  type: 'variable';
  name: string;
}

export interface UnaryMinus {
  type: 'neg';
  argument: Expr;
}

export interface BinaryExpression {
  type: 'binary';
  op: BinaryOp;
  left: Expr;
  right: Expr;
}

export type Expr = NumberLiteral | Variable | UnaryMinus | BinaryExpression;
