import { MatchResult } from "ohm-js";
import grammar from "./rpn.ohm-bundle";
import { rpnSemantics } from "./semantics";

export class SyntaxError extends Error {}

export function evaluate(source: string): number {
  const m = parse(source);
  return rpnSemantics(m).calculate();
}

export function maxStackDepth(source: string): number {
  const m = parse(source);
  return rpnSemantics(m).stackDepth.max;
}

function parse(source: string): MatchResult {
  const m = grammar.match(source);
  if (m.succeeded()) return m;
  throw new SyntaxError(m.message);
}
