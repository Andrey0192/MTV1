import { Expr } from "../../lab04";
import { cost } from "./cost";

type AnyExpr = any;
type Rule = { lhs: AnyExpr; rhs: AnyExpr };

class MinHeap<T> {
  private a: Array<{ k: number; v: T }> = [];

  get size(): number {
    return this.a.length;
  }

  push(k: number, v: T): void {
    const item = { k, v };
    this.a.push(item);
    this.bubbleUp(this.a.length - 1);
  }

  pop(): { k: number; v: T } | undefined {
    if (this.a.length === 0) return undefined;
    const top = this.a[0]!;
    const last = this.a.pop()!;
    if (this.a.length > 0) {
      this.a[0] = last;
      this.bubbleDown(0);
    }
    return top;
  }

  private bubbleUp(i: number): void {
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.a[p]!.k <= this.a[i]!.k) break;
      [this.a[p], this.a[i]] = [this.a[i]!, this.a[p]!];
      i = p;
    }
  }

  private bubbleDown(i: number): void {
    for (;;) {
      const l = i * 2 + 1;
      const r = l + 1;
      let m = i;

      if (l < this.a.length && this.a[l]!.k < this.a[m]!.k) m = l;
      if (r < this.a.length && this.a[r]!.k < this.a[m]!.k) m = r;

      if (m === i) break;
      [this.a[m], this.a[i]] = [this.a[i]!, this.a[m]!];
      i = m;
    }
  }
}

function numKey(v: number): string {
  if (Number.isNaN(v)) return "NaN";
  if (Object.is(v, -0)) return "-0";
  if (v === Infinity) return "Inf";
  if (v === -Infinity) return "-Inf";
  return String(v);
}

function makeNumber(value: number): AnyExpr {
  return { type: "number", value };
}

function cloneExpr(e: AnyExpr): AnyExpr {
  if (!e || typeof e !== "object") return e;

  switch (e.type) {
    case "number":
      return { type: "number", value: e.value };
    case "variable":
      return { type: "variable", name: e.name };
    case "neg":
      return { type: "neg", argument: cloneExpr(e.argument) };
    case "binary":
      return {
        type: "binary",
        op: e.op,
        left: cloneExpr(e.left),
        right: cloneExpr(e.right),
      };
    case "paren": {
      const key = "expr" in e ? "expr" : "argument" in e ? "argument" : "inner";
      return { ...e, [key]: cloneExpr(e[key]) };
    }
    default:
      // если внезапно появятся дополнительные узлы — клонируем поверхностно
      return JSON.parse(JSON.stringify(e));
  }
}

function evalConst(e: AnyExpr): number | null {
  if (!e || typeof e !== "object") return null;

  switch (e.type) {
    case "number":
      return typeof e.value === "number" ? e.value : null;
    case "variable":
      return null;
    case "neg": {
      const v = evalConst(e.argument);
      return v === null ? null : -v;
    }
    case "binary": {
      const l = evalConst(e.left);
      if (l === null) return null;
      const r = evalConst(e.right);
      if (r === null) return null;

      switch (e.op) {
        case "+":
          return l + r;
        case "-":
          return l - r;
        case "*":
          return l * r;
        case "/":
          return l / r;
        default:
          return null;
      }
    }
    case "paren": {
      const child = e.expr ?? e.argument ?? e.inner;
      return evalConst(child);
    }
    default:
      return null;
  }
}

function foldConstants(e: AnyExpr): AnyExpr {
  if (!e || typeof e !== "object") return e;

  switch (e.type) {
    case "number":
    case "variable":
      return e;

    case "neg": {
      const arg = foldConstants(e.argument);
      const v = evalConst({ type: "neg", argument: arg });
      if (v !== null) return makeNumber(v);
      if (arg === e.argument) return e;
      return { type: "neg", argument: arg };
    }

    case "binary": {
      const left = foldConstants(e.left);
      const right = foldConstants(e.right);

      const v = evalConst({ type: "binary", op: e.op, left, right });
      if (v !== null) return makeNumber(v);

      if (left === e.left && right === e.right) return e;
      return { type: "binary", op: e.op, left, right };
    }

    case "paren": {
      const key = "expr" in e ? "expr" : "argument" in e ? "argument" : "inner";
      const child = foldConstants(e[key]);
      const v = evalConst(child);
      // если внутри константа — сворачиваем скобки целиком
      if (v !== null) return makeNumber(v);
      if (child === e[key]) return e;
      return { ...e, [key]: child };
    }

    default:
      return e;
  }
}

