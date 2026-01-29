import { c as C, Op, I32 } from "../../wasm";
import { Expr } from "../../lab04";
import { buildOneFunctionModule, Fn } from "./emitHelper";
const { i32, get_local} = C;


function wasm(e: Expr, args: string[]): Op<I32> {
  const crash = (): Op<I32> => i32.div_s(i32.const(1), i32.const(0));

  switch (e.type) {
    case "number":
      return i32.const(e.value);

    case "variable": {
      const idx = args.indexOf(e.name);
      if (idx < 0) return crash();
      return get_local(i32, idx);
    }

    case "neg":
      return i32.sub(i32.const(0), wasm(e.argument, args));

    case "binary": {
      const lhs = wasm(e.left, args);
      const rhs = wasm(e.right, args);

      switch (e.op) {
        case "+":
          return i32.add(lhs, rhs);
        case "-":
          return i32.sub(lhs, rhs);
        case "*":
          return i32.mul(lhs, rhs);
        case "/":
          return i32.div_s(lhs, rhs);
        default: {
          const _exhaustive: never = e.op;
          return _exhaustive;
        }
      }
    }

    default: {
      const _exhaustive: never = e;
      return _exhaustive;
    }
  }
}


export async function buildFunction(e: Expr, variables: string[]): Promise<Fn<number>>
{
    let expr = wasm(e, variables)
    return await buildOneFunctionModule("test", variables.length, [expr]);
}

export function getVariables(e: Expr): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  const visit = (node: Expr): void => {
    switch (node.type) {
      case "number":
        return;
      case "variable":
        if (!seen.has(node.name)) {
          seen.add(node.name);
          out.push(node.name);
        }
        return;
      case "neg":
        visit(node.argument);
        return;
      case "binary":
        visit(node.left);
        visit(node.right);
        return;
      default: {
        const _exhaustive: never = node;
        return _exhaustive;
      }
    }
  };

  visit(e);
  return out;
}
