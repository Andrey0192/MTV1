import { getExprAst } from "../../lab04";
import * as ast from "./funny";

import grammar, { FunnyActionDict } from "./funny.ohm-bundle";
import { MatchResult, Semantics } from "ohm-js";
import { FunnyError } from "./errors";

function iterChildren(node: any): any[] {
  if (!node) return [];
  if (Array.isArray(node.children)) return node.children;
  return [];
}

function posToLineCol(source: string, pos: number): { line: number; col: number } {
  let line = 1;
  let col = 1;
  for (let i = 0; i < pos && i < source.length; i++) {
    const ch = source[i];
    if (ch === "\n") {
      line++;
      col = 1;
    } else {
      col++;
    }
  }
  return { line, col };
}

function extractVarNamesFromExpr(e: any): string[] {
  if (e == null || typeof e !== "object") return [];
  const t = (e as any).type;

  if ((t === "var" || t === "variable") && typeof (e as any).name === "string") {
    return [(e as any).name];
  }

  const acc: string[] = [];
  for (const key of ["expr", "left", "right"]) {
    if ((e as any)[key] != null) acc.push(...extractVarNamesFromExpr((e as any)[key]));
  }
  if (Array.isArray((e as any).args)) {
    for (const a of (e as any).args) acc.push(...extractVarNamesFromExpr(a));
  }
  if (Array.isArray((e as any).values)) {
    for (const a of (e as any).values) acc.push(...extractVarNamesFromExpr(a));
  }
  return acc;
}

type FunSig = { params: number; returns: number };

function checkSemantics(mod: ast.Module): void {
  const funSigs = new Map<string, FunSig>();

  for (const f of mod.functions) {
    if (funSigs.has(f.name)) {
      throw new FunnyError(`Function '${f.name}' is defined more than once`, "SEMANTIC");
    }
    funSigs.set(f.name, { params: f.parameters.length, returns: f.returns.length });
  }

  const producedArity = (expr: ast.Expr): number => {
    if ((expr as any)?.type === "call") {
      const ce = expr as ast.CallExpr;
      const sig = funSigs.get(ce.name);
      if (!sig) throw new FunnyError(`Undeclared function '${ce.name}'`, "SEMANTIC");
      if (ce.args.length !== sig.params) {
        throw new FunnyError(
          `Argument mismatch in call to '${ce.name}': expected ${sig.params}, got ${ce.args.length}`,
          "SEMANTIC",
        );
      }
      for (const a of ce.args) {
        if (producedArity(a) !== 1) {
          throw new FunnyError(`Return mismatch in argument of call to '${ce.name}'`, "SEMANTIC");
        }
      }
      return sig.returns;
    }
    return 1;
  };

  const requireExprArity1 = (expr: ast.Expr, ctx: string) => {
    const k = producedArity(expr);
    if (k !== 1) throw new FunnyError(`Return mismatch in ${ctx}: expected 1 value, got ${k}`, "SEMANTIC");
  };

  for (const f of mod.functions) {
    const declared = new Set<string>();

    const addDecl = (name: string) => {
      if (declared.has(name)) {
        throw new FunnyError(`Variable '${name}' is defined more than once in function '${f.name}'`, "SEMANTIC");
      }
      declared.add(name);
    };

    for (const p of f.parameters) addDecl(p.name);
    for (const r of f.returns) addDecl(r.name);
    for (const l of f.locals) addDecl(l.name);

    const checkExprVars = (e: ast.Expr) => {
      for (const n of extractVarNamesFromExpr(e)) {
        if (!declared.has(n)) throw new FunnyError(`Undeclared identifier '${n}' in expression`, "SEMANTIC");
      }
    };

    const walkStmt = (s: ast.Stmt) => {
      switch (s.type) {
        case "block":
          for (const st of s.statements) walkStmt(st);
          return;

        case "var":
          for (const n of s.names) addDecl(n);
          return;

        case "assign": {
          for (const t of s.targets) {
            if (!declared.has(t)) throw new FunnyError(`Undeclared identifier '${t}' in assignment`, "SEMANTIC");
          }

          let produced = 0;
          for (const v of s.values) {
            checkExprVars(v);
            produced += producedArity(v);
          }

          if (produced !== s.targets.length) {
            throw new FunnyError(
              `Return mismatch in assignment: targets=${s.targets.length}, values=${produced}`,
              "SEMANTIC",
            );
          }

          return;
        }

        case "if":
          checkExprVars(s.cond);
          requireExprArity1(s.cond, "if-condition");
          walkStmt(s.thenBranch);
          if (s.elseBranch) walkStmt(s.elseBranch);
          return;

        case "while":
          checkExprVars(s.cond);
          requireExprArity1(s.cond, "while-condition");
          walkStmt(s.body);
          return;

        case "callstmt": {
          const ce = s.call;
          const sig = funSigs.get(ce.name);
          if (!sig) throw new FunnyError(`Undeclared function '${ce.name}'`, "SEMANTIC");
          if (ce.args.length !== sig.params) {
            throw new FunnyError(
              `Argument mismatch in call to '${ce.name}': expected ${sig.params}, got ${ce.args.length}`,
              "SEMANTIC",
            );
          }
          for (const a of ce.args) {
            checkExprVars(a);
            if (producedArity(a) !== 1) {
              throw new FunnyError(`Return mismatch in argument of call to '${ce.name}'`, "SEMANTIC");
            }
          }
          return;
        }
      }
    };

    walkStmt(f.body);
  }
}