function countNodes(e: AnyExpr): number {
  if (!e || typeof e !== "object") return 1;

  switch (e.type) {
    case "number":
    case "variable":
      return 1;
    case "neg":
      return 1 + countNodes(e.argument);
    case "binary":
      return 1 + countNodes(e.left) + countNodes(e.right);
    case "paren": {
      const child = e.expr ?? e.argument ?? e.inner;
      return 1 + countNodes(child);
    }
    default:
      return 1;
  }
}

function makeSerializer() {
  const cache = new WeakMap<object, string>();

  const serialize = (e: AnyExpr): string => {
    if (!e || typeof e !== "object") return String(e);

    const cached = cache.get(e);
    if (cached !== undefined) return cached;

    let s: string;
    switch (e.type) {
      case "number":
        s = `n:${numKey(e.value)}`;
        break;
      case "variable":
        s = `v:${String(e.name)}`;
        break;
      case "neg":
        s = `(- ${serialize(e.argument)})`;
        break;
      case "binary":
        s = `(${String(e.op)} ${serialize(e.left)} ${serialize(e.right)})`;
        break;
      case "paren": {
        const child = e.expr ?? e.argument ?? e.inner;
        s = `(p ${serialize(child)})`;
        break;
      }
      default:
        s = `u:${JSON.stringify(e)}`;
        break;
    }

    cache.set(e, s);
    return s;
  };

  return { serialize };
}

function matchPattern(
  pattern: AnyExpr,
  target: AnyExpr,
  env: Map<string, AnyExpr>,
  serialize: (e: AnyExpr) => string
): boolean {
  if (!pattern || typeof pattern !== "object") return pattern === target;

  switch (pattern.type) {
    // ВАЖНО: variable в шаблоне — это метапеременная, которая может соответствовать ЛЮБОМУ выражению
    case "variable": {
      const name = String(pattern.name);
      const bound = env.get(name);
      if (bound === undefined) {
        env.set(name, target);
        return true;
      }
      return serialize(bound) === serialize(target);
    }

    case "number":
      return (
        target &&
        typeof target === "object" &&
        target.type === "number" &&
        Object.is(pattern.value, target.value)
      );

    case "neg":
      return (
        target &&
        typeof target === "object" &&
        target.type === "neg" &&
        matchPattern(pattern.argument, target.argument, env, serialize)
      );

    case "binary":
      return (
        target &&
        typeof target === "object" &&
        target.type === "binary" &&
        pattern.op === target.op &&
        matchPattern(pattern.left, target.left, env, serialize) &&
        matchPattern(pattern.right, target.right, env, serialize)
      );

    case "paren": {
      if (!target || typeof target !== "object" || target.type !== "paren") return false;
      const pChild = pattern.expr ?? pattern.argument ?? pattern.inner;
      const tChild = target.expr ?? target.argument ?? target.inner;
      return matchPattern(pChild, tChild, env, serialize);
    }

    default:
      return false;
  }
}

function substituteTemplate(template: AnyExpr, env: Map<string, AnyExpr>): AnyExpr {
  if (!template || typeof template !== "object") return template;

  switch (template.type) {
    case "variable": {
      const name = String(template.name);
      const bound = env.get(name);
      return bound === undefined ? { type: "variable", name } : cloneExpr(bound);
    }
    case "number":
      return { type: "number", value: template.value };
    case "neg":
      return { type: "neg", argument: substituteTemplate(template.argument, env) };
    case "binary":
      return {
        type: "binary",
        op: template.op,
        left: substituteTemplate(template.left, env),
        right: substituteTemplate(template.right, env),
      };
    case "paren": {
      const key = "expr" in template ? "expr" : "argument" in template ? "argument" : "inner";
      return { ...template, [key]: substituteTemplate(template[key], env) };
    }
    default:
      return cloneExpr(template);
  }
}

