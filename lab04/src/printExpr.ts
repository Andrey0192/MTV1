import { Expr, BinaryOp } from './ast';

function precedenceOfBinary(op: BinaryOp): number {
  return op === '+' || op === '-' ? 1 : 2;
}

function precedenceOfExpr(e: Expr): number {
  switch (e.type) {
    case 'number':
    case 'variable':
      return 4;
    case 'neg':
      return 3;
    case 'binary':
      return precedenceOfBinary(e.op);
  }
}

function needParens(
  parentOp: BinaryOp,
  child: Expr,
  position: 'left' | 'right',
): boolean {
  if (child.type !== 'binary') {
    const childPrec = precedenceOfExpr(child);
    const parentPrec = precedenceOfBinary(parentOp);
    return childPrec < parentPrec;
  }

  const parentPrec = precedenceOfBinary(parentOp);
  const childPrec = precedenceOfBinary(child.op);

  if (childPrec < parentPrec) {
    return true;
  }
  if (childPrec > parentPrec) {
    return false;
  }
    // a - (b + c) и a - (b - c)
  if (
    parentOp === '-' &&
    position === 'right' &&
    (child.op === '+' || child.op === '-')
  ) {
    return true;
  }
    // a / (b * c) и a / (b / c) 
  if (
    parentOp === '/' &&
    position === 'right' &&
    (child.op === '*' || child.op === '/')
  ) {
    return true;
  }

  return false;
}

function printSubExpr(
  expr: Expr,
  parentOp?: BinaryOp,
  position?: 'left' | 'right',
): string {
  let result: string;

  switch (expr.type) {
    case 'number':
      result = expr.value.toString();
      break;

    case 'variable':
      result = expr.name;
      break;

    case 'neg': {
      const inner = printSubExpr(expr.argument);
      if (expr.argument.type === 'binary') {
        result = `-(${inner})`;
      } else {
        result = `-${inner}`;
      }
      break;
    }

    case 'binary': {
      const leftStr = printSubExpr(expr.left, expr.op, 'left');
      const rightStr = printSubExpr(expr.right, expr.op, 'right');
      result = `${leftStr} ${expr.op} ${rightStr}`;
      break;
    }
  }

  if (parentOp !== undefined && position !== undefined) {
    if (needParens(parentOp, expr, position)) {
      return `(${result})`;
    }
  }

  return result;
}

export function printExpr(e: Expr): string {
  return printSubExpr(e);
}
