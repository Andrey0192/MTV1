// lab09/src/compiler.ts
import { writeFileSync } from "fs";
import { Op, I32, Void, c, BufferedEmitter, LocalEntry } from "../../wasm";
import { Module } from "../../lab08";

const {
  i32,
  varuint32,
  get_local,
  local_entry,
  set_local,
  call,
  if_,
  void_block,
  void_loop,
  br_if,
  str_ascii,
  export_entry,
  func_type_m,
  function_body,
  type_section,
  function_section,
  export_section,
  code_section,
} = c;

type AnyOp = Op<any>;

type FnEnv = {
  funcIndexByName: Map<string, number>;
  funcReturnsByName: Map<string, number>;
  localIndexByName: Map<string, number>;
  readonlyParams: Set<string>;
};

function pickFirst<T>(obj: any, keys: string[]): T | undefined {
  for (const k of keys) {
    if (obj && Object.prototype.hasOwnProperty.call(obj, k)) return obj[k] as T;
  }
  return undefined;
}

function pickArray(obj: any, keys: string[]): any[] {
  for (const k of keys) {
    const v = obj?.[k];
    if (Array.isArray(v)) return v;
  }
  return [];
}

function asName(x: any): string | undefined {
  if (typeof x === "string") return x;
  if (!x || typeof x !== "object") return undefined;
  const n =
    (typeof x.name === "string" && x.name) ||
    (typeof x.id === "string" && x.id) ||
    (typeof x.ident === "string" && x.ident) ||
    (typeof x.value === "string" && x.value);
  return n || undefined;
}

function ensureNonEmptyVoid(ops: AnyOp[]): AnyOp[] {
  return ops.length > 0 ? ops : [c.nop];
}

function getFunName(f: any): string {
  const n =
    (typeof f?.name === "string" && f.name) ||
    (typeof f?.id === "string" && f.id) ||
    (typeof f?.ident === "string" && f.ident);
  if (!n) throw new Error(`Funny: function without a name: ${JSON.stringify(f)}`);
  return n;
}

function getParams(f: any): any[] {
  return pickArray(f, ["parameters", "params", "args", "arguments"]);
}

function getReturns(f: any): any[] {
  return pickArray(f, ["returns", "results", "returnVars", "out", "outs"]);
}

function getLocals(f: any): any[] {
  return pickArray(f, ["locals", "vars", "localVars", "variables"]);
}

function getBody(f: any): any {
  const direct =
    pickFirst<any>(f, ["body", "stmt", "statement", "block", "code"]) ??
    pickFirst<any>(f, ["statements", "stmts"]);
  if (direct !== undefined) return direct;
  // some parsers store function body under "body.statements"
  const b = f?.body;
  if (b && typeof b === "object") {
    const stmts = pickArray(b, ["statements", "stmts", "body"]);
    if (stmts.length) return { type: "block", statements: stmts };
  }
  return undefined;
}

function localIndex(env: FnEnv, name: string): number {
  const idx = env.localIndexByName.get(name);
  if (idx === undefined) throw new Error(`Funny: unknown variable "${name}"`);
  return idx;
}

function isCallExpr(e: any): boolean {
  const t = e?.type ?? e?.kind ?? e?.tag;
  if (t === "call" || t === "callExpr" || t === "funCall" || t === "apply") return true;
  if (e && typeof e === "object" && (Array.isArray(e.args) || Array.isArray(e.arguments))) {
    return typeof e.name === "string" || typeof e.callee === "string" || typeof e.callee?.name === "string";
  }
  return false;
}

function compileCallExpr(e: any, env: FnEnv): Op<I32> {
  const callee =
    (typeof e?.name === "string" && e.name) ||
    (typeof e?.callee === "string" && e.callee) ||
    (typeof e?.callee?.name === "string" && e.callee.name);

  if (!callee) throw new Error(`Funny: malformed call expression: ${JSON.stringify(e)}`);

  const fnIdx = env.funcIndexByName.get(callee);
  if (fnIdx === undefined) throw new Error(`Funny: call to unknown function "${callee}"`);

  const rc = env.funcReturnsByName.get(callee) ?? 0;
  if (rc !== 1) throw new Error(`Funny: function "${callee}" returns ${rc} values; it cannot be used as an expression`);

  const argsRaw = pickArray(e, ["args", "arguments", "params"]);
  const args = argsRaw.map((a) => compileExpr(a, env));
  return call(i32, varuint32(fnIdx), args) as any as Op<I32>;
}

