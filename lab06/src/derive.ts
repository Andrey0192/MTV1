import { Expr } from "../../lab04";

type BinaryOp = "+" | "-" | "*" | "/";

const num = (value: number): Expr => ({ type: "number", value });
const v = (name: string): Expr => ({ type: "variable", name });
const neg = (argument: Expr): Expr => ({ type: "neg", argument });
const bin = (op: BinaryOp, left: Expr, right: Expr): Expr => ({
  type: "binary",
  op,
  left,
  right,
});

export function derive(e: Expr, varName: string): Expr {
  return simplifyFixedPoint(deriveRec(e, varName));
}

function deriveRec(e: Expr, varName: string): Expr {
  switch (e.type) {
    case "number":
      return num(0);

    case "variable":
      return num(e.name === varName ? 1 : 0);

    case "neg":
      return neg(deriveRec(e.argument, varName));

    case "binary": {
      const a = e.left;
      const b = e.right;

      switch (e.op) {
        case "+":
          return bin("+", deriveRec(a, varName), deriveRec(b, varName));

        case "-":
          return bin("-", deriveRec(a, varName), deriveRec(b, varName));

        case "*":
          // (a*b)' = a'*b + a*b'
          return bin(
            "+",
            bin("*", deriveRec(a, varName), b),
            bin("*", a, deriveRec(b, varName)),
          );

        case "/": {
          // (a/b)' = (a'*b - a*b') / (b*b)
          const numerator = bin(
            "-",
            bin("*", deriveRec(a, varName), b),
            bin("*", a, deriveRec(b, varName)),
          );
          const denominator = bin("*", b, b);
          return bin("/", numerator, denominator);
        }
      }
    }
  }
}

function simplifyFixedPoint(e: Expr): Expr {
  let cur = e;
  while (true) {
    const next = simplifyOnce(cur);
    if (eq(next, cur)) return next;
    cur = next;
  }
}

function simplifyOnce(e: Expr): Expr {
  switch (e.type) {
    case "number":
      return e;

    case "variable":
      return e;

    case "neg": {
      const arg = simplifyOnce(e.argument);

      // -0 = 0
      if (isZero(arg)) return num(0);

      // --x = x
      if (arg.type === "neg") return arg.argument;

      // -(a / b) = (-a) / b   
      if (arg.type === "binary" && arg.op === "/") {
        return simplifyOnce(bin("/", neg(arg.left), arg.right));
      }

      return neg(arg);
    }

    case "binary": {
      const left = simplifyOnce(e.left);
      const right = simplifyOnce(e.right);

      switch (e.op) {
        case "+": {
          // x + 0 = x ; 0 + x = x
          if (isZero(left)) return right;
          if (isZero(right)) return left;

          // constant fold
          if (left.type === "number" && right.type === "number") {
            return num(left.value + right.value);
          }

          return bin("+", left, right);
        }

        case "-": {
          // x - 0 = x
          if (isZero(right)) return left;

          // 0 - x = -x
          if (isZero(left)) return simplifyOnce(neg(right));

          if (left.type === "number" && right.type === "number") {
            const v0 = left.value - right.value;
            if (v0 === 0) return num(0);
            if (v0 > 0) return num(v0);
            return neg(num(-v0));
          }

          return bin("-", left, right);
        }

        case "*": {
          // x * 0 = 0 ; 0 * x = 0
          if (isZero(left) || isZero(right)) return num(0);

          // x * 1 = x ; 1 * x = x
          if (isOne(left)) return right;
          if (isOne(right)) return left;

          if (left.type === "number" && right.type === "number") {
            return num(left.value * right.value);
          }

          return bin("*", left, right);
        }

        case "/": {
          // x / 1 = x
          if (isOne(right)) return left;

          return bin("/", left, right);
        }
      }
    }
  }
}

function eq(a: Expr, b: Expr): boolean {
  if (a.type !== b.type) return false;

  switch (a.type) {
    case "number":
      return a.value === (b as any).value;

    case "variable":
      return a.name === (b as any).name;

    case "neg":
      return eq(a.argument, (b as any).argument);

    case "binary":
      return (
        a.op === (b as any).op &&
        eq(a.left, (b as any).left) &&
        eq(a.right, (b as any).right)
      );
  }
}

function isZero(e: Expr): boolean {
  return e.type === "number" && e.value === 0;
}

function isOne(e: Expr): boolean {
  return e.type === "number" && e.value === 1;
}
