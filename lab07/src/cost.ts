import { Expr } from "../../lab04";

function isConst(e: any): boolean {
  if (!e || typeof e !== "object") return false;

  switch (e.type) {
    case "number":
      return true;
    case "variable":
      return false;
    case "neg":
      return isConst(e.argument);
    case "binary":
      return isConst(e.left) && isConst(e.right);
    case "paren": {
      const child = e.expr ?? e.argument ?? e.inner;
      return isConst(child);
    }
    default:
      return false;
  }
}


export function cost(e: Expr): number {
  const n: any = e;

  switch (n?.type) {
    case "number":
      return 0;

    case "variable":
      return 1;

    case "neg":
      return 1 + cost(n.argument);

    case "binary":
      return 1 + cost(n.left) + cost(n.right);

    case "paren": {
      const child = n.expr ?? n.argument ?? n.inner;
      return cost(child);
    }

    default:
      throw new Error(`Unknown Expr node type: ${String(n?.type)}`);
  }
}