function compileExpr(e: any, env: FnEnv): Op<I32> {
  if (typeof e === "number") return i32.const(e | 0);
  if (typeof e === "string") return get_local(i32, varuint32(localIndex(env, e)));

  if (!e || typeof e !== "object") {
    throw new Error(`Funny: unsupported expression: ${JSON.stringify(e)}`);
  }

  if (isCallExpr(e)) return compileCallExpr(e, env);

  const t = e.type ?? e.kind ?? e.tag;

  if (t === "number" && typeof e.value === "number") return i32.const(e.value | 0);
  if (t === "variable" && typeof e.name === "string") return get_local(i32, varuint32(localIndex(env, e.name)));
  if (t === "neg" && e.argument !== undefined) {
    const a = compileExpr(e.argument, env);
    return i32.sub(i32.const(0), a);
  }
  if (t === "binary" && typeof e.op === "string" && e.left !== undefined && e.right !== undefined) {
    const a = compileExpr(e.left, env);
    const b = compileExpr(e.right, env);
    switch (e.op) {
      case "+":
        return i32.add(a, b);
      case "-":
        return i32.sub(a, b);
      case "*":
        return i32.mul(a, b);
      case "/":
        return i32.div_s(a, b);
    }
  }

  // fallback for “binary-like” nodes
  if (typeof e.op === "string" && e.left !== undefined && e.right !== undefined) {
    const a = compileExpr(e.left, env);
    const b = compileExpr(e.right, env);
    switch (e.op) {
      case "+":
        return i32.add(a, b);
      case "-":
        return i32.sub(a, b);
      case "*":
        return i32.mul(a, b);
      case "/":
        return i32.div_s(a, b);
    }
  }

  throw new Error(`Funny: unsupported expression node: ${JSON.stringify(e)}`);
}

function compileCond(cnd: any, env: FnEnv): Op<I32> {
  if (typeof cnd === "boolean") return i32.const(cnd ? 1 : 0);
  if (typeof cnd === "number") return i32.ne(i32.const(cnd | 0), i32.const(0));
  if (typeof cnd === "string") {
    if (cnd === "true") return i32.const(1);
    if (cnd === "false") return i32.const(0);
    // treat as variable != 0
    return i32.ne(get_local(i32, varuint32(localIndex(env, cnd))), i32.const(0));
  }

  if (!cnd || typeof cnd !== "object") {
    throw new Error(`Funny: unsupported condition: ${JSON.stringify(cnd)}`);
  }

  const t = cnd.type ?? cnd.kind ?? cnd.tag;

  // boolean literal nodes
  if ((t === "bool" || t === "boolean") && typeof cnd.value === "boolean") return i32.const(cnd.value ? 1 : 0);
  if (t === "true") return i32.const(1);
  if (t === "false") return i32.const(0);

  // unary not
  if (t === "not" || t === "!") {
    const a = compileCond(cnd.argument ?? cnd.operand ?? cnd.value, env);
    return i32.eqz(a);
  }

  // logical binary
  if (typeof cnd.op === "string" && cnd.left !== undefined && cnd.right !== undefined) {
    const op = cnd.op;
    if (op === "and" || op === "&&") {
      const a = compileCond(cnd.left, env);
      const b = compileCond(cnd.right, env);
      return if_(i32, a, [b], [i32.const(0)]) as any as Op<I32>;
    }
    if (op === "or" || op === "||") {
      const a = compileCond(cnd.left, env);
      const b = compileCond(cnd.right, env);
      return if_(i32, a, [i32.const(1)], [b]) as any as Op<I32>;
    }
    if (op === "->" || op === "implies") {
      const a = compileCond(cnd.left, env);
      const b = compileCond(cnd.right, env);
      return if_(i32, a, [b], [i32.const(1)]) as any as Op<I32>;
    }

    // comparisons
    if (["==", "===", "=", "!=", "!==", "<", "<=", ">", ">="].includes(op)) {
      const a = compileExpr(cnd.left, env);
      const b = compileExpr(cnd.right, env);
      switch (op) {
        case "==":
        case "===":
        case "=":
          return i32.eq(a, b);
        case "!=":
        case "!==":
          return i32.ne(a, b);
        case "<":
          return i32.lt_s(a, b);
        case "<=":
          return i32.le_s(a, b);
        case ">":
          return i32.gt_s(a, b);
        case ">=":
          return i32.ge_s(a, b);
      }
    }
  }

  // fallback: treat as arithmetic expr != 0
  const asExpr = compileExpr(cnd, env);
  return i32.ne(asExpr, i32.const(0));
}