function normalize(e: AnyExpr): AnyExpr {
  return foldConstants(e);
}

function rewriteEverywhere(
  root: AnyExpr,
  rewriter: (sub: AnyExpr) => AnyExpr[]
): AnyExpr[] {
  const out: AnyExpr[] = [];

  // переписывание в корне
  for (const r of rewriter(root)) out.push(r);

  if (!root || typeof root !== "object") return out;

  switch (root.type) {
    case "neg": {
      const arg = root.argument;
      for (const rArg of rewriteEverywhere(arg, rewriter)) {
        out.push({ type: "neg", argument: rArg });
      }
      return out;
    }

    case "binary": {
      const l = root.left;
      const r = root.right;

      for (const rL of rewriteEverywhere(l, rewriter)) {
        out.push({ type: "binary", op: root.op, left: rL, right: r });
      }
      for (const rR of rewriteEverywhere(r, rewriter)) {
        out.push({ type: "binary", op: root.op, left: l, right: rR });
      }
      return out;
    }

    case "paren": {
      const key = "expr" in root ? "expr" : "argument" in root ? "argument" : "inner";
      for (const rC of rewriteEverywhere(root[key], rewriter)) {
        out.push({ ...root, [key]: rC });
      }
      return out;
    }

    default:
      return out;
  }
}

export function simplify(e: Expr, identities: [Expr, Expr][]): Expr {
  const { serialize } = makeSerializer();

  const rules: Rule[] = [];
  for (const [a, b] of identities) {
    rules.push({ lhs: a as AnyExpr, rhs: b as AnyExpr });
    rules.push({ lhs: b as AnyExpr, rhs: a as AnyExpr }); // оба направления
  }

  const start = normalize(e as AnyExpr) as AnyExpr;
  const startSer = serialize(start);

  let best: AnyExpr = start;
  let bestCost = cost(best as Expr);
  let bestSer = startSer;

  const visited = new Set<string>([startSer]);
  const heap = new MinHeap<AnyExpr>();
  heap.push(bestCost, start);

  // лимиты — чтобы гарантировать завершение даже при “плохих” тождеcтвах
  const maxNodes = Math.max(60, countNodes(start) * 10 + 20);
  const maxStates = Math.max(20000, identities.length * 5000);

  const applyAllRules = (sub: AnyExpr): AnyExpr[] => {
    const res: AnyExpr[] = [];

    for (const rule of rules) {
      const env = new Map<string, AnyExpr>();
      if (matchPattern(rule.lhs, sub, env, serialize)) {
        res.push(substituteTemplate(rule.rhs, env));
      }
    }

    return res;
  };

  while (heap.size > 0 && visited.size < maxStates) {
    const item = heap.pop()!;
    const cur = item.v;

    // фиксируем лучший (минимальный cost, при равенстве — детерминирующий tie-break)
    const curCost = cost(cur as Expr);
    const curSer = serialize(cur);
    if (curCost < bestCost || (curCost === bestCost && curSer < bestSer)) {
      best = cur;
      bestCost = curCost;
      bestSer = curSer;
    }

    // генерируем соседей (одно переписывание любого поддерева любым тождеством)
    const rawNeighbors = rewriteEverywhere(cur, applyAllRules);

    for (const n0 of rawNeighbors) {
      const n = normalize(n0);

      if (countNodes(n) > maxNodes) continue;

      const s = serialize(n);
      if (visited.has(s)) continue;

      visited.add(s);

      const c = cost(n as Expr);
      heap.push(c, n);
    }

    // также полезно попытаться “просто свернуть константы”, даже если не было переписываний
    // (normalize уже делает foldConstants, но cur мог прийти без нормализации из подстановки)
    const folded = normalize(cur);
    const foldedSer = serialize(folded);
    if (!visited.has(foldedSer) && countNodes(folded) <= maxNodes) {
      visited.add(foldedSer);
      heap.push(cost(folded as Expr), folded);
    }
  }

  return best as Expr;
}
