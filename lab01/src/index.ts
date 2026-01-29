import { MatchResult } from "ohm-js";
import grammar from "./addmul.ohm-bundle.js";
import { addMulSemantics } from "./calculate";

export function evaluate(content: string): number {
    return calculate(parse(content));
}

export class SyntaxError extends Error {}

function parse(content: string): MatchResult {
    const m = grammar.match(content);
    if (m.succeeded()) return m;
    throw new SyntaxError(m.message);
}

function calculate(match: MatchResult): number {
    return addMulSemantics(match).calculate();
}