function compileStmt(stmt: any, env: FnEnv): AnyOp[] {
  if (stmt === undefined || stmt === null) return [];

  // allow function body to be an array of statements
  if (Array.isArray(stmt)) {
    const out: AnyOp[] = [];
    for (const s of stmt) out.push(...compileStmt(s, env));
    return out;
  }

  if (typeof stmt !== "object") throw new Error(`Funny: unsupported statement: ${JSON.stringify(stmt)}`);

  const t = (stmt.type ?? stmt.kind ?? stmt.tag) as string | undefined;

  // block
  if (
    t === "block" ||
    t === "compound" ||
    stmt.statements !== undefined ||
    stmt.stmts !== undefined ||
    stmt.body !== undefined
  ) {
    const items =
      pickArray(stmt, ["statements", "stmts"]) ||
      (Array.isArray(stmt.body) ? stmt.body : pickArray(stmt.body, ["statements", "stmts", "body"]));
    const out: AnyOp[] = [];
    for (const s of items ?? []) out.push(...compileStmt(s, env));
    return out;
  }

  // if
  if (
    t === "if" ||
    t === "conditional" ||
    stmt.then !== undefined ||
    stmt.thenBranch !== undefined ||
    stmt.consequent !== undefined
  ) {
    const condNode = stmt.cond ?? stmt.condition ?? stmt.test;
    const thenNode = stmt.then ?? stmt.thenBranch ?? stmt.consequent;
    const elseNode = stmt.else ?? stmt.elseBranch ?? stmt.alternate;

    const cond = compileCond(condNode, env);
    const thenOps = ensureNonEmptyVoid(compileStmt(thenNode, env));
    const elseOps = elseNode !== undefined ? ensureNonEmptyVoid(compileStmt(elseNode, env)) : [];

    return [if_(Void, cond, thenOps, elseOps)];
  }

  // while / loop
  if (t === "while" || t === "loop" || stmt.condition !== undefined || stmt.cond !== undefined) {
    const condNode = stmt.cond ?? stmt.condition ?? stmt.test;
    const bodyNode = stmt.body ?? stmt.do ?? stmt.statement;
    const bodyOps = ensureNonEmptyVoid(compileStmt(bodyNode, env));

    const loopOps: AnyOp[] = [
      // if !cond => break (depth 1: out of the surrounding block)
      br_if(1, i32.eqz(compileCond(condNode, env))),
      ...bodyOps,
      // unconditional continue (depth 0: to the loop)
      br_if(0, i32.const(1)),
    ];

    return [void_block([void_loop(loopOps)])];
  }

  // assignment
  if (t === "assign" || t === "set" || stmt.target !== undefined || stmt.targets !== undefined || stmt.expr !== undefined) {
    const exprNode = stmt.expr ?? stmt.value ?? stmt.right ?? stmt.expression;

    let targets = pickArray(stmt, ["targets", "names", "vars", "lhs"]);
    if (targets.length === 0) {
      const single =
        stmt.target ??
        stmt.name ??
        stmt.var ??
        stmt.left ??
        stmt.lhs ??
        stmt.variable ??
        stmt.ident;
      targets = single !== undefined ? [single] : [];
    }

    const targetNames = targets.map(asName).filter((x): x is string => typeof x === "string");

    if (targetNames.length !== 1) {
      throw new Error(`Funny: only single-target assignments are supported (got ${targetNames.length})`);
    }

    const target = targetNames[0];
    if (env.readonlyParams.has(target)) throw new Error(`Funny: cannot assign to parameter "${target}"`);

    const idx = localIndex(env, target);
    const rhs = compileExpr(exprNode, env);
    return [set_local(varuint32(idx), rhs)];
  }

  throw new Error(`Funny: unsupported statement node: ${JSON.stringify(stmt)}`);
}

