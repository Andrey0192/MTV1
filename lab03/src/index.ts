import { MatchResult } from "ohm-js";
import grammar from "./arith.ohm-bundle";
import { arithSemantics } from "./calculate";

export const arithGrammar = grammar;
export {
  ArithmeticActionDict,
  ArithmeticSemantics,
} from "./arith.ohm-bundle";

type Env = { [name: string]: number };

export class SyntaxError extends Error {

}


export function parse(content: string): MatchResult {
  const result = grammar.match(content, "Expr");
  if (result.succeeded()) {
    return result;
  }
  throw new SyntaxError(result.message);
}

function calculate(expression: MatchResult, params: Env): number {
  return arithSemantics(expression).calculate(params);
}

export function evaluate(
  content: string,
  params: Env = {},
): number {
  return calculate(parse(content), params);
}