export const getFunnyAst = {
  ...getExprAst,

  Module_many(funcs: any) {
    const fs = iterChildren(funcs).map((c: any) => c.parse());
    return { type: "module", functions: fs } satisfies ast.Module;
  },

  FunctionDef_def(name: any, _lpar: any, params: any, _rpar: any, retOpt: any, usesOpt: any, body: any) {
    const parameters: ast.ParameterDef[] = params.parse();

    const returns: ast.ParameterDef[] = retOpt.children.length ? retOpt.children[0].parse() : [];
    const locals: ast.ParameterDef[] = usesOpt.children.length ? usesOpt.children[0].parse() : [];

    return {
      type: "fun",
      name: name.sourceString,
      parameters,
      returns,
      locals,
      body: body.parse(),
    } satisfies ast.FunctionDef;
  },

  ReturnClause_clause(_kw: any, plist: any) {
    return plist.parse();
  },

  UsesClause_clause(_kw: any, plist: any) {
    return plist.parse();
  },

  ParamList_nonempty(list: any) {
    return iterChildren(list).map((n: any) => n.parse());
  },

  ParamList_empty() {
    return [];
  },

  Param_typed(id: any, _colon: any, _type: any) {
    return { type: "param", name: id.sourceString, paramType: "int" } satisfies ast.ParameterDef;
  },

  Block_block(_l: any, stmts: any, _r: any) {
    const ss = iterChildren(stmts).map((c: any) => c.parse());
    return { type: "block", statements: ss } satisfies ast.BlockStmt;
  },

  Stmt_vardecl(stmt: any, _semi: any) {
    return stmt.parse();
  },
  Stmt_assign(stmt: any, _semi: any) {
    return stmt.parse();
  },
  Stmt_call(call: any, _semi: any) {
    return { type: "callstmt", call: call.parse() } satisfies ast.CallStmt;
  },
  Stmt_block(b: any) {
    return b.parse();
  },
  Stmt_if(s: any) {
    return s.parse();
  },
  Stmt_while(s: any) {
    return s.parse();
  },

  VarDecl_decl(_var: any, names: any) {
    const ns: string[] = names.parse();
    return { type: "var", names: ns } satisfies ast.VarDeclStmt;
  },

  Assign_assign(targets: any, _eq: any, values: any) {
    const ts: string[] = targets.parse();
    const vs: ast.Expr[] = values.parse();
    return { type: "assign", targets: ts, values: vs } satisfies ast.AssignStmt;
  },

  IdentList_list(list: any) {
    return iterChildren(list).map((n: any) => n.sourceString);
  },

  ExprList_list(list: any) {
    return iterChildren(list).map((n: any) => n.parse());
  },

  IfStmt_if(_if: any, _lpar: any, cond: any, _rpar: any, thenS: any, elseOpt: any) {
    const elseBranch = elseOpt.children.length ? elseOpt.children[0].parse() : undefined;
    return { type: "if", cond: cond.parse(), thenBranch: thenS.parse(), elseBranch } satisfies ast.IfStmt;
  },

  ElsePart_else(_else: any, stmt: any) {
    return stmt.parse();
  },

  WhileStmt_while(_w: any, _lpar: any, cond: any, _rpar: any, body: any) {
    return { type: "while", cond: cond.parse(), body: body.parse() } satisfies ast.WhileStmt;
  },

  CallExpr_call(name: any, _lpar: any, args: any, _rpar: any) {
    const a: ast.Expr[] = args.parse();
    return { type: "call", name: name.sourceString, args: a } satisfies ast.CallExpr;
  },

  ArgList_nonempty(list: any) {
    return iterChildren(list).map((n: any) => n.parse());
  },

  ArgList_empty() {
    return [];
  },

  // CompareExpr -> делаем левую ассоц. цепочку из SumExpr и CompareTail*
  CompareExpr_cmp(first: any, tails: any) {
    let acc: any = first.parse();
    for (const t of iterChildren(tails)) {
      const { op, rhs } = t.parse();
      acc = { type: "binop", op, left: acc, right: rhs };
    }
    return acc;
  },

  CompareTail_tail(op: any, rhs: any) {
    return { op: op.sourceString, rhs: rhs.parse() };
  },
} satisfies FunnyActionDict<any>;

export interface FunnySemanticsExt extends Semantics {
  (match: MatchResult): FunnyActionsExt;
}
interface FunnyActionsExt {
  parse(): ast.Module;
}

export const semantics: FunnySemanticsExt = grammar.Funny.createSemantics() as FunnySemanticsExt;
// ВАЖНО: каст, иначе TS2345 из-за FunnyActionDict без index signature
semantics.addOperation("parse()", getFunnyAst as any);

export function parseFunny(source: string): ast.Module {
  const m = grammar.Funny.match(source);
  if (m.failed()) {
    const pos = (m as any).getRightmostFailurePosition ? (m as any).getRightmostFailurePosition() : 0;
    const lc = posToLineCol(source, pos);
    const message = (m as any).message ? (m as any).message : "Syntax error";
    throw new FunnyError(`${message} (line ${lc.line}, col ${lc.col})`, "SYNTAX", lc.line, lc.col);
  }
  const mod = semantics(m).parse();
  checkSemantics(mod);
  return mod;
}