function compileFunctionBody(f: any, envBase: Omit<FnEnv, "localIndexByName" | "readonlyParams">): {
  locals: LocalEntry[];
  code: AnyOp[];
  returnCount: number;
  paramCount: number;
  name: string;
} {
  const name = getFunName(f);

  const params = getParams(f).map(asName).filter((x): x is string => !!x);
  const rets = getReturns(f).map(asName).filter((x): x is string => !!x);
  const locals = getLocals(f).map(asName).filter((x): x is string => !!x);

  const localIndexByName = new Map<string, number>();
  params.forEach((n, i) => localIndexByName.set(n, i));
  rets.forEach((n, i) => localIndexByName.set(n, params.length + i));
  locals.forEach((n, i) => localIndexByName.set(n, params.length + rets.length + i));

  const fnEnv: FnEnv = {
    ...envBase,
    localIndexByName,
    readonlyParams: new Set(params),
  };

  const body = getBody(f);
  const stmtOps = ensureNonEmptyVoid(compileStmt(body ?? { type: "block", statements: [] }, fnEnv));

  // push return locals at the end, in order
  const retOps = rets.map((n) => get_local(i32, varuint32(localIndex(fnEnv, n))));

  const code: AnyOp[] = [...stmtOps, ...retOps];

  const nonParamLocalsCount = rets.length + locals.length;
  const localsDecl: LocalEntry[] =
    nonParamLocalsCount > 0 ? [local_entry(varuint32(nonParamLocalsCount), i32)] : [];

  return { locals: localsDecl, code, returnCount: rets.length, paramCount: params.length, name };
}

export async function compileModule<M extends Module>(m: M, name?: string): Promise<WebAssembly.Exports> {
  const funs: any[] = Array.isArray((m as any).functions) ? (m as any).functions : [];
  if (funs.length === 0) throw new Error("Funny: module has no functions");

  // prepass: function indices + return counts
  const funcIndexByName = new Map<string, number>();
  const funcReturnsByName = new Map<string, number>();
  funs.forEach((f, i) => {
    const n = getFunName(f);
    funcIndexByName.set(n, i);
    funcReturnsByName.set(n, getReturns(f).length);
  });

  const compiled = funs.map((f) => compileFunctionBody(f, { funcIndexByName, funcReturnsByName }));

  // types: one type per function (simple and stable)
  const types = compiled.map(({ paramCount, returnCount }) => {
    const params = Array.from({ length: paramCount }, () => i32);
    const results = Array.from({ length: returnCount }, () => i32);
    return func_type_m(params, results);
  });

  const typeSec = type_section(types);
  const funcSec = function_section(compiled.map((_, i) => varuint32(i)));

  const expEntries = compiled.map(({ name: fnName }, i) =>
    export_entry(str_ascii(fnName), c.external_kind.function, varuint32(i))
  );
  const exportSec = export_section(expEntries);

  const bodies = compiled.map(({ locals, code }) => function_body(locals, code));
  const codeSec = code_section(bodies);

  const wasm = c.module([typeSec, funcSec, exportSec, codeSec]);

  const emitter = new BufferedEmitter(new ArrayBuffer(wasm.z));
  wasm.emit(emitter);

  const bytes = new Uint8Array(emitter.buffer);

  // optional debug artifact (do not fail tests if filesystem is read-only)
  if (name) {
    try {
      const safe = String(name).replace(/[^\w.-]+/g, "_");
      writeFileSync(`${safe}.wasm`, bytes);
    } catch {
      // ignore
    }
  }

  const instantiated = await WebAssembly.instantiate(bytes);
  return instantiated.instance.exports;
}

export { FunnyError } from "../../lab08";